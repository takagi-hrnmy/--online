import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanCard, summary } from '../public/shared/record.js';
import { PRIZES } from '../public/shared/wear.js';
import { collect, myCard, purse } from '../public/js/purse.js';

test('成績は1ゲームにつき1度だけ、相手の種類ごとに数える', () => {
  assert.deepEqual(summary(purse().record), { plays: 0, ranks: [0, 0, 0, 0, 0, 0, 0, 0], best: null, mean: null });
  const money = purse().money;
  collect({ id: 'a', n: 100000, rank: 1, total: 100000, friends: true });
  collect({ id: 'a', n: 100000, rank: 1, total: 100000, friends: true });
  collect({ id: 'b', n: 0, rank: 8, total: -20000, friends: true });
  collect({ id: 'c', n: 20000, rank: 2, total: 40000, friends: false });
  assert.equal(purse().money, money + 120000);
  assert.deepEqual(summary(purse().record), { plays: 3, ranks: [1, 1, 0, 0, 0, 0, 0, 1], best: 100000, mean: 40000 });
  assert.deepEqual(summary(purse().record, 'friends').ranks, [1, 0, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(summary(purse().record, 'cpu'), { plays: 1, ranks: [0, 1, 0, 0, 0, 0, 0, 0], best: 40000, mean: 40000 });
});

test('部屋の人に見せる成績は、おかしな値を直し、全財産を含まない', () => {
  assert.deepEqual(cleanCard(myCard()), myCard());
  assert.ok(!JSON.stringify(myCard()).includes('money'));
  const odd = cleanCard({ record: { friends: { ranks: ['<b>', -3, 1e99], sum: 'x', best: null } }, frame: 999, x: 1 });
  assert.deepEqual(odd.record.friends, { ranks: [0, 0, 1e6, 0, 0, 0, 0, 0], sum: 0, best: null });
  assert.deepEqual([odd.frame, odd.bubble, odd.x], [PRIZES.filter((x) => x.kind === 'frame').length, 0, undefined]);
});
