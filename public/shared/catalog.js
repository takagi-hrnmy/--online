// 仕事・家・暮らし・カードの一覧。金額の単位は「万円」。
export const JOBS = {
  general: [
    { id: 'baker', name: 'パン職人', salary: 55, note: '朝が早い' },
    { id: 'driver', name: 'バスの運転士', salary: 65, note: '指差し確認が癖になる' },
    { id: 'hair', name: '美容師', salary: 60, note: 'うわさ話にくわしい' },
    { id: 'carpenter', name: '大工', salary: 70, note: '自分の家は後回し' },
    { id: 'comedian', name: 'お笑い芸人', salary: 0, spin: 12, note: '給料はルーレットの目×12万円' },
    { id: 'farmer', name: 'いちご農家', salary: 60, note: '冬がいちばん忙しい' },
  ],
  pro: [
    { id: 'doctor', name: '医師', salary: 110, note: '自分は病院ぎらい' },
    { id: 'lawyer', name: '弁護士', salary: 100, note: '夫婦げんかにも負けない' },
    { id: 'engineer', name: 'エンジニア', salary: 90, note: '家電の修理も頼まれる' },
    { id: 'architect', name: '建築士', salary: 95, note: '積み木に本気を出す' },
    { id: 'teacher', name: '先生', salary: 80, note: '街で必ず声をかけられる' },
    { id: 'manga', name: '漫画家', salary: 0, spin: 18, note: '給料はルーレットの目×18万円' },
  ],
};

export const HOUSES = [
  { id: 'rent', name: '川べりの賃貸', cost: 0, value: 0, desc: '0円。身軽がいちばん' },
  { id: 'kominka', name: 'なぞの古民家', cost: 150, spin: 55, desc: '150万円。ゴールで目×55万円に化ける' },
  { id: 'flat', name: '駅前マンション', cost: 300, value: 380, desc: '300万円。ゴールで380万円' },
  { id: 'villa', name: '丘の上の一軒家', cost: 600, value: 740, desc: '600万円。ゴールで740万円' },
];

export const HOMES = [
  { id: 'partner', name: 'パートナーと暮らす', desc: '全員からご祝儀20万円。家族が増えやすい' },
  { id: 'cat', name: '猫と暮らす', desc: '準備に30万円。給料日ごとに癒やし効果で+15万円' },
  { id: 'solo', name: '気ままにひとり', desc: '浮いたお金で+100万円' },
];

export const ITEMS = {
  express: { name: 'ターボカード', desc: '次のルーレットの目が2倍になる' },
  pick: { name: 'ナビカード', desc: '1〜10の好きな数だけ進める' },
  split: { name: '割り勘レシート', desc: '全員から25万円ずつ集める' },
  delay: { name: '渋滞カード', desc: '選んだ相手を1回休みにする' },
  insure: { name: '保険カード', desc: '持っているだけで、50万円以上の損を1回防ぐ', passive: true },
};
