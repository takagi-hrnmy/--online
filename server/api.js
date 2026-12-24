// 名前とアイコンの登録、管理者のログイン、スタンプの管理のHTTP API。
// 遊ぶ人にパスワードはなく、最初に名前を送った端末をCookieで見分ける。
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const kdf = promisify(scrypt);
const hash = (password, salt) => kdf(password.normalize('NFKC'), salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
const COOKIE = 'jd_session';
const BODY_MAX = 300 * 1024;
const PHOTO_MAX = 60 * 1024;
const STAMP_MAX = 150 * 1024;
const MAX_STAMPS = 200;

export const cleanName = (v) => [...(typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()].slice(0, 8).join('');

export const sessionToken = (req) => /(?:^|;\s*)jd_session=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];

export function sameOrigin(req) {
  const { origin } = req.headers;
  if (!origin) return true;
  try { return new URL(origin).host === (req.headers['x-forwarded-host'] ?? req.headers.host); } catch { return false; }
}

// 一定時間あたりの回数制限
export class Limiter {
  constructor(max, ms) { Object.assign(this, { max, ms, hits: new Map() }); }
  hit(key) {
    const now = Date.now();
    if (this.hits.size > 10000) for (const [k, v] of this.hits) if (v.until < now) this.hits.delete(k);
    let h = this.hits.get(key);
    if (!h || h.until < now) { h = { n: 0, until: now + this.ms }; this.hits.set(key, h); }
    h.n += 1;
    return h.n <= this.max;
  }
  clear(key) { this.hits.delete(key); }
}

class Bad extends Error { constructor(status, text) { super(text); this.status = status; } }

async function readJson(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] ?? '')) throw new Bad(415, '送信の形式が正しくありません');
  const parts = []; let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > BODY_MAX) throw new Bad(413, 'データが大きすぎます');
    parts.push(c);
  }
  try {
    const v = JSON.parse(Buffer.concat(parts));
    if (v && typeof v === 'object') return v;
  } catch { /* 下でまとめて断る */ }
  throw new Bad(400, '送信の形式が正しくありません');
}

function decodePhoto(url, max = PHOTO_MAX) {
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(url);
  const body = m && Buffer.from(m[2], 'base64');
  const ok = body && (m[1] === 'jpeg' ? body.subarray(0, 3).toString('hex') === 'ffd8ff' : body.subarray(0, 8).toString('hex') === '89504e470d0a1a0a');
  if (!ok) throw new Bad(400, 'この画像は使えません');
  if (body.length > max) throw new Bad(413, '画像が大きすぎます');
  return { body, type: `image/${m[1]}` };
}

export function createApi(store, { trustProxy = false, onProfile = () => {}, onStamps = () => {}, vault = null, keepOff = '', admins = [], adminPassword = '' } = {}) {
  const salt = randomBytes(16);
  const secret = adminPassword && admins.length ? hash(adminPassword, salt) : null; // 管理者のパスワードは、起動ごとに変わる塩でまぜて比べる
  const perIp = new Limiter(60, 15 * 60e3);
  const perAdmin = new Limiter(20, 15 * 60e3);
  const perLogin = new Limiter(10, 15 * 60e3);
  const ipOf = (req) => (trustProxy && req.headers['x-forwarded-for']?.split(',').at(trustProxy === 'first' ? 0 : -1).trim()) || req.socket.remoteAddress;

  const cookie = (req, token, maxAge) => {
    const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
    return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
  };
  const enter = (req, id, admin = false) => {
    const { token, maxAge } = store.openSession(id, admin);
    return { body: { user: { ...store.user(id), admin } }, cookie: cookie(req, token, maxAge) };
  };
  const setIcon = (id, icon) => {
    if (icon?.kind === 'photo') {
      if (typeof icon.data !== 'string') return; // 変更なし
      const { body, type } = decodePhoto(icon.data);
      store.setPhoto(id, body, type);
    } else if (icon) store.setFace(id, icon);
  };

  const open = {
    'POST /api/enter': async (req) => {
      if (!perIp.hit(ipOf(req))) throw new Bad(429, '回数が多すぎます。15分ほど待ってください');
      const b = await readJson(req);
      const name = cleanName(b.name);
      if (!name) throw new Bad(400, '名前を入れてください');
      if (b.icon?.kind === 'photo') decodePhoto(String(b.icon.data));
      const id = store.addUser(name, b.icon);
      setIcon(id, b.icon);
      store.setWear(id, b.wear);
      return enter(req, id);
    },
    'GET /api/me': async (req) => ({ body: { user: store.bySession(sessionToken(req)) } }),
  };
  const locked = {
    'POST /api/profile': async (req, me) => {
      const b = await readJson(req);
      const name = cleanName(b.name);
      if (!name) throw new Bad(400, '名前を入れてください');
      setIcon(me.id, b.icon);
      store.setName(me.id, name);
      const user = store.user(me.id);
      onProfile(user);
      return { body: { user: { ...user, admin: me.admin } } };
    },
    'POST /api/wear': async (req, me) => {
      store.setWear(me.id, await readJson(req));
      const user = store.user(me.id);
      onProfile(user);
      return { body: { user: { ...user, admin: me.admin } } };
    },
    'POST /api/admin/login': async (req, me) => {
      const b = await readJson(req);
      if (!secret) throw new Bad(400, 'このサーバーでは、管理者のIDとパスワードがまだ決められていません');
      const login = String(b.login ?? '').trim().toLowerCase().slice(0, 40);
      if (!perAdmin.hit(ipOf(req)) || !perLogin.hit(login)) throw new Bad(429, '回数が多すぎます。15分ほど待ってください');
      const same = timingSafeEqual(await hash(String(b.password ?? '').slice(0, 100), salt), await secret);
      if (!same || !admins.includes(login)) throw new Bad(400, '管理者のIDかパスワードが違います');
      perLogin.clear(login);
      store.closeSession(sessionToken(req));
      return enter(req, me.id, true);
    },
    'POST /api/admin/logout': async (req, me) => {
      store.closeSession(sessionToken(req));
      return enter(req, me.id);
    },
  };

  // keep は外の保存先の状態。保存先を使わないサーバーでは off
  const stampList = () => ({ body: { stamps: store.stamps(true), keep: vault?.state ?? 'off', why: vault ? vault.why : keepOff } });
  const mayEdit = () => { if (vault && !vault.ready) throw new Bad(503, 'スタンプの保存先を読み込めていません。少し待ってからもう一度お試しください'); };
  const changed = async () => { onStamps(); await vault?.save(); return stampList(); };

  const adminOnly = {
    'GET /api/admin/stamps': async () => stampList(),
    'POST /api/admin/stamps': async (req) => {
      const b = await readJson(req);
      const label = [...(typeof b.label === 'string' ? b.label : '').replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, 12).join('');
      if (!label) throw new Bad(400, 'スタンプの言葉を入れてください');
      if (store.stamps(true).length >= MAX_STAMPS) throw new Bad(409, `スタンプは${MAX_STAMPS}個までです`);
      mayEdit();
      store.addStamp(label, b.icon?.kind === 'photo' ? { image: decodePhoto(String(b.icon.data), STAMP_MAX) } : { icon: b.icon });
      return changed();
    },
    'POST /api/admin/stamps/active': async (req) => {
      const b = await readJson(req);
      mayEdit();
      store.setStamp(String(b.id), b.active === true);
      return changed();
    },
    'POST /api/admin/stamps/delete': async (req) => {
      const b = await readJson(req);
      mayEdit();
      store.deleteStamp(String(b.id));
      return changed();
    },
  };

  return async (req, path) => {
    try {
      const key = `${req.method} ${path}`;
      if (req.method !== 'GET' && !sameOrigin(req)) throw new Bad(403, 'この場所からは操作できません');
      if (Object.hasOwn(open, key)) return { status: 200, ...(await open[key](req)) };
      const table = Object.hasOwn(adminOnly, key) ? adminOnly : locked;
      if (!Object.hasOwn(table, key)) throw new Bad(404, '見つかりません');
      const me = store.bySession(sessionToken(req));
      if (!me) throw new Bad(401, '接続が切れました。もう一度お試しください');
      if (table === adminOnly && !me.admin) throw new Bad(403, '管理者だけが使えます');
      return { status: 200, ...(await table[key](req, me)) };
    } catch (e) {
      if (!(e instanceof Bad)) console.error(e);
      return { status: e.status ?? 500, body: { error: e instanceof Bad ? e.message : 'サーバーで問題が起きました' } };
    }
  };
}
