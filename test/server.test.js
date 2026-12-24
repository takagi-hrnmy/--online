import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { startServer } from '../server.js';
import { autoAction } from '../public/shared/engine.js';
import { PRESETS } from '../public/shared/presets.js';

class Client {
  constructor(port, cookie) {
    this.log = []; this.waiters = [];
    this.ws = new WebSocket(`ws://localhost:${port}/ws`, { headers: { cookie } });
    this.ws.on('message', (d) => {
      const m = JSON.parse(d); this.log.push(m); this.onmsg?.(m);
      this.waiters = this.waiters.filter((w) => !(w.f(m) && (w.ok(m), true)));
    });
    this.open = new Promise((r) => { this.ws.on('open', r); });
  }
  send(m) { this.ws.send(JSON.stringify(m)); }
  wait(f) { return new Promise((ok, no) => { this.waiters.push({ f, ok }); setTimeout(() => no(new Error('待ち時間切れ')), 8000).unref(); }); }
  async ask(m, f) { const p = this.wait(f); this.send(m); return p; }
}
const post = (srv, path, body, cookie = '', extra = {}) => fetch(`http://localhost:${srv.port}/api/${path}`, {
  method: 'POST', headers: { 'content-type': 'application/json', cookie, ...extra }, body: JSON.stringify(body),
});
async function signUp(srv, name) {
  const r = await post(srv, 'enter', { name, icon: { face: 'ship' } });
  assert.equal(r.status, 200);
  const c = new Client(srv.port, r.headers.get('set-cookie').split(';')[0]);
  c.cookie = r.headers.get('set-cookie').split(';')[0];
  c.user = (await r.json()).user;
  await c.open;
  return c;
}
const fast = { speed: 0, turnMs: 5000, awayMs: 1, cpuMs: 0 };

test('8人が同じ部屋で最後まで遊び、全員に同じ結果が届く。9人目は入れない', async () => {
  const srv = await startServer({ roomOptions: fast });
  try {
    const cs = await Promise.all(Array.from({ length: 9 }, (_, i) => signUp(srv, i ? '友だち' : '一郎')));
    const { code } = await cs[0].ask({ type: 'create' }, (m) => m.type === 'welcome');
    for (let i = 1; i < 8; i += 1) await cs[i].ask({ type: 'join', code }, (m) => m.type === 'room');
    const no = await cs[8].ask({ type: 'join', code }, (m) => m.type === 'error');
    assert.match(no.text, /満員/);
    const denied = await cs[1].ask({ type: 'start' }, (m) => m.type === 'error');
    assert.match(denied.text, /部屋主/);
    const mapped = Promise.all(cs.slice(0, 8).map((c) => c.wait((m) => m.type === 'map' && m.map.id === 'preset-short')));
    cs[0].send({ type: 'map', map: PRESETS[1] });
    await mapped;
    const done = cs.slice(0, 8).map((c) => {
      c.onmsg = (m) => {
        if (m.type === 'state' && m.game.phase !== 'over' && m.game.players[m.game.turn].id === m.you) {
          c.send({ type: 'act', seq: m.game.seq, action: autoAction(m.game) });
        }
      };
      return c.wait((m) => m.type === 'state' && m.game.phase === 'over');
    });
    cs[0].send({ type: 'start' });
    const ends = await Promise.all(done);
    for (const e of ends) assert.deepEqual(e.game, ends[0].game);
    assert.equal(new Set(ends[0].game.players.map((p) => p.name)).size, 8);
  } finally { srv.close(); }
});

test('切断しても再接続で同じ席に戻り、古い操作は無視される', async () => {
  const srv = await startServer({ roomOptions: { ...fast, awayMs: 60000, turnMs: 60000 } });
  try {
    const a = await signUp(srv, 'A'); const b = await signUp(srv, 'B');
    const w = await a.ask({ type: 'create' }, (m) => m.type === 'welcome');
    await b.ask({ type: 'join', code: w.code }, (m) => m.type === 'room');
    await a.ask({ type: 'start' }, (m) => m.type === 'state');
    const off = b.wait((m) => m.type === 'room' && m.members.some((x) => !x.online));
    a.ws.terminate();
    const r = await off;
    assert.equal(r.host, r.members[1].id, '部屋主が引き継がれる');
    const a2 = new Client(srv.port, a.cookie);
    const back = await a2.wait((m) => m.type === 'state');
    assert.equal(back.you, w.id);
    const s1 = await a2.ask({ type: 'act', seq: 0, action: { type: 'choose', id: 'no' } }, (m) => m.type === 'state' && m.game.seq === 1);
    a2.send({ type: 'act', seq: 0, action: { type: 'choose', id: 'no' } });
    await new Promise((ok) => { setTimeout(ok, 100); });
    assert.equal(a2.log.filter((m) => m.type === 'state').at(-1).game.seq, s1.game.seq);
  } finally { srv.close(); }
});

test('いない人の番は自動で進み、途中退出した人はCPUが引き継ぐ', async () => {
  const srv = await startServer({ roomOptions: { ...fast, turnMs: 1 } });
  try {
    const a = await signUp(srv, 'A'); const b = await signUp(srv, 'B');
    const { code } = await a.ask({ type: 'create' }, (m) => m.type === 'welcome');
    await b.ask({ type: 'join', code }, (m) => m.type === 'room');
    await a.ask({ type: 'cpu' }, (m) => m.type === 'room' && m.members.length === 3);
    a.send({ type: 'start' }); b.send({ type: 'leave' });
    const end = await a.wait((m) => m.type === 'state' && m.game.phase === 'over');
    assert.equal(end.game.players[1].cpu, true);
    await a.ask({ type: 'again' }, (m) => m.type === 'room' && !m.game);
    a.send({ type: 'leave' });
    await new Promise((ok) => { setTimeout(ok, 50); });
    assert.equal(srv.rooms.size, 0);
  } finally { srv.close(); }
});

test('こわれた通信や、公開フォルダの外へのアクセスで落ちない', async () => {
  const srv = await startServer({ roomOptions: fast });
  try {
    const a = await signUp(srv, '<b>x</b>');
    a.ws.send('{{{'); a.ws.send('null'); a.send({ type: 'act' }); a.send({ type: 'join', code: { a: 1 } });
    const w = await a.ask({ type: 'create' }, (m) => m.type === 'welcome');
    assert.match(w.code, /^\d{6}$/);
    a.send({ type: 'act', seq: 0, action: null });
    const e = await a.ask({ type: 'map', map: { sections: 'x' } }, (m) => m.type === 'error' && /マップ/.test(m.text));
    assert.ok(e);
    const res = await fetch(`http://localhost:${srv.port}/..%2fserver.js`);
    assert.equal(res.status, 404);
  } finally { srv.close(); }
});

test('名前とアイコンだけで入れて、あとから変えられる', async () => {
  const srv = await startServer({ notice: 'お知らせ' });
  try {
    assert.equal((await post(srv, 'enter', { name: ' ' })).status, 400);
    const ok = await post(srv, 'enter', { name: '花子', icon: { face: 'cat', back: '#a8281f' } });
    assert.match(ok.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/);
    const cookie = ok.headers.get('set-cookie').split(';')[0];
    assert.equal((await post(srv, 'profile', { name: 'x' })).status, 401);
    assert.equal((await post(srv, 'profile', { name: 'x' }, cookie, { origin: 'https://evil.example' })).status, 403);
    assert.equal((await post(srv, 'profile', { name: 'x', icon: { kind: 'photo', data: 'data:image/png;base64,PHN2Zz4=' } }, cookie)).status, 400);
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const { user } = await (await post(srv, 'profile', { name: 'はなちゃん', icon: { kind: 'photo', data: `data:image/png;base64,${png}` } }, cookie)).json();
    assert.equal(user.name, 'はなちゃん');
    assert.equal((await fetch(`http://localhost:${srv.port}${user.icon.url}`)).headers.get('content-type'), 'image/png');
    const me = await (await fetch(`http://localhost:${srv.port}/api/me`, { headers: { cookie } })).json();
    assert.equal(me.user.name, 'はなちゃん'); assert.equal(me.notice, 'お知らせ');
    const out = new Client(srv.port, 'jd_session=shiranai');
    assert.equal(await new Promise((r) => { out.ws.on('close', r); }), 4003);
  } finally { srv.close(); }
});

test('対戦の途中でも名前を変えられ、ほかの人に伝わる', async () => {
  const srv = await startServer({ roomOptions: { ...fast, turnMs: 60000 } });
  try {
    const a = await signUp(srv, 'A'); const b = await signUp(srv, 'B');
    const { code } = await a.ask({ type: 'create' }, (m) => m.type === 'welcome');
    await b.ask({ type: 'join', code }, (m) => m.type === 'room');
    await b.ask({ type: 'start' }, (m) => m.type === 'error');
    await a.ask({ type: 'start' }, (m) => m.type === 'state');
    const seen = b.wait((m) => m.type === 'room' && m.members[0].name === '新しい名前');
    await post(srv, 'profile', { name: '新しい名前', icon: { face: 'cat' } }, a.cookie);
    assert.equal((await seen).game.players[0].name, '新しい名前');
  } finally { srv.close(); }
});

test('チャットとスタンプが全員に届き、管理者が足したスタンプはすぐ使える', async () => {
  const srv = await startServer({ admins: ['boss_1'], adminPassword: 'nagai-himitsu-1' });
  try {
    const a = await signUp(srv, '管理'); const b = await signUp(srv, 'B');
    assert.equal(a.user.admin, false);
    a.cookie = (await post(srv, 'admin/login', { login: 'Boss_1', password: 'nagai-himitsu-1' }, a.cookie)).headers.get('set-cookie').split(';')[0];
    const { code } = await a.ask({ type: 'create' }, (m) => m.type === 'welcome');
    await b.ask({ type: 'join', code }, (m) => m.type === 'room');
    const text = '<img src=x>よろしく';
    const got = await b.ask({ type: 'chat', text }, (m) => m.type === 'chat');
    assert.equal(got.line.text, text);
    assert.equal((await post(srv, 'admin/stamps', { label: 'ずるい' }, b.cookie)).status, 403);
    const pushed = b.wait((m) => m.type === 'stamps' && m.list.some((s) => s.label === 'ナイス！'));
    assert.equal((await post(srv, 'admin/stamps', { label: 'ナイス！', icon: { face: 'key' } }, a.cookie)).status, 200);
    const stamp = (await pushed).list.at(-1);
    const seen = a.wait((m) => m.type === 'chat' && m.line.stamp);
    b.send({ type: 'stamp', id: stamp.id });
    assert.equal((await seen).line.stamp.label, 'ナイス！');
    await post(srv, 'admin/stamps/active', { id: stamp.id, active: false }, a.cookie);
    const no = await b.ask({ type: 'stamp', id: stamp.id }, (m) => m.type === 'error');
    assert.match(no.text, /使えなく/);
    assert.equal((await post(srv, 'admin/stamps/delete', { id: stamp.id }, b.cookie)).status, 403);
    const gone = b.wait((m) => m.type === 'stamps');
    const left = await (await post(srv, 'admin/stamps/delete', { id: stamp.id }, a.cookie)).json();
    assert.ok(!left.stamps.some((s) => s.id === stamp.id));
    assert.ok(!(await gone).list.some((s) => s.id === stamp.id));
    const b2 = new Client(srv.port, b.cookie);
    assert.equal((await b2.wait((m) => m.type === 'chatlog')).list.length, 2);
  } finally { srv.close(); }
});

test('管理者ログインは、決めたIDとパスワードでだけ通る', async () => {
  const srv = await startServer({ admins: ['Boss_1'], adminPassword: 'nagai-himitsu-1', trustProxy: 'first' });
  try {
    const a = await signUp(srv, '<管理>');
    const list = (cookie) => fetch(`http://localhost:${srv.port}/api/admin/stamps`, { headers: { cookie } }).then((r) => r.status);
    const login = (login, password, cookie = a.cookie) => post(srv, 'admin/login', { login, password }, cookie);
    assert.equal((await login('boss_1', 'nagai-himitsu-1', '')).status, 401);
    assert.equal((await login('boss_1', 'chigau')).status, 400);
    assert.equal((await login('dareka', 'nagai-himitsu-1')).status, 400);
    assert.equal(await list(a.cookie), 403);
    const ok = await login('BOSS_1', 'nagai-himitsu-1');
    const cookie = ok.headers.get('set-cookie').split(';')[0];
    assert.equal((await ok.json()).user.admin, true);
    assert.equal(await list(cookie), 200);
    const out = (await post(srv, 'admin/logout', {}, cookie)).headers.get('set-cookie').split(';')[0];
    assert.equal(await list(out), 403); assert.equal(await list(cookie), 401);
    for (let i = 0; i < 10; i += 1) await login('boss_1', 'chigau', out);
    assert.equal((await login('boss_1', 'nagai-himitsu-1', out)).status, 429);
  } finally { srv.close(); }
  const none = await startServer({});
  try { const c = await signUp(none, 'C'); assert.equal((await post(none, 'admin/login', { login: '', password: '' }, c.cookie)).status, 400); } finally { none.close(); }
  await assert.rejects(startServer({ admins: ['boss_1'], adminPassword: 'short' }));
});
