// マップのデータ形式の検査と、盤面(マスの座標とつながり)への変換。
//
// マップ = { id, title, startCash, sections: [...] }
//   道      { kind:'road', scene, name, spaces:[マス...] }
//   分かれ道 { kind:'fork', scene, title, text, a:{name,desc,fee,spaces}, b:{...} }
// スタート・ゴール・分岐点は自動で置かれるので、データには含めない。

export const SCENES = { dawn: '学校の町', noon: '都会', dusk: '海辺', night: '高原' };

// amount: 編集できる数値の範囲。stop: 通りすぎずに必ず止まる。
export const TYPES = {
  money: { name: 'お金の増減', mark: '円', help: '止まった人のお金が増える(マイナスで減る)', amount: [-9999, 9999], def: 50 },
  pay: { name: '給料日', mark: '給', help: '止まっても、通りすぎても給料がもらえる' },
  item: { name: 'カード', mark: '札', help: '便利なカード(アイテム)を1枚もらう' },
  memory: { name: '思い出', mark: '写', help: 'ゴールで1つ40万円になる' },
  duel: { name: '対決', mark: '対', help: '相手を選び、ルーレットの目で勝負' },
  child: { name: '家族', mark: '祝', help: '家族が増える。暮らし方で内容が変わる' },
  lot: { name: 'くじ', mark: '運', help: '50万円でくじを引くか選ぶ' },
  gift: { name: 'みんなと', mark: '皆', help: '全員から集める(マイナスで全員に配る)', amount: [-999, 999], def: 10 },
  go: { name: '進む・戻る', mark: '急', help: '指定した数だけ進む(マイナスで戻る)', amount: [-6, 6], def: 2 },
  first: { name: '一番乗り', mark: '一', help: '最初に着いた人がもらい、持ち主になる。あとから来た人は持ち主に半額を払う', amount: [10, 999], def: 100 },
  luck: { name: '運だめし', mark: '運', help: 'ルーレットをまわし、奇数ならもらえて、偶数なら払う', amount: [10, 999], def: 80 },
  warp: { name: 'トンネル', mark: '抜', help: '次のトンネルへ抜ける。最後のトンネルは1つ前へ逆もどり。2つ以上置いて使う' },
  skip: { name: '1回休み', mark: '休', help: '次の番を休む' },
  tax: { name: '税金', mark: '税', help: '所持金の1割を払う' },
  job: { name: '就職', mark: '職', help: '必ず止まる。2つの仕事から選ぶ', stop: true },
  home: { name: '暮らし', mark: '暮', help: '必ず止まる。だれと暮らすか選ぶ', stop: true },
  house: { name: '住まい', mark: '家', help: '必ず止まる。家を選んで買う', stop: true },
};
export const POOLS = { any: 'すべての仕事', general: '一般の仕事', pro: '専門の仕事' };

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
  if (raw.type === 'job') s.pool = Object.hasOwn(POOLS, raw.pool) ? raw.pool : 'any';
  return s;
}

// 外から来たマップを安全な形に作り直す。直せないものは例外を投げる。
export function cleanMap(raw) {
  if (!raw || !Array.isArray(raw.sections)) throw new Error('マップのデータではありません');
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
        return { name: str(r.name, LIMITS.name, name), desc: str(r.desc, LIMITS.text), fee: int(r.fee, 0, 9999, 0), spaces };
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
  return { id: str(raw.id, 40, 'map'), title: str(raw.title, LIMITS.mapTitle, '名前のないマップ'), startCash: int(raw.startCash, 0, 9999, 200), sections };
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
    s.stop = !!TYPES[data.type]?.stop || data.type === 'route' || data.type === 'goal';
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
      for (const sp of sec.spaces) (TYPES[sp.type].stop ? wide : step)(sp, sec.scene);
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
          const desc = [r.fee ? `費用${r.fee}万円` : '', `${r.spaces.length}マス`, r.desc].filter(Boolean).join('。');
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
  return { spaces, zones, height: y, goal: spaces.length - 1 };
}
