// ガチャで出る飾り(アイコンのフレームと、チャットの吹き出し)と、全財産のたまり方の決まり。
// 絵柄は js/wear-art.js と css/style.css が描く。使うのはゲーム内のお金だけ。
export const RARITY = [
  { name: 'ノーマル', rate: 65 },
  { name: 'レア', rate: 27 },
  { name: 'スーパーレア', rate: 8 },
];
const list = (kind, rows) => rows.map(([id, name, rare]) => ({ kind, id, name, rare }));
export const PRIZES = [
  ...list('frame', [
    ['brass', '真ちゅうの輪', 0], ['rope', '船乗りのロープ', 0], ['wood', '木の丸わく', 0], ['candy', '紅白しま', 0], ['tile', '青いタイル', 0], ['stitch', '革のステッチ', 0],
    ['laurel', '月桂樹', 1], ['gear', '歯車', 1], ['night', '星空', 1], ['wheel', 'ルーレット', 1],
    ['crown', '王冠', 2], ['wings', '金の翼', 2], ['gem', '宝石', 2],
  ]),
  ...list('bubble', [
    ['memo', 'メモ用紙', 0], ['sky', '空色', 0], ['cherry', '桜色', 0], ['grass', '若草', 0],
    ['bond', '株券', 1], ['stars', '夜空', 1], ['ticket', '切符', 1],
    ['gold', '金箔', 2], ['velvet', '赤い幕', 2],
  ]),
];
export const PRICE = 30000;
export const MANY = 10; // 十連でひく数。値引きはない
export const REFUND = 10000; // 持っているものが出たときに戻る額
export const GIFT = PRICE; // はじめに1回ひける分
export const PITY = 9; // 続けてこの回数かぶったら、次は必ず持っていないものが出る
const PER_SPACE = 15000; // 1回のゲームで全財産に入る上限(マス1つあたり)。短い自作マップで荒かせぎできないようにする

const known = (kind, id) => (PRIZES.some((x) => x.kind === kind && x.id === id) ? id : null);
export const cleanWear = (w) => ({ frame: known('frame', w?.frame), bubble: known('bubble', w?.bubble) });

// ゲームが終わったときに、最終資産から全財産に入る額。借金では減らない。相手がCPUだけなら半分
export function prizeOf(total, spaces, humans) {
  const n = Math.min(Math.max(0, total), spaces * PER_SPACE) * (humans > 1 ? 1 : 0.5);
  return Math.floor(n / 1000) * 1000;
}

// purse = {money, owned:[飾りのid], miss} から1回ひく。新しい purse と、出たものを返す
export function draw(purse, rng = Math.random) {
  const rest = PRIZES.filter((x) => !purse.owned.includes(x.id));
  if (purse.money < PRICE || !rest.length) return null;
  const pool = purse.miss >= PITY ? rest : PRIZES;
  const ranks = RARITY.map((r, i) => ({ ...r, all: pool.filter((x) => x.rare === i) })).filter((r) => r.all.length);
  let at = rng() * ranks.reduce((n, r) => n + r.rate, 0);
  const rank = ranks.find((r) => { at -= r.rate; return at < 0; }) ?? ranks.at(-1);
  const prize = rank.all[Math.floor(rng() * rank.all.length)];
  const fresh = rest.includes(prize);
  return {
    prize, fresh,
    purse: { ...purse, money: purse.money - PRICE + (fresh ? 0 : REFUND), owned: fresh ? [...purse.owned, prize.id] : purse.owned, miss: fresh ? 0 : purse.miss + 1 },
  };
}
