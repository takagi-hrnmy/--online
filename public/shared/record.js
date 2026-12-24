// 成績の形とまとめ方。友だちとの対戦(friends)とCPUだけの対戦(cpu)を分けて数える。
import { PRIZES } from './wear.js';

const count = (v, max = 1e6) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
const money = (v) => (Number.isFinite(v) ? Math.min(1e12, Math.max(-1e12, Math.round(v))) : null);
// ranks は1位から8位までの回数
const tally = (t) => ({ ranks: Array.from({ length: 8 }, (_, i) => count(t?.ranks?.[i])), sum: money(t?.sum) ?? 0, best: money(t?.best) });
export const cleanRecord = (r) => ({ friends: tally(r?.friends), cpu: tally(r?.cpu) });

const total = (kind) => PRIZES.filter((x) => x.kind === kind).length;
// 同じ部屋の人に見せる分。全財産は見せない
export const cleanCard = (c) => ({ record: cleanRecord(c?.record), frame: count(c?.frame, total('frame')), bubble: count(c?.bubble, total('bubble')) });

// kind は all / friends / cpu
export function summary({ friends, cpu }, kind = 'all') {
  const list = kind === 'all' ? [friends, cpu] : [kind === 'cpu' ? cpu : friends];
  const ranks = friends.ranks.map((_, i) => list.reduce((n, t) => n + t.ranks[i], 0));
  const plays = ranks.reduce((a, b) => a + b, 0);
  const best = list.map((t) => t.best).filter((x) => x !== null);
  return { plays, ranks, best: best.length ? Math.max(...best) : null, mean: plays ? Math.round(list.reduce((n, t) => n + t.sum, 0) / plays / 1000) * 1000 : null };
}
