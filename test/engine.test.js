import test from 'node:test';
import assert from 'node:assert/strict';
import { act, autoAction, createGame } from '../public/shared/engine.js';
import { buildBoard, cleanMap, TYPES } from '../public/shared/map.js';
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
    for (const p of s.players) assert.ok(p.cash >= 0 && Number.isInteger(p.cash));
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
      assert.deepEqual(s.players.map((p) => p.goal).sort((a, b) => a - b), people(n).map((_, i) => i + 1));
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
    const map = cleanMap({ startCash: 0, sections: [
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
  const m = cleanMap({ startCash: 1e99, sections: [{ kind: 'road', spaces: Array(5).fill({ type: 'money', amount: 'x', title: 'あ'.repeat(99) }) }] });
  assert.equal(m.startCash, 9999);
  assert.equal(m.sections[0].spaces[0].title.length, 12);
});

test('番でない人の操作と、持っていないきっぷは断る', () => {
  const board = buildBoard(PRESETS[0]); const s = createGame(people(2));
  assert.ok(act(s, board, 1, { type: 'spin' }).error);
  assert.ok(act(s, board, 0, { type: 'item', item: 'pick', n: 8 }).error);
  assert.ok(act(s, board, 0, { type: 'item', item: '__proto__' }).error);
  assert.ok(act(s, board, 0, null).error);
  assert.equal(s.seq, 0);
});

test('渋滞カードで相手を休ませ、ターボカードで目が2倍になる', () => {
  const board = buildBoard(PRESETS[0]); const s = createGame(people(3));
  s.players[0].items = ['delay', 'express'];
  assert.equal(act(s, board, 0, { type: 'item', item: 'delay', target: 1 }).error, undefined);
  assert.equal(act(s, board, 0, { type: 'item', item: 'express' }).error, undefined);
  act(s, board, 0, { type: 'spin' }, () => 0.01); // 目は1、2マス進んで思い出
  assert.equal(s.players[0].pos, 2);
  assert.equal(s.turn, 2);
});
