import test from 'node:test';
import assert from 'node:assert/strict';
import { collect, purse, results } from '../public/js/purse.js';

test('成績は1ゲームにつき1度だけ、相手の種類ごとに数える', () => {
  assert.deepEqual(results(), { plays: 0, ranks: [0, 0, 0, 0, 0, 0, 0, 0], best: null, mean: null });
  const money = purse().money;
  collect({ id: 'a', n: 100000, rank: 1, total: 100000, friends: true });
  collect({ id: 'a', n: 100000, rank: 1, total: 100000, friends: true });
  collect({ id: 'b', n: 0, rank: 8, total: -20000, friends: true });
  collect({ id: 'c', n: 20000, rank: 2, total: 40000, friends: false });
  assert.equal(purse().money, money + 120000);
  assert.deepEqual(results(), { plays: 3, ranks: [1, 1, 0, 0, 0, 0, 0, 1], best: 100000, mean: 40000 });
  assert.deepEqual(results('friends').ranks, [1, 0, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(results('cpu'), { plays: 1, ranks: [0, 1, 0, 0, 0, 0, 0, 0], best: 40000, mean: 40000 });
});
