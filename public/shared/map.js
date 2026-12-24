import { INSURANCE, JOBS, RULES, usd } from './catalog.js';

// マップのデータ形式の検査と、盤面(マスの座標とつながり)への変換。
//
// マップ = { id, title, startCash, sections: [...] }
//   v: 2 はドル表記の形式。v のない古いマップ(万円表記)は cleanMap() が読みかえる
//   bump: true で追突ルール(同じマスに先にいる人へ払う)
//   道      { kind:'road', scene, name, spaces:[マス...] }
//   分かれ道 { kind:'fork', scene, title, text, a:{name,desc,fee,spaces}, b:{...} }
// スタート・ゴール・分岐点は自動で置かれるので、データには含めない。

export const SCENES = { dawn: '学校の町', noon: '都会', dusk: '海辺', night: '高原' };

// amount: 編集できる数値の範囲。stop: 通りすぎずに必ず止まる。pass: 通りすぎるだけでも効果がある。
export const TYPES = {
  money: { name: 'お金の増減', help: '止まった人のお金が増える（マイナスで減る）', amount: [-500000, 500000], def: 10000 },
  pay: { name: '給料日', help: '止まっても、通りすぎても、職業カードの給料がもらえる。職業がなければルーレットの目×$1,000', pass: true },
  job: { name: '就職', help: '職業カードを受け取れる。同じカードはほかの人と重ならない', pass: true },
  rankup: { name: 'ランクアップ', help: 'ルーレットをまわし、職業カードに書かれた目が出ると昇進する' },
  treasure: { name: 'お宝', help: 'お宝カードを1枚引く。ゲーム終了時にカードの値段で売れる' },
  house: { name: '家を買う', help: '必ず止まる。残っている家から1軒選ぶ。ゲーム終了時に2倍で売れる', stop: true },
  marry: { name: '結婚', help: '必ず止まる。ルーレットで1〜7が出たら結婚し、全員からお祝いをもらう', stop: true },
  child: { name: '家族', help: '同乗者が1人増える。決算日に1人$30,000になる' },
  insure: { name: '保険', help: '生命保険、火災保険、自動車保険に入れる' },
  fire: { name: '家を失う', help: '持っている家を1軒失う。火災保険があれば、買った値段を受け取る' },
  stock: { name: '株を買う', help: '株券を3枚まで買える。1枚$8,000で、終了時は$10,000になる' },
  market: { name: '株価変動', help: 'ルーレットで株価が動き、株券を持つ全員がもらうか払うかする' },
  item: { name: 'カード', help: '便利なカードを1枚もらう' },
  duel: { name: '対決', help: '相手を選び、ルーレットの目で勝負する' },
  first: { name: '一番乗り', help: '最初に着いた人がもらい、持ち主になる。あとから来た人は持ち主に半額を払う', amount: [1000, 500000], def: 40000 },
  luck: { name: '運だめし', help: 'ルーレットをまわし、奇数ならもらえて、偶数なら払う', amount: [1000, 500000], def: 30000 },
  lot: { name: 'くじ', help: '$20,000でくじを引くか選ぶ' },
  gift: { name: 'みんなと', help: '全員から集める（マイナスで全員に配る）', amount: [-50000, 50000], def: 3000 },
  tax: { name: '税金', help: '所持金の1割を払う' },
  go: { name: '進む・戻る', help: '指定した数だけ進む（マイナスで戻る）', amount: [-6, 6], def: 2 },
  warp: { name: 'トンネル', help: '次のトンネルへ抜ける。最後のトンネルは1つ前へ逆もどり。2つ以上置いて使う' },
  skip: { name: '1回休み', help: '次の番を休む' },
  settle: { name: '決算日', help: '必ず止まる。同乗者の分をもらい、約束手形をすべて返す。返せないと「人生最大の賭け」。ゴールの手前に置く', stop: true },
};
export const POOLS = { any: '残っている職業から2枚', pro: '会社員以外から2枚', ...Object.fromEntries(JOBS.map((j) => [j.id, j.name])) };
export const RISKS = { none: 'なし', car: INSURANCE.car.name, life: INSURANCE.life.name };

export const LIMITS = { sections: 16, spaces: 120, min: 5, title: 12, text: 60, mapTitle: 20, name: 12 };

const str = (v, max, fallback = '') => {
  // 制御文字と、表示の向きを変える文字を取りのぞく
  const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim() : '';
  return [...s].slice(0, max).join('') || fallback;
};
const int = (v, lo, hi, d) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Math.min(hi, Math.max(lo, Math.round(Number(v)))) : d);

function cleanSpace(raw) {
  if (!raw || !Object.hasOwn(TYPES, raw.type)) throw new Error('知らない種類のマスがあります');
  const t = TYPES[raw.type];
  const s = { type: raw.type, title: str(raw.title, LIMITS.title, t.name), text: str(raw.text, LIMITS.text) };
  if (t.amount) s.amount = int(raw.amount, ...t.amount, t.def);
  if (raw.type === 'go' && s.amount === 0) s.amount = 1;
  if (raw.type === 'money' && s.amount < 0 && (raw.risk === 'car' || raw.risk === 'life')) s.risk = raw.risk;
  if (raw.type === 'job') {
    s.pool = Object.hasOwn(POOLS, raw.pool) ? raw.pool : 'any';
    if (raw.must === true) s.must = true;
  }
  return s;
}

// 万円表記だったころのマップを、いまの形式に読みかえる
function upgrade(raw) {
  const cash = (n) => Math.round((Number(n) || 0) / 2) * 1000;
  const swap = { memory: 'treasure', home: 'marry' };
  const fix = (sp) => {
    if (!sp || typeof sp !== 'object') return sp;
    const o = { ...sp, type: Object.hasOwn(swap, sp.type) ? swap[sp.type] : sp.type };
    if (['money', 'first', 'luck'].includes(o.type)) o.amount = cash(o.amount);
    if (o.type === 'gift') o.amount = Math.round((Number(o.amount) || 0) / 5) * 1000;
    if (o.type === 'job') { o.pool = o.pool === 'general' ? 'company' : o.pool; o.must = o.pool !== 'company'; }
    if (o.type === 'marry' && o.title === '暮らしの相談所') Object.assign(o, { title: '運命の出会い', text: '結婚するかどうかは、ルーレットしだい。' });
    return o;
  };
  const list = (l) => (Array.isArray(l) ? l.map(fix) : l);
  const side = (x) => x && { ...x, fee: cash(x.fee), spaces: list(x.spaces) };
  const sections = raw.sections.map((s) => (s?.kind === 'fork' ? { ...s, a: side(s.a), b: side(s.b) } : { ...s, spaces: list(s?.spaces) }));
  const last = sections.at(-1);
  if (last?.kind === 'road' && Array.isArray(last.spaces)) last.spaces.push({ type: 'settle', title: '決算日', text: 'ここまでの人生を清算しよう。' });
  return { ...raw, startCash: RULES.startCash, sections };
}

// 外から来たマップを安全な形に作り直す。直せないものは例外を投げる。
export function cleanMap(raw) {
  if (!raw || !Array.isArray(raw.sections)) throw new Error('マップのデータではありません');
  if (raw.v !== 2) raw = upgrade(raw);
  if (!raw.sections.length) throw new Error('区間が1つもありません');
  if (raw.sections.length > LIMITS.sections) throw new Error(`区間は${LIMITS.sections}個までです`);
  let count = 0; let shortest = 0;
  const list = (v) => {
    if (!Array.isArray(v)) throw new Error('マップのデータがこわれています');
    count += v.length;
    if (count > LIMITS.spaces) throw new Error(`マスは${LIMITS.spaces}個までです`);
    return v.map(cleanSpace);
  };
  const sections = raw.sections.map((s) => {
    const scene = Object.hasOwn(SCENES, s?.scene) ? s.scene : 'noon';
    if (s?.kind === 'fork') {
      const side = (r, name) => {
        const spaces = list(r?.spaces);
        if (!spaces.length) throw new Error('分かれ道には、どちらの道にもマスが必要です');
        return { name: str(r.name, LIMITS.name, name), desc: str(r.desc, LIMITS.text), fee: int(r.fee, 0, 500000, 0), spaces };
      };
      const a = side(s.a, '左の道'); const b = side(s.b, '右の道');
      shortest += Math.min(a.spaces.length, b.spaces.length);
      return { kind: 'fork', scene, title: str(s.title, LIMITS.title, 'わかれ道'), text: str(s.text, LIMITS.text), a, b };
    }
    const spaces = list(s?.spaces);
    shortest += spaces.length;
    return { kind: 'road', scene, name: str(s.name, LIMITS.name), spaces };
  });
  if (shortest < LIMITS.min) throw new Error(`スタートからゴールまで${LIMITS.min}マス以上にしてください`);
  return { v: 2, id: str(raw.id, 40, 'map'), title: str(raw.title, LIMITS.mapTitle, '名前のないマップ'), startCash: int(raw.startCash, 0, 500000, RULES.startCash), ...(raw.bump === true && { bump: true }), sections };
}

export const MAP_W = 400;
export const BANNER = 176; // 時代の境目に置く見出しと模型の高さ
const COLS = [54, 151, 249, 346];
const ROW = 112;

export function buildBoard(map) {
  const spaces = []; const zones = [];
  let y = 0; let tails = [];
  let col = 0; let dir = 1; let open = false; // 蛇行の現在位置
  const add = (data, x, yy, scene, from) => {
    const s = { ...data, id: spaces.length, x, y: yy, scene, next: [] };
    s.stop = !!TYPES[data.type]?.stop || !!data.must || data.type === 'route' || data.type === 'goal';
    spaces.push(s);
    for (const t of from) spaces[t].next.push(s.id);
    return s.id;
  };
  const newRow = () => { if (open) y += ROW; col = 0; dir = 1; open = false; };
  const zone = (scene, name) => {
    if (zones.at(-1)?.scene === scene) return;
    newRow();
    if (zones.length) zones.at(-1).y1 = y;
    zones.push({ scene, name, y0: y, y1: 0 });
    y += BANNER;
  };
  const wide = (data, scene) => { newRow(); tails = [add(data, MAP_W / 2, y, scene, tails)]; y += ROW; };
  const step = (data, scene) => {
    tails = [add(data, COLS[col], y, scene, tails)];
    open = true;
    col += dir;
    if (col > 3 || col < 0) { col = col < 0 ? 0 : 3; dir = -dir; y += ROW; open = false; }
  };

  map.sections.forEach((sec, i) => {
    zone(sec.scene, sec.name || sec.title);
    if (i === 0) step({ type: 'start', title: '旅のはじまり', text: 'ここから出発。' }, sec.scene);
    if (sec.kind === 'road') {
      for (const sp of sec.spaces) (TYPES[sp.type].stop || sp.must ? wide : step)(sp, sec.scene);
      return;
    }
    wide({ type: 'route', title: sec.title, text: sec.text, routes: [] }, sec.scene);
    const fork = tails[0];
    const rowsOf = (r) => Math.ceil(r.spaces.length / 2);
    const rows = Math.max(rowsOf(sec.a), rowsOf(sec.b));
    const ends = [];
    for (const [id, r, xs] of [['a', sec.a, [151, 54]], ['b', sec.b, [249, 346]]]) {
      const gap = rowsOf(r) > 1 ? ((rows - 1) * ROW) / (rowsOf(r) - 1) : 0;
      let prev = fork;
      r.spaces.forEach((sp, k) => {
        const row = Math.floor(k / 2);
        prev = add(sp, xs[row % 2 ? 1 - (k % 2) : k % 2], y + row * gap, sec.scene, [prev]);
        if (k === 0) {
          const desc = [r.fee ? `費用${usd(r.fee)}` : '', `${r.spaces.length}マス`, r.desc].filter(Boolean).join('。');
          spaces[fork].routes.push({ id, name: r.name, desc, fee: r.fee, to: prev });
        }
      });
      ends.push(prev);
    }
    y += rows * ROW;
    tails = ends;
  });
  wide({ type: 'goal', title: '旅のおわり', text: '長い旅、おつかれさまでした。' }, map.sections.at(-1).scene);
  y += 30;
  zones.at(-1).y1 = y;
  return { spaces, zones, height: y, goal: spaces.length - 1, bump: !!map.bump };
}
