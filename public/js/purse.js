// ガチャ用の全財産と、手に入れた飾りと、これまでの成績。名前やアイコンと同じく、この端末の中だけに置く。
import { draw, GIFT, PRICE, PRIZES } from '../shared/wear.js';

const KEY = 'jd-purse';
// 友だちとの対戦(friends)とCPUだけの対戦(cpu)を分けて数える。ranks は1位から8位までの回数
const tally = (t) => ({ ranks: Array.from({ length: 8 }, (_, i) => Number(t?.ranks?.[i]) || 0), sum: Number(t?.sum) || 0, best: Number.isFinite(t?.best) ? t.best : null });
let memory = null; // 保存できない環境では、開いている間だけ覚えておく
export function purse() {
  let p = memory;
  try { p = JSON.parse(localStorage.getItem(KEY)) ?? p; } catch { /* こわれていたら作り直す */ }
  return {
    money: Number.isSafeInteger(p?.money) && p.money >= 0 ? p.money : GIFT,
    owned: PRIZES.map((x) => x.id).filter((id) => p?.owned?.includes(id)),
    miss: Number(p?.miss) || 0,
    games: Array.isArray(p?.games) ? p.games : [], // 受け取りずみのゲーム
    record: { friends: tally(p?.record?.friends), cpu: tally(p?.record?.cpu) },
  };
}
function save(p) {
  memory = p;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* memory だけで続ける */ }
}

// 終わったゲームの資産と成績を1度だけ受け取る。つなぎ直しで同じ結果が届いても増えない
export function collect({ id, n, rank, total, friends }) {
  const p = purse();
  if (p.games.includes(id)) return;
  const t = p.record[friends ? 'friends' : 'cpu'];
  t.ranks[rank - 1] += 1; t.sum += total; t.best = Math.max(t.best ?? total, total);
  save({ ...p, money: p.money + n, games: [...p.games, id].slice(-50) });
}

// 演出の途中で閉じても損をしないように、結果を先に保存する
// n回分のお金がなければひかない。途中で全部そろったら、残りの分は減らさずにやめる
export function pull(n = 1) {
  let p = purse(); const got = [];
  if (p.money < PRICE * n) return got;
  for (let i = 0; i < n; i += 1) {
    const r = draw(p);
    if (!r) break;
    p = r.purse; got.push(r);
  }
  save(p);
  return got;
}

// 成績のまとめ。kind は all / friends / cpu
export function results(kind = 'all') {
  const { friends, cpu } = purse().record;
  const list = kind === 'all' ? [friends, cpu] : [kind === 'cpu' ? cpu : friends];
  const ranks = friends.ranks.map((_, i) => list.reduce((n, t) => n + t.ranks[i], 0));
  const plays = ranks.reduce((a, b) => a + b, 0);
  const best = list.map((t) => t.best).filter((x) => x !== null);
  return { plays, ranks, best: best.length ? Math.max(...best) : null, mean: plays ? Math.round(list.reduce((n, t) => n + t.sum, 0) / plays / 1000) * 1000 : null };
}
