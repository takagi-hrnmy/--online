// 職業・お宝・家・保険・カードの一覧。金額の単位はドル。
export const usd = (n) => `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US')}`;

export const RULES = {
  startCash: 5000,
  noteGet: 20000, // 約束手形1枚で借りられる額。決算日より前なら同じ額で返せる
  noteDue: 25000, // 決算日以降に返す額
  family: 30000, // 決算日に、同乗者1人につきもらえる額
  share: 10000, // 株券1枚の、ゲーム終了時の値段
  sharePrice: 8000, // 株券を買うときの値段
  houseRate: 2, // 家は買った値段の何倍で売れるか
  jackpot: 500000, // 人生最大の賭け
  wage: 1000, // 職業がないときの給料(×ルーレットの目)
  frontier: 1000, // 開拓地での収入(×ルーレットの目)
  goalLucky: 20000, // ゴールした人が8を出したとき
  seats: 6, // 車に乗れる同乗者の数
  bump: 3000, // 追突ルールで払う額
  arrive: [100000, 60000, 30000, 15000, 5000, 0, 0, 0],
};

// up: ランクアップ後。from 以上の目が出ればランクアップする。count: カードの枚数(ないものは1枚)
export const JOBS = [
  { id: 'company', name: '会社員', emblem: 'bag', salary: 18000, count: 8, from: 4, ups: [{ name: '部長', salary: 30000 }, { name: '社長', salary: 45000 }] },
  { id: 'doctor', name: '医師', emblem: 'cross', salary: 32000, from: 8, ups: [{ name: '名医', salary: 52000 }] },
  { id: 'lawyer', name: '弁護士', emblem: 'scale', salary: 30000, from: 7, ups: [{ name: '敏腕弁護士', salary: 46000 }] },
  { id: 'pilot', name: 'パイロット', emblem: 'plane', salary: 28000, from: 6, ups: [{ name: '機長', salary: 42000 }] },
  { id: 'architect', name: '建築家', emblem: 'ruler', salary: 26000, from: 6, ups: [{ name: '世界的建築家', salary: 44000 }] },
  { id: 'scientist', name: '科学者', emblem: 'flask', salary: 24000, from: 9, ups: [{ name: '大発明家', salary: 68000 }] },
  { id: 'chef', name: '料理人', emblem: 'chef', salary: 22000, from: 5, ups: [{ name: 'オーナーシェフ', salary: 38000 }] },
  { id: 'hair', name: '美容師', emblem: 'scissors', salary: 21000, from: 4, ups: [{ name: 'カリスマ美容師', salary: 34000 }] },
  { id: 'manga', name: '漫画家', emblem: 'pen', salary: 20000, from: 8, ups: [{ name: '国民的漫画家', salary: 60000 }] },
  { id: 'actor', name: '俳優', emblem: 'star', salary: 16000, from: 8, ups: [{ name: '銀幕の大スター', salary: 70000 }] },
  { id: 'gamedev', name: 'ゲーム開発者', emblem: 'pad', salary: 24000, from: 6, ups: [{ name: '伝説の開発者', salary: 42000 }] },
];

export const TREASURES = [
  { id: 'cat', name: '黄金の招き猫', emblem: 'cat', value: 120000, text: 'なぜか毎晩、向きが変わる。' },
  { id: 'gem', name: '深海の青いダイヤ', emblem: 'gem', value: 200000, text: '持ち主はみな泳ぎがうまい。' },
  { id: 'crown', name: '小さな国の王冠', emblem: 'crown', value: 150000, text: '国は地図から消えたが冠は残った。' },
  { id: 'car', name: '幻の試作車', emblem: 'car', value: 100000, text: '世界に1台。ただし動かない。' },
  { id: 'guitar', name: '伝説のギター', emblem: 'guitar', value: 80000, text: '弦は1本だけ当時のまま。' },
  { id: 'knight', name: 'チェス王の駒', emblem: 'knight', value: 70000, text: '最後の一手に使われた騎士。' },
  { id: 'scroll', name: '海賊の地図', emblem: 'scroll', value: 60000, text: '宝の場所だけ破れている。' },
  { id: 'cup', name: '皇帝の茶碗', emblem: 'cup', value: 60000, text: '孫が一度、ごはんを盛った。' },
  { id: 'ship', name: '幽霊船の模型', emblem: 'ship', value: 50000, text: '船員の数が合わない。' },
  { id: 'camera', name: '最初の一枚を撮った機械', emblem: 'camera', value: 50000, text: 'レンズにまだ誰かの指紋。' },
  { id: 'tree', name: '千年の盆栽', emblem: 'tree', value: 40000, text: '水やり当番が世襲制。' },
  { id: 'plane', name: '初飛行の翼', emblem: 'plane', value: 40000, text: '飛んだのは12秒だけ。' },
  { id: 'hat', name: '大泥棒の帽子', emblem: 'hat', value: 30000, text: '返しに来た、という手紙つき。' },
  { id: 'key', name: '開かずの金庫の鍵', emblem: 'key', value: 20000, text: '金庫のほうが見つからない。' },
];

// 家は1軒ずつしかない(早い者勝ち)。手持ちの現金でだけ買える。
export const HOUSES = [
  { id: 'trailer', name: 'トレーラーハウス', cost: 5000, text: '住所は毎朝変わる。' },
  { id: 'cabin', name: '森の丸太小屋', cost: 10000, text: '隣人はリス。' },
  { id: 'boat', name: '運河のボートハウス', cost: 15000, text: '寝返りで少し揺れる。' },
  { id: 'town', name: '坂道の長屋', cost: 20000, text: '夕飯の匂いで今日の献立がわかる。' },
  { id: 'loft', name: '倉庫街のロフト', cost: 30000, text: '天井が高い。暖房費も高い。' },
  { id: 'farm', name: '丘の農場', cost: 40000, text: '目覚ましはニワトリ。' },
  { id: 'tower', name: '最上階の部屋', cost: 60000, text: '忘れ物を取りに戻るのが遠い。' },
  { id: 'beach', name: '白浜の別荘', cost: 80000, text: '玄関の砂がなくならない。' },
  { id: 'castle', name: '湖畔の古城', cost: 100000, text: '部屋の数を誰も知らない。' },
];

export const INSURANCE = {
  car: { name: '自動車保険', cost: 1000, desc: '車の事故やトラブルの支払いを1回免除' },
  life: { name: '生命保険', cost: 5000, desc: '病気やけがの支払いを1回免除' },
  fire: { name: '火災保険', cost: 5000, desc: '家を失ったとき、買った値段を受け取る' },
};

export const ITEMS = {
  express: { name: 'ターボカード', desc: '次のルーレットの目が2倍になる' },
  pick: { name: 'ナビカード', desc: '1〜10の好きな数だけ進める' },
  split: { name: '割り勘レシート', desc: '全員から$5,000ずつ集める' },
  delay: { name: '渋滞カード', desc: '選んだ相手を1回休みにする' },
};
