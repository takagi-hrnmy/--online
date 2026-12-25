import test from 'node:test';
import { draw, PITY, PRICE, PRIZES, prizeOf, REFUND } from '../public/shared/wear.js';
import assert from 'node:assert/strict';
import { act, autoAction, createGame } from '../public/shared/engine.js';
import { buildBoard, cleanMap, TYPES } from '../public/shared/map.js';
import { TILE_H, tileW } from '../public/shared/track.js';
import { HOUSES, JOBS, RULES, TREASURES } from '../public/shared/catalog.js';
import { PRESETS } from '../public/shared/presets.js';

const seeded = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 2 ** 32; };
const people = (n) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, color: i }));

function playOut(map, n, seed) {
  const board = buildBoard(map); const rng = seeded(seed);
  const s = createGame(people(n), map.startCash);
  for (let k = 0; s.phase !== 'over'; k += 1) {
    assert.ok(k < 5000, 'ゲームが終わらない');
    const r = act(s, board, s.turn, autoAction(s, rng), rng);
    assert.equal(r.error, undefined);
    for (const p of s.players) assert.ok(p.cash >= 0 && Number.isInteger(p.cash) && p.notes >= 0);
    for (const key of ['treasures', 'houses']) { const all = s.players.flatMap((p) => p[key]); assert.equal(new Set(all).size, all.length); }
    for (const j of JOBS) assert.ok(s.players.filter((p) => p.job?.id === j.id).length <= (j.count ?? 1));
  }
  return s;
}

for (const map of PRESETS) {
  test(`${map.title}: 2〜8人で最後まで進む`, () => {
    const clean = cleanMap(map);
    for (let n = 2; n <= 8; n += 1) for (let seed = 1; seed <= 60; seed += 1) {
      const s = playOut(clean, n, seed * 97 + n);
      assert.equal(s.result.length, n);
      assert.equal(s.result[0].rank, 1);
      assert.ok(s.players.every((p) => !!p.goal !== p.frontier));
    }
  });
  test(`${map.title}: 検査で内容が変わらず、全マスがゴールへつながる`, () => {
    assert.deepEqual(cleanMap(map), map);
    const b = buildBoard(map);
    b.spaces.forEach((s, i) => { if (i !== b.goal) assert.ok(s.next.length && s.next.every((x) => x > i)); });
  });
}

test('でたらめな自作マップでも、検査を通れば最後まで進む', () => {
  const rng = seeded(7); const keys = Object.keys(TYPES);
  const rand = (n) => Array.from({ length: n }, () => ({ type: keys[Math.floor(rng() * keys.length)], amount: Math.floor(rng() * 14) - 7 }));
  for (let k = 0; k < 200; k += 1) {
    const map = cleanMap({ v: 2, startCash: 0, bump: k % 2 === 0, sections: [
      { kind: 'fork', a: { spaces: rand(1 + k % 5) }, b: { spaces: rand(1 + k % 3) } },
      { kind: 'fork', a: { spaces: rand(2) }, b: { spaces: rand(7) } },
      { kind: 'road', spaces: rand(k % 12 + 4) },
    ] });
    playOut(map, 2 + (k % 7), k + 1);
  }
});

test('おかしなマップは断る', () => {
  const sp = { type: 'money', amount: 1 };
  assert.throws(() => cleanMap(null));
  assert.throws(() => cleanMap({ sections: [] }));
  assert.throws(() => cleanMap({ sections: [{ kind: 'road', spaces: [{ type: 'constructor' }, sp, sp, sp, sp] }] }));
  assert.throws(() => cleanMap({ sections: [{ kind: 'road', spaces: Array(121).fill(sp) }] }));
  assert.throws(() => cleanMap({ sections: [{ kind: 'road', spaces: [sp] }] }));
  const m = cleanMap({ v: 2, startCash: 1e99, sections: [{ kind: 'road', spaces: Array(5).fill({ type: 'money', amount: 'x', title: 'あ'.repeat(99) }) }] });
  assert.equal(m.startCash, 500000);
  assert.equal(m.sections[0].spaces[0].title.length, 12);
});

const fresh = (n, map = PRESETS[0]) => {
  const board = buildBoard(map); const s = createGame(people(n), map.startCash);
  for (const p of s.players) p.ready = true;
  s.phase = 'spin'; s.pending = null;
  return { board, s };
};
const road = (...types) => cleanMap({ v: 2, sections: [{ kind: 'road', spaces: [...types, 'skip', 'skip', 'skip', 'skip', 'skip'].map((x) => (typeof x === 'string' ? { type: x } : x)) }] });
const roll = (...ns) => { let i = 0; return () => { const n = ns[Math.min(i, ns.length - 1)]; i += 1; return (n - 0.5) / 10; }; };

test('番でない人の操作と、持っていないカードは断る', () => {
  const { board, s } = fresh(2);
  assert.ok(act(s, board, 1, { type: 'spin' }).error);
  assert.ok(act(s, board, 0, { type: 'item', item: 'pick', n: 8 }).error);
  assert.ok(act(s, board, 0, { type: 'item', item: '__proto__' }).error);
  assert.ok(act(s, board, 0, { type: 'repay' }).error);
  assert.ok(act(s, board, 0, null).error);
  assert.equal(s.seq, 0);
});

test('渋滞カードで相手を休ませ、ターボカードで目が2倍になる', () => {
  const { board, s } = fresh(3);
  s.players[0].items = ['delay', 'express'];
  assert.equal(act(s, board, 0, { type: 'item', item: 'delay', target: 1 }).error, undefined);
  assert.equal(act(s, board, 0, { type: 'item', item: 'express' }).error, undefined);
  act(s, board, 0, { type: 'spin' }, roll(1));
  assert.equal(s.players[0].pos, 2);
  assert.equal(s.turn, 2);
});

test('最初の番に自動車保険を選び、事故の支払いを1回だけ免除する', () => {
  const map = road({ type: 'money', amount: -9000, risk: 'car' });
  const board = buildBoard(map); const s = createGame(people(2), 5000);
  act(s, board, 0, { type: 'choose', id: 'yes' });
  assert.equal(s.turn, 0); assert.equal(s.players[0].cash, 4000);
  act(s, board, 0, { type: 'spin' }, roll(1));
  assert.equal(s.players[0].cash, 4000); assert.deepEqual(s.players[0].insurance, []);
  act(s, board, 1, { type: 'choose', id: 'no' });
  act(s, board, 1, { type: 'spin' }, roll(1));
  assert.equal(s.players[1].notes, 1); assert.equal(s.players[1].cash, 16000);
});

test('会社員は通過するだけでなれる。1枚しかない職業は早い者勝ち', () => {
  const { board, s } = fresh(2, road({ type: 'job', pool: 'company' }, 'pay', 'skip'));
  act(s, board, 0, { type: 'spin' }, roll(3));
  assert.equal(s.players[0].job.id, 'company'); assert.equal(s.players[0].cash, 5000 + 18000);
  const b = fresh(2, road({ type: 'job', pool: 'doctor' }));
  act(b.s, b.board, 0, { type: 'spin' }, roll(1));
  act(b.s, b.board, 0, { type: 'choose', id: 'doctor' });
  act(b.s, b.board, 1, { type: 'spin' }, roll(1));
  assert.equal(b.s.phase, 'spin'); assert.equal(b.s.players[1].job, null);
});

test('決算日: 手形は$25,000で返し、足りなければお宝と家を売る。返せなければ賭け', () => {
  const start = () => { const x = fresh(2, road('settle')); return { ...x, p: x.s.players[0] }; };
  let { s, board, p } = start();
  Object.assign(p, { notes: 2, cash: 10000, married: true, treasures: ['key'] });
  act(s, board, 0, { type: 'spin' }, roll(1));
  assert.equal(p.notes, 0); assert.equal(p.cash, 10000 + RULES.family + 20000 - 50000);
  ({ s, board, p } = start());
  Object.assign(p, { notes: 2, cash: 0 });
  act(s, board, 0, { type: 'spin' }, roll(1));
  assert.equal(s.pending.kind, 'gamble');
  act(s, board, 0, { type: 'choose', id: '7' }, roll(7));
  assert.equal(p.cash, 450000);
  ({ s, board, p } = start());
  Object.assign(p, { notes: 2, cash: 0, shares: 2 });
  act(s, board, 0, { type: 'spin' }, roll(1));
  act(s, board, 0, { type: 'choose', id: '7' }, roll(3));
  assert.equal(p.frontier, true); assert.equal(p.shares, 0);
  act(s, board, 1, { type: 'spin' }, roll(4));
  assert.equal(s.turn, 0); act(s, board, 0, { type: 'spin' }, roll(4));
  assert.equal(p.cash, 4000);
});

test('最後の清算: 家は2倍、株券は$10,000、お宝はカードの値段', () => {
  const { s, board } = fresh(2, road());
  const [a, b] = s.players;
  Object.assign(a, { houses: ['farm'], shares: 2, treasures: ['gem'], cash: 1000, settled: true });
  Object.assign(b, { goal: 1 }); s.arrived = 1;
  act(s, board, 0, { type: 'spin' }, roll(10));
  assert.equal(s.phase, 'over');
  const want = 1000 + RULES.arrive[1] + HOUSES.find((h) => h.id === 'farm').cost * 2 + 20000 + TREASURES.find((x) => x.id === 'gem').value;
  assert.equal(s.result.find((r) => r.p === 0).total, want);
});

test('万円だったころの自作マップは、ドルのマップに読みかえる', () => {
  const m = cleanMap({ startCash: 200, sections: [{ kind: 'road', spaces: [{ type: 'money', amount: 20 }, { type: 'memory' }, { type: 'home' }, { type: 'job', pool: 'general' }, { type: 'pay' }] }] });
  assert.deepEqual(m.sections[0].spaces.map((x) => x.type), ['money', 'treasure', 'marry', 'job', 'pay', 'settle']);
  assert.equal(m.sections[0].spaces[0].amount, 10000); assert.equal(m.startCash, 5000);
  assert.deepEqual(cleanMap(m), m);
});

test('マスが重ならずに並び、スタートは左下の隅に置かれる', () => {
  const list = (n) => Array.from({ length: n }, () => ({ type: 'money', title: 'お金', text: '', amount: 1000 }));
  const road = (n) => ({ kind: 'road', scene: 'dawn', name: '道', spaces: list(n) });
  const fork = (a, b, scene = 'noon') => ({ kind: 'fork', scene, title: '分岐', text: '', a: { name: 'A', desc: '', fee: 0, spaces: list(a) }, b: { name: 'B', desc: '', fee: 0, spaces: list(b) } });
  const own = [[road(5)], [road(120)], [road(4), fork(115, 1)], [road(4), fork(5, 5)], Array.from({ length: 16 }, (_, i) => fork(3, 4, i % 2 ? 'dusk' : 'night'))].map((sections) => cleanMap({ v: 2, title: 'x', sections }));
  for (const map of [...PRESETS, ...own]) {
    const { spaces, roads, width, height } = buildBoard(map);
    assert.ok(spaces[0].x < width / 3 && spaces[0].y > height * 0.7);
    assert.equal(roads.length, spaces.reduce((n, s) => n + s.next.length, 0));
    spaces.forEach((a, i) => {
      assert.ok(a.x > 60 && a.x < width - 60 && a.y > 50 && a.y < height - 50);
      for (const b of spaces.slice(0, i)) assert.ok(Math.abs(a.x - b.x) >= (tileW(a) + tileW(b)) / 2 + 8 || Math.abs(a.y - b.y) >= TILE_H + 8, `${map.title} ${b.id}と${a.id}が近すぎる`);
    });
  }
});

test('ガチャは値段どおりに減り、かぶりが続けば必ず新しいものが出て、全部そろうと止まる', () => {
  for (let k = 0; k < 50; k += 1) {
    let p = { money: 1e8, owned: [], miss: 0 };
    for (let r = draw(p); r; r = draw(p)) {
      assert.equal(r.purse.money, p.money - PRICE + (r.fresh ? 0 : REFUND));
      assert.equal(r.fresh, !p.owned.includes(r.prize.id));
      assert.ok(r.purse.miss <= PITY);
      p = r.purse;
    }
    assert.equal(new Set(p.owned).size, PRIZES.length);
  }
  assert.equal(draw({ money: PRICE - 1, owned: [], miss: 0 }), null);
});

test('全財産に入る額は、借金なら0、CPUだけなら半分、短いマップでは上限がある', () => {
  assert.equal(prizeOf(-5000, 40, 2), 0);
  assert.equal(prizeOf(200000, 40, 2), 200000);
  assert.equal(prizeOf(205000, 40, 1), 102000);
  assert.equal(prizeOf(9e6, 6, 2), 90000);
});

test('昇進は3回まで。通りすぎても挑戦でき、止まると必要な目が2つ小さい', () => {
  const { s, board } = fresh(2, road('rankup', 'skip', 'rankup', 'rankup', 'rankup')); const p = s.players[0];
  const cook = JOBS.find((j) => j.id === 'chef'); p.job = { id: 'chef', up: -1 };
  act(s, board, 0, { type: 'spin' }, roll(2, cook.from)); // 1マス目を通りすぎて昇進
  assert.deepEqual([p.pos, p.job.up], [2, 0]);
  s.turn = 0; act(s, board, 0, { type: 'spin' }, roll(1, cook.from - RULES.landBonus)); // 止まって昇進
  assert.equal(p.job.up, 1);
  s.turn = 0; act(s, board, 0, { type: 'spin' }, roll(1, 10));
  assert.equal(p.job.up, 2);
  const { cash } = p; s.turn = 0; act(s, board, 0, { type: 'spin' }, roll(1, 1));
  assert.equal(p.job.up, 2); assert.equal(p.cash, cash + RULES.topBonus);
  for (const j of JOBS) { assert.equal(j.ups.length, 3); [j, ...j.ups].reduce((a, b) => { assert.ok(b.salary > a.salary); return b; }); }
});

test('通りすぎる途中で選んだあと、残りの数だけ進む', () => {
  const { s, board } = fresh(2, road('house', 'pay', 'skip')); const p = s.players[0]; p.cash = 1e6;
  act(s, board, 0, { type: 'spin' }, roll(4));
  assert.deepEqual([s.pending.kind, s.pending.rest, p.pos], ['house', 3, 1]);
  act(s, board, 0, { type: 'choose', id: 'no' });
  assert.equal(p.pos, 4); assert.equal(s.turn, 1);
});

test('ゴールした人は自分でまわし、奇数でもらい、偶数で払う。$0より減らず、カードは使えない', () => {
  const { s, board } = fresh(3); const p = s.players[0];
  Object.assign(p, { goal: 1, pos: board.goal, cash: 5000, items: ['delay'] }); s.arrived = 1;
  assert.ok(act(s, board, 0, { type: 'item', item: 'delay', target: 1 }).error);
  act(s, board, 0, { type: 'spin' }, roll(7)); assert.equal(p.cash, 5000 + RULES.lucky); assert.equal(s.turn, 1);
  p.cash = 5000; s.turn = 0; act(s, board, 0, { type: 'spin' }, roll(9)); assert.equal(p.cash, 14000);
  s.turn = 0; act(s, board, 0, { type: 'spin' }, roll(4)); assert.equal(p.cash, 10000);
  s.turn = 0; act(s, board, 0, { type: 'spin' }, roll(10)); assert.equal(p.cash, 0); assert.equal(p.notes, 0);
  Object.assign(p, { cpu: true, cash: 0 }); s.turn = 2; act(s, board, 2, { type: 'spin' }, roll(1)); // CPUの分は待たずに進む
  assert.equal(s.turn, 1);
});

test('はじめから入っているマップは、ゴールの1つ手前が−$200,000で、大きく戻るマスがある', () => {
  for (const m of PRESETS) {
    const last = m.sections.at(-1).spaces.at(-1); assert.deepEqual([last.type, last.amount], ['money', -200000]);
    assert.ok(m.sections.some((x) => (x.spaces ?? []).some((q) => q.type === 'go' && q.amount <= -10)));
  }
});
