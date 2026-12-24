// ガチャ用の全財産と、手に入れた飾り。名前やアイコンと同じく、この端末の中だけに置く。
import { draw, GIFT, PRICE, PRIZES } from '../shared/wear.js';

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
  };
}
function save(p) {
  memory = p;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* memory だけで続ける */ }
}

// 終わったゲームの資産を1度だけ受け取る。つなぎ直しで同じ結果が届いても増えない
export function collect({ id, n }) {
  const p = purse();
  if (p.games.includes(id)) return;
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
