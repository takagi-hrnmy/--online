// 画面の配信、ユーザーのAPI、WebSocketでの部屋の管理。
// 名前とアイコンとスタンプはSQLiteに残り、進行中の部屋はメモリ上にだけ存在する。
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { randomInt } from 'node:crypto';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { TITLE } from './public/shared/title.js';
import { Room } from './public/shared/room.js';
import { Store } from './server/store.js';
import { githubFiles, Vault } from './server/vault.js';
import { createApi, sameOrigin, sessionToken } from './server/api.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC = join(ROOT, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json',
};
const HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' ws: wss:; frame-ancestors 'self'",
};
const MAX_ROOMS = 500;
const EMPTY_MS = 10 * 60 * 1000; // 全員が切断してから部屋を消すまで
const rng = () => randomInt(2 ** 32) / 2 ** 32;

export async function startServer({ port = 0, db = ':memory:', trustProxy = false, admins = [], adminPassword = '', stampFiles = null, keepOff = '', roomOptions = {} } = {}) {
  const store = new Store(db);
  const adminLogins = admins.map((a) => a.trim().toLowerCase()).filter((a) => /^[a-z0-9_]{3,20}$/.test(a));
  if (adminPassword && adminPassword.length < 12) throw new Error('ADMIN_PASSWORD は12文字以上にしてください');
  const rooms = new Map(); // 部屋番号 → {room, emptyTimer}
  const seats = new Map(); // ユーザーid → {code, ws}

  let stamps = store.stamps();
  const onStamps = () => { stamps = store.stamps(); for (const ws of wss.clients) if (ws.user) put(ws, { type: 'stamps', list: stamps }); };
  const vault = stampFiles && new Vault(store, stampFiles, { onLoad: onStamps });

  const api = createApi(store, {
    trustProxy,
    admins: adminLogins,
    adminPassword,
    onStamps,
    vault,
    keepOff,
    onProfile: (user) => rooms.get(seats.get(user.id)?.code)?.room.rename(user.id, user),
  });

  const http = createServer(async (req, res) => {
    let path;
    try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400, HEADERS).end(); return; }
    if (path === '/healthz') { res.writeHead(200, HEADERS).end(`ok stamps=${vault?.state ?? 'off'}${(vault ? vault.why : keepOff) && `:${vault ? vault.why : keepOff}`} playing=${[...rooms.values()].filter((r) => r.room.humans.some((m) => m.online)).length}`); return; }
    if (path.startsWith('/api/')) {
      const r = await api(req, path);
      res.writeHead(r.status, { ...HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(r.cookie && { 'Set-Cookie': r.cookie }) });
      res.end(JSON.stringify(r.body));
      return;
    }
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, HEADERS).end(); return; }
      let body; let type; let cache = 'no-cache';
      if (path.startsWith('/icon/') || path.startsWith('/stamp/')) {
        const p = path.startsWith('/icon/') ? store.photo(path.slice(6)) : store.stampImage(path.slice(7));
        if (!p) throw new Error('no photo');
        body = p.photo; type = p.photo_type; cache = 'private, max-age=31536000, immutable';
      } else {
        const file = normalize(join(PUBLIC, path.endsWith('/') ? `${path}index.html` : path));
        if (!file.startsWith(PUBLIC + sep)) throw new Error('outside');
        body = await readFile(file);
        type = MIME[extname(file)] ?? 'application/octet-stream';
        if (/\.(html|webmanifest)$/.test(file)) body = body.toString().replaceAll('{{TITLE}}', TITLE);
      }
      res.writeHead(200, { ...HEADERS, 'Content-Type': type, 'Cache-Control': cache });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404, { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' }).end('ページが見つかりません');
    }
  });

  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 256 * 1024, verifyClient: ({ req }) => sameOrigin(req) });
  const put = (ws, msg) => { if (ws?.readyState === 1) ws.send(JSON.stringify(msg)); };

  function newRoom() {
    let code;
    do code = String(randomInt(1e6)).padStart(6, '0'); while (rooms.has(code));
    const room = new Room(code, (id, msg) => { const s = seats.get(id); if (s?.code === code) put(s.ws, msg); }, { rng, stamps: () => stamps, ...roomOptions });
    rooms.set(code, { room, emptyTimer: null });
    return code;
  }

  function dropRoom(code) {
    const r = rooms.get(code);
    if (!r) return;
    clearTimeout(r.emptyTimer);
    r.room.close();
    rooms.delete(code);
    for (const [id, s] of seats) if (s.code === code) seats.delete(id);
  }

  function checkEmpty(code) {
    const r = rooms.get(code);
    if (!r) return;
    clearTimeout(r.emptyTimer);
    if (!r.room.humans.length) dropRoom(code);
    else if (!r.room.humans.some((m) => m.online)) {
      r.room.close();
      r.emptyTimer = setTimeout(() => dropRoom(code), EMPTY_MS);
      r.emptyTimer.unref();
    }
  }

  function sit(ws, code) {
    seats.set(ws.user, { code, ws });
    put(ws, { type: 'welcome', code, id: ws.user });
    const error = rooms.get(code).room.join(ws.user, store.user(ws.user));
    if (error) {
      seats.delete(ws.user);
      put(ws, { type: 'error', text: error, out: true });
      checkEmpty(code);
    }
  }

  // 同じユーザーがつなぎ直したら、前の席に戻す。別の端末で開いたときは新しいほうを使う。
  function resume(ws) {
    const s = seats.get(ws.user);
    if (!s) { put(ws, { type: 'idle' }); return; }
    const old = s.ws;
    s.ws = ws;
    if (old && old !== ws) old.close(4001, 'moved');
    const { room, emptyTimer } = rooms.get(s.code);
    clearTimeout(emptyTimer);
    put(ws, { type: 'welcome', code: s.code, id: ws.user });
    room.sendMap(ws.user);
    room.sendChat(ws.user);
    room.setOnline(ws.user, true);
    if (room.game && !room.timer) room.schedule();
    put(ws, { ...room.snapshot(ws.user), type: room.game ? 'state' : 'room' });
  }

  wss.on('connection', (ws, req) => {
    ws.on('error', () => {});
    const me = store.bySession(sessionToken(req));
    if (!me) { ws.close(4003, 'login'); return; }
    ws.user = me.id;
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    let budget = 30; // 1秒に10回ずつ回復する操作回数の上限
    let last = Date.now();
    put(ws, { type: 'stamps', list: stamps });
    resume(ws);

    ws.on('message', (data) => {
      const now = Date.now();
      budget = Math.min(30, budget + (now - last) / 100);
      last = now;
      if (budget < 1) return;
      budget -= 1;
      let msg;
      try { msg = JSON.parse(data); } catch { return; }
      if (!msg || typeof msg !== 'object') return;
      const fail = (text, out = false) => put(ws, { type: 'error', text, out });
      const s = seats.get(ws.user);
      if (msg.type === 'create' || msg.type === 'join') {
        if (s) return;
        budget -= 4; // 部屋番号の総当たりを遅くする
        if (msg.type === 'join') {
          if (rooms.has(String(msg.code))) sit(ws, String(msg.code));
          else fail('その番号の部屋は見つかりません', true);
        } else if (rooms.size >= MAX_ROOMS) fail('ただいま満室です。少し待ってください', true);
        else sit(ws, newRoom());
        return;
      }
      if (!s || s.ws !== ws) return;
      const { room } = rooms.get(s.code);
      if (msg.type === 'leave') {
        seats.delete(ws.user);
        room.leave(ws.user);
        checkEmpty(s.code);
        return;
      }
      const error = room.handle(ws.user, msg);
      if (error) fail(error);
    });

    ws.on('close', () => {
      const s = seats.get(ws.user);
      if (!s || s.ws !== ws) return;
      s.ws = null;
      rooms.get(s.code)?.room.setOnline(ws.user, false);
      checkEmpty(s.code);
    });
  });

  // スリープした端末など、応答のない接続を切る
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false;
      ws.ping();
    }
  }, 15000);

  vault?.load(); // 保存先が止まっていても遊べるように、待たずに始める

  return new Promise((resolve) => {
    http.listen(port, () => resolve({
      port: http.address().port,
      rooms,
      store,
      vault,
      close: () => {
        clearInterval(beat);
        vault?.close();
        for (const code of [...rooms.keys()]) dropRoom(code);
        for (const ws of wss.clients) ws.terminate();
        http.close();
        store.close();
      },
    }));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.env.DATA_DIR ?? join(ROOT, 'data');
  mkdirSync(dir, { recursive: true });
  const { STAMP_REPO: repo, STAMP_TOKEN: token } = process.env;
  const { port } = await startServer({
    port: Number(process.env.PORT) || 3000,
    db: join(dir, 'jinsei.db'),
    admins: (process.env.ADMIN_LOGINS ?? '').split(','),
    adminPassword: process.env.ADMIN_PASSWORD ?? '',
    stampFiles: repo && token ? githubFiles({ repo: repo.trim(), token: token.trim() }) : null,
    keepOff: [!repo && 'STAMP_REPO', !token && 'STAMP_TOKEN'].filter(Boolean).join('+'),
    trustProxy: { 1: 'last', last: 'last', first: 'first' }[process.env.TRUST_PROXY] ?? false,
  });
  console.log(`${TITLE}: http://localhost:${port}`);
}
