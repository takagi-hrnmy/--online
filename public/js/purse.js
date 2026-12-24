// ガチャ用の全財産と、手に入れた飾りと、これまでの成績。名前やアイコンと同じく、この端末の中だけに置く。
import { draw, GIFT, PRICE, PRIZES } from '../shared/wear.js';
import { cleanRecord } from '../shared/record.js';

const KEY = 'jd-purse';
let memory = null; // 保存できない環境では、開いている間だけ覚えておく
export function purse() {
  let p = memory;
  try { p = JSON.parse(localStorage.getItem(KEY)) ?? p; } catch { /* こわれていたら作り直す */ }
  return {
    money: Number.isSafeInteger(p?.money) && p.money >= 0 ? p.money : GIFT,
    owned: PRIZES.map((x) => x.id).filter((id) => p?.owned?.includes(id)),
    miss: Number(p?.miss) || 0,
    games: Array.isArray(p?.games) ? p.games : [], // 受け取りずみのゲーム
    record: cleanRecord(p?.record),
  };
}
function save(p) {
  memory = p;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* memory だけで続ける */ }
}

// 終わったゲームの資産と成績を1度だけ受け取る。つなぎ直しで同じ結果が届いても増えない
export function collect({ id, n, rank, total, friends }) {
  const p = purse();
  if (p.games.includes(id)) return false;
  const t = p.record[friends ? 'friends' : 'cpu'];
  t.ranks[rank - 1] += 1; t.sum += total; t.best = Math.max(t.best ?? total, total);
  save({ ...p, money: p.money + n, games: [...p.games, id].slice(-50) });
  return true;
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

// 同じ部屋の人に見せる、自分の成績と飾りの数
export function myCard() {
  const { record, owned } = purse();
  const have = (kind) => PRIZES.filter((x) => x.kind === kind && owned.includes(x.id)).length;
  return { record, frame: have('frame'), bubble: have('bubble') };
}
