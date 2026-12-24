// サーバーのディスクが消えてもスタンプが残るように、外の保存先に控えを置く。
// 控えは一覧の stamps.json と、画像1枚ごとの images/〈id〉。起動時に読み戻し、変わるたびに書き出す。
const INDEX = 'stamps.json';
const TYPES = new Set(['image/jpeg', 'image/png']);
const LIMIT_MS = 10000;
const problem = (code, text) => Object.assign(new Error(text), { code });

// GitHubのリポジトリを保存先にする。鍵はそのリポジトリの Contents: Read and write だけでよい。
export function githubFiles({ repo, token, api = 'https://api.github.com' }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('STAMP_REPO は「持ち主/リポジトリ名」の形にしてください');
  const call = async (path, { method = 'GET', body, raw = false } = {}) => {
    const r = await fetch(`${api}/repos/${repo}${path}`, {
      method,
      signal: AbortSignal.timeout(LIMIT_MS),
      headers: {
        Authorization: `Bearer ${token}`, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'board-game-server', ...(body && { 'Content-Type': 'application/json' }),
      },
      body: body && JSON.stringify(body),
    });
    if (r.ok) return r;
    await r.body?.cancel();
    if (r.status === 404) return null;
    throw problem({ 401: 'token', 403: 'denied' }[r.status] ?? `http-${r.status}`, `GitHub ${method} ${path || '/'}: ${r.status}`);
  };
  // ファイルの版。フォルダの一覧から読むので、大きな画像でも中身は落とさない
  const shaOf = async (path) => {
    const cut = path.lastIndexOf('/');
    const r = await call(`/contents/${cut < 0 ? '' : path.slice(0, cut)}`);
    return r && (await r.json()).find((f) => f.path === path)?.sha;
  };
  return {
    // 鍵の間違いも404になる。空の保存先と取り違えないように、先にリポジトリが見えるかを確かめる
    async check() { if (!await call('')) throw problem('repo', 'STAMP_REPO が見つからないか、STAMP_TOKEN で開けません'); },
    async read(path) { const r = await call(`/contents/${path}`, { raw: true }); return r && Buffer.from(await r.arrayBuffer()); },
    async write(path, data) {
      const sha = await shaOf(path);
      if (!await call(`/contents/${path}`, { method: 'PUT', body: { message: `${path} を保存`, content: data.toString('base64'), ...(sha && { sha }) } })) throw problem('denied', 'STAMP_TOKEN に書き込みの許可がありません');
    },
    async remove(path) {
      const sha = await shaOf(path);
      if (sha) await call(`/contents/${path}`, { method: 'DELETE', body: { message: `${path} を削除`, sha } });
    },
  };
}

export class Vault {
  // why: うまくいかない理由(token 鍵が無効 / repo 保存先が見えない / denied 許可がない / http-〈番号〉 / network)
  // state: loading(まだ読み戻せていない) / saved / saving / failed(あとで自動でやり直す)
  constructor(store, files, { onLoad = () => {}, retryMs = [2000, 10000, 60000] } = {}) {
    Object.assign(this, { store, files, onLoad, retryMs, state: 'loading', why: '', images: new Set(), dirty: false, tries: 0, closed: false });
  }

  get ready() { return this.state !== 'loading'; }

  async load() {
    try {
      await this.files.check();
      const index = await this.files.read(INDEX);
      if (index) {
        const list = JSON.parse(index).stamps.filter((s) => /^[\w-]{1,40}$/.test(s.id) && typeof s.label === 'string');
        const kept = [];
        for (const s of list) {
          if (!s.type) { kept.push(s); continue; }
          const image = TYPES.has(s.type) && await this.files.read(`images/${s.id}`);
          if (image) kept.push({ ...s, image }); else console.error(`スタンプ「${s.label}」の画像が保存先にありません`);
        }
        if (this.closed) return;
        this.store.restoreStamps(kept);
        this.images = new Set(kept.filter((s) => s.image).map((s) => s.id));
      }
      if (this.closed) return;
      this.state = 'saved'; this.why = ''; this.tries = 0;
      this.onLoad();
      if (!index) await this.save();
    } catch (e) {
      this.again(() => this.load(), e);
    }
  }

  // 書き込みは1つずつ。書いている間に変わったら、終わったあとにもう一度書く
  save() {
    this.dirty = true;
    clearTimeout(this.timer);
    this.running ??= this.write().finally(() => { this.running = null; });
    return this.running;
  }

  async write() {
    this.state = 'saving';
    try {
      while (this.dirty && !this.closed) {
        this.dirty = false;
        const list = this.store.dumpStamps();
        const now = new Set(list.filter((s) => s.image).map((s) => s.id));
        // 一覧に載る画像は必ず先に置き、消すのは一覧から外したあと
        for (const s of list) if (s.image && !this.images.has(s.id)) { await this.files.write(`images/${s.id}`, Buffer.from(s.image)); this.images.add(s.id); }
        await this.files.write(INDEX, Buffer.from(JSON.stringify({ stamps: list.map(({ image, ...s }) => s) }, null, 1)));
        for (const id of this.images) if (!now.has(id)) { await this.files.remove(`images/${id}`); this.images.delete(id); }
      }
      this.state = 'saved'; this.why = ''; this.tries = 0;
    } catch (e) {
      this.dirty = true;
      this.state = 'failed';
      this.again(() => this.save(), e);
    }
  }

  again(job, e) {
    if (this.closed) return;
    this.why = e.code && typeof e.code === 'string' && /^[a-z]+(-\d+)?$/.test(e.code) ? e.code : 'network';
    console.error(`スタンプの保存先: ${e.message}`);
    this.timer = setTimeout(job, this.retryMs[Math.min(this.tries, this.retryMs.length - 1)]);
    this.timer.unref();
    this.tries += 1;
  }

  close() { this.closed = true; clearTimeout(this.timer); }
}
