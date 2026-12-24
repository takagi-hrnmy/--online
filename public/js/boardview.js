// 盤面の描画。地面・道・マスは1枚のSVG、コマはその上に重ねたHTML要素。
import { buildBoard, MAP_W, TYPES } from '../shared/map.js';
import { usd } from '../shared/catalog.js';
import { COLORS, esc, iconHtml } from './icons.js';

export const TILE = {
  start: ['#2c6e49'], goal: ['#a8281f'], route: ['#a8281f'], house: ['#a8281f'], marry: ['#a8281f'], settle: ['#a8281f'],
  job: ['#22497c'], rankup: ['#8a6210'], treasure: ['#64407f'], insure: ['#1d7f7d'], fire: ['#7e2f1c'], stock: ['#3f5d2c'], market: ['#4d6b1f'],
  pay: ['#2f7f4f'], item: ['#2f6f74'], duel: ['#c2571f'], child: ['#c0607a'], lot: ['#a87412'],
  gift: ['#1d7f7d'], go: ['#2f7fa3'], first: ['#8f6a10'], luck: ['#b5531f'], warp: ['#33324c'], skip: ['#5a5762'], tax: ['#6f5136'],
};
export const tileColor = (s) => (s.type === 'money' ? (s.amount < 0 ? '#b8372b' : '#2a65a3') : TILE[s.type][0]);
export const signed = (n) => (n > 0 ? `+${usd(n)}` : usd(n));
const brief = (n) => (n >= 1000 ? `${n / 1000}K` : n); // マスの幅に入らない額の略記
export function tileMark(s) {
  if (s.type === 'money') return signed(s.amount);
  if (s.type === 'gift') return `全員${s.amount < 0 ? 'へ' : 'から'}$${brief(Math.abs(s.amount))}`;
  if (s.type === 'go') return s.amount > 0 ? `${s.amount}すすむ` : `${-s.amount}もどる`;
  if (s.type === 'first') return `先着$${brief(s.amount)}`;
  if (s.type === 'luck') return `運±$${brief(s.amount)}`;
  return { start: 'スタート', goal: 'ゴール', pay: '給料日', route: 'わかれ道', house: '家を買う', fire: '家を失う', skip: '1回休み' }[s.type] ?? TYPES[s.type].name;
}

// ---- 盤面に置く立体の模型。光は左上から、影は右下へ落ちる ----
const LAND = {
  dawn: { land: '#a9bd78', dot: '#8ea65f', leaf: '#6f8f45' },
  noon: { land: '#8fb07c', dot: '#759a66', leaf: '#3f7048' },
  dusk: { land: '#dcc592', dot: '#c7ab72', leaf: '#5d8a4c' },
  night: { land: '#7fa08c', dot: '#678a77', leaf: '#2f5f4b' },
};
const shade = (c, k) => { // k<0で暗く、k>0で明るく
  const n = parseInt(c.slice(1), 16);
  const f = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16)} ${f((n >> 8) & 255)} ${f(n & 255)})`;
};
// 正面(w×h)と、右奥へ伸びる側面と天面
function box(x, y, w, h, c, d = 12, lit = true) {
  const e = d * 0.55;
  let win = '';
  if (lit) for (let r = 7; r < h - 9; r += 11) for (let k = 5; k < w - 6; k += 9) win += `M${x + k} ${y - h + r}h5v6h-5z`;
  return `<path d="M${x} ${y}h${w}l${d} ${-e}l${h * 0.42} ${h * 0.12}l${-d} ${e + 3}h${-w}z" fill="#1d130c" opacity=".2"/>
    <path d="M${x} ${y}v${-h}h${w}v${h}z" fill="${c}"/><path d="M${x + w} ${y}v${-h}l${d} ${-e}v${h}z" fill="${shade(c, -0.32)}"/><path d="M${x} ${y - h}l${d} ${-e}h${w}l${-d} ${e}z" fill="${shade(c, 0.35)}"/>${win ? `<path d="${win}" fill="${shade(c, -0.45)}"/>` : ''}`;
}
function house(x, y, wall, roof, w = 26) {
  const h = 15; const d = 16; const e = 8;
  return `<path d="M${x} ${y}h${w}l${d} ${-e}l14 5-${d} ${e + 2}z" fill="#1d130c" opacity=".2"/><path d="M${x} ${y}v${-h}l${w / 2} -13 ${w / 2} 13v${h}z" fill="${wall}"/><path d="M${x + w} ${y}v${-h}l${d} ${-e}v${h}z" fill="${shade(wall, -0.25)}"/>
    <path d="M${x + w / 2} ${y - h - 13}l${d} ${-e} ${w / 2 + 3} 15-${d} ${e}z" fill="${roof}"/><path d="M${x + w / 2} ${y - h - 13}L${x - 3} ${y - h + 2}l${d} ${-e}L${x + w / 2 + d} ${y - h - 13 - e}z" fill="${shade(roof, 0.25)}"/><path d="M${x + w / 2 - 3.5} ${y}v-9h7v9z" fill="${shade(wall, -0.5)}"/>`;
}
const ball = (x, y, c, r = 9) => `<ellipse cx="${x + r * 0.7}" cy="${y + 2}" rx="${r * 1.2}" ry="${r * 0.42}" fill="#1d130c" opacity=".22"/><path d="M${x - 1.6} ${y + 1}v-7h3.2v7z" fill="#5b3b24"/><circle cx="${x}" cy="${y - r - 3}" r="${r}" fill="${c}"/><circle cx="${x - r * 0.28}" cy="${y - r - 3 - r * 0.3}" r="${r * 0.58}" fill="${shade(c, 0.24)}"/>`;
const pine = (x, y, c, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 2l22 3-8-7z" fill="#1d130c" opacity=".22"/><path d="M-1.6 2v-6h3.2v6z" fill="#5b3b24"/><path d="M0-32 10-3h-20z" fill="${c}"/><path d="M0-32v29h-10z" fill="${shade(c, 0.2)}"/></g>`;
const peak = (x, y, w, h, c) => `<path d="M${x + w / 2} ${y}l${w * 0.42} 6h-${w * 0.7}z" fill="#1d130c" opacity=".18"/><path d="M${x - w / 2} ${y}L${x} ${y - h}l${w / 2} ${h}z" fill="${shade(c, -0.22)}"/><path d="M${x - w / 2} ${y}L${x} ${y - h}l${-w * 0.02} ${h * 0.5} ${w * 0.08} ${h * 0.5}z" fill="${shade(c, 0.12)}"/><path d="M${x} ${y - h}l${w * 0.15} ${h * 0.3}-${w * 0.09}-${h * 0.05}-${w * 0.05} ${h * 0.1}-${w * 0.09}-${h * 0.09}-${w * 0.07} ${h * 0.05}z" fill="#fbf6ea"/>`;
const light = (x, y) => `<path d="M${x + 8} ${y}l30 7-32-1z" fill="#1d130c" opacity=".22"/><path d="M${x - 9} ${y}l3-44H${x + 6}l3 44z" fill="#fbf6ea"/><path d="M${x + 1} ${y}v-44h5l3 44z" fill="#d8ccb2"/><path d="M${x - 8} ${y - 14}l.8-11h14.4l.8 11z" fill="#a8281f"/><path d="M${x - 5} ${y - 44}v-8H${x + 5}v8z" fill="#e9b41c"/><path d="M${x - 8} ${y - 52}L${x} ${y - 60}l8 8z" fill="#a8281f"/>`;
const yacht = (x, y) => `<path d="M${x - 15} ${y}h32l-6 8H${x - 9}z" fill="#fbf6ea"/><path d="M${x} ${y - 2}v-27l17 25z" fill="#fbf6ea"/><path d="M${x - 2} ${y - 2}v-22l-12 21z" fill="#a8281f"/>`;

// 模型の置き場所の候補。道やマスと重なるものは置かない。[x, y, 占める半径, 絵]
const MODELS = {
  dawn: [
    [204, 96, 40, () => `${box(160, 100, 70, 24, '#efe3c4', 14)}${box(184, 100, 22, 42, '#f6ecd6', 14)}<path d="M184 58l14-14 14 6-6 8z" fill="#a8281f"/><circle cx="195" cy="72" r="5" fill="#fff" stroke="#1d130c"/>`],
    [330, 92, 28, () => house(312, 96, '#f1e4c8', '#a8281f')], [376, 70, 16, (l) => ball(376, 72, '#c98a9a', 10)], [282, 78, 14, () => ball(282, 82, '#c98a9a', 11)], [128, 92, 14, () => ball(128, 96, '#c98a9a', 11)], [28, 104, 14, (l) => ball(28, 108, l.leaf, 9)],
  ],
  noon: [
    [246, 90, 46, () => `${box(204, 104, 22, 44, '#c9b58d')}${box(231, 104, 24, 56, '#7c95a8')}${box(261, 104, 20, 34, '#b86b4a')}`], [330, 92, 34, () => `${box(306, 100, 22, 56, '#8f9f86')}${box(334, 100, 22, 38, '#d1ab62')}`],
    [48, 92, 26, () => `${box(30, 100, 26, 44, '#9a7f95')}`], [104, 96, 22, () => house(90, 100, '#f1e4c8', '#3f6f8f')], [264, 92, 12, (l) => ball(262, 104, l.leaf, 9)],
  ],
  dusk: [[60, 92, 22, () => light(60, 100)], [330, 76, 22, () => yacht(330, 72)], [262, 58, 18, () => yacht(262, 54)], [130, 64, 18, () => yacht(130, 62)], [380, 122, 12, (l) => ball(376, 122, l.leaf, 9)], [24, 122, 12, (l) => ball(24, 124, l.leaf, 9)]],
  night: [
    [200, 84, 44, () => `${peak(226, 92, 84, 66, '#7c8a86')}${peak(182, 96, 74, 50, '#8d9a94')}`], [330, 88, 32, () => `${peak(330, 96, 86, 62, '#7c8a86')}`], [54, 92, 26, () => house(36, 98, '#c79b62', '#5b3b24', 30)],
    [100, 92, 14, (l) => pine(100, 96, l.leaf, 1)], [274, 92, 10, (l) => pine(274, 102, l.leaf, 0.9)], [384, 104, 12, (l) => pine(382, 108, l.leaf, 0.9)],
  ],
};

// 全角12文字までの題名を1〜2行に分ける
function lines(t) {
  const c = [...t];
  if (c.length <= 7) return [t];
  const cut = Math.ceil(c.length / 2);
  return [c.slice(0, cut).join(''), c.slice(cut).join('')];
}

const TW = 95; const TH = 72; // マスの大きさ。横に並ぶとすき間なくつながる
const wideTile = (s) => (s.stop && s.x === MAP_W / 2 ? 138 : TW);

function tileSvg(s) {
  const w = wideTile(s); const x = s.x - w / 2; const y = s.y - TH / 2;
  const mark = tileMark(s); const t = lines(s.title);
  const units = [...mark].reduce((n, c) => n + (c.charCodeAt(0) > 255 && c !== '−' ? 1 : 0.6), 0);
  const size = Math.min(20, (w - 9) / units);
  const edge = s.stop ? `<rect x="${x + 3.5}" y="${y + 3.5}" width="${w - 7}" height="${TH - 7}" rx="2" fill="none" stroke="#fbf0d4" stroke-width="1.2"/>` : '';
  return `<g class="tile" data-space="${s.id}" tabindex="0" role="button" aria-label="${esc(`${mark} ${s.title}`)}">
    <rect x="${x}" y="${y}" width="${w}" height="${TH}" rx="3" fill="${tileColor(s)}"/>${edge}
    <text x="${s.x}" y="${y + 27}" text-anchor="middle" font-size="${size.toFixed(1)}" font-weight="900" fill="#fffaf0">${esc(mark)}</text>
    <path d="M${s.x - 30} ${y + 35.5}h60" stroke="#fffaf0" stroke-opacity=".5" stroke-width=".8"/>
    ${t.map((l, i) => `<text x="${s.x}" y="${y + (t.length === 1 ? 54 : 49 + i * 14)}" text-anchor="middle" font-size="12" font-weight="700" fill="#fffaf0"${[...l].length > 6 && w < 100 ? ' textLength="83" lengthAdjust="spacingAndGlyphs"' : ''}>${esc(l)}</text>`).join('')}</g>`;
}

const BEND = 56; // 横へ折れる位置(次のマスの中心からの距離)
const corner = (a, b) => (a.x === b.x || a.y === b.y ? [] : [[a.x, b.y - BEND], [b.x, b.y - BEND]]);
const roadPath = (a, b) => `M${a.x} ${a.y}${corner(a, b).map((p) => `L${p.join(' ')}`).join('')}L${b.x} ${b.y}`;

const TOP = 18; // 座標0より上に足す余白
export function boardSvg(board) {
  const { spaces, zones, height } = board;
  const edges = spaces.flatMap((s) => s.next.map((n) => [s, spaces[n]]));
  const segs = edges.flatMap(([a, b]) => { const p = [[a.x, a.y], ...corner(a, b), [b.x, b.y]]; return p.slice(1).map((q, i) => [p[i], q]); });
  // 四角い範囲が、道(幅の半分22)やマスにかかるか
  const hit = (x0, y0, x1, y1) => segs.some(([p, q]) => Math.max(p[0], q[0]) + 24 > x0 && Math.min(p[0], q[0]) - 24 < x1 && Math.max(p[1], q[1]) + 24 > y0 && Math.min(p[1], q[1]) - 24 < y1)
    || spaces.some((s) => { const w = wideTile(s) / 2 + 3; return s.x + w > x0 && s.x - w < x1 && s.y + 40 > y0 && s.y - 40 < y1; });

  let ground = ''; let art = ''; let folds = '';
  zones.forEach((z, i) => {
    const L = LAND[z.scene]; const top = z.y0 - (i ? 38 : TOP); const o = z.y0 - 6;
    const end = i === zones.length - 1 ? height : zones[i + 1].y0 - 38;
    ground += `<pattern id="g${i}" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M3 4h2M10 11h2" stroke="${L.dot}" stroke-width="1.1"/></pattern><rect y="${top}" width="400" height="${end - top}" fill="${L.land}"/><rect y="${top}" width="400" height="${end - top}" fill="url(#g${i})"/>`;
    if (z.scene === 'dusk') ground += `<path d="M0 ${top}h400v${o + 92 - top}q-60 22-130 6t-140 6-130-8z" fill="#f3e6c4"/><path d="M0 ${top}h400v${o + 82 - top}q-60 22-130 6t-140 6-130-8z" fill="#4c8ea3"/><path d="M26 ${o + 26}q8-5 16 0t16 0M196 ${o + 72}q8-5 16 0t16 0M340 ${o + 30}q8-5 16 0t16 0M88 ${o + 70}q8-5 16 0t16 0" fill="none" stroke="#a9cfd6" stroke-width="1.6" stroke-linecap="round"/>`;
    if (i) folds += `<path d="M0 ${top}h400" stroke="#1d130c" stroke-opacity=".4" stroke-width="1.4"/><path d="M0 ${top + 1.6}h400" stroke="#fff" stroke-opacity=".45" stroke-width="1"/>`;
    const taken = [];
    if (z.name) {
      const w = [...z.name].length * 21 + 26;
      const spot = [14, 386 - w, 200 - w / 2, 212, 188 - w].filter((x) => x >= 10 && x + w <= 390);
      const x = spot.find((v) => !hit(v, o + 6, v + w, o + 40)) ?? 200 - w / 2;
      taken.push([x, o + 2, x + w, o + 42]);
      art += `<g><rect x="${x + 2}" y="${o + 9}" width="${w}" height="32" fill="#1d130c" opacity=".25"/><rect x="${x}" y="${o + 6}" width="${w}" height="32" fill="#fbf3df"/><rect x="${x + 3}" y="${o + 9}" width="${w - 6}" height="26" fill="none" stroke="#a8281f" stroke-width="1"/><text x="${x + w / 2}" y="${o + 29}" text-anchor="middle" font-size="19" font-weight="900" fill="#2a1c12" letter-spacing="1">${esc(z.name)}</text></g>`;
    }
    for (const [x, y, r, draw] of MODELS[z.scene]) {
      const bx = [x - r, o + y - r, x + r + 6, o + y + 8];
      if (hit(...bx) || taken.some((t) => t[0] < bx[2] && t[2] > bx[0] && t[1] < bx[3] && t[3] > bx[1])) continue;
      art += `<g transform="translate(0 ${o})">${draw(L)}</g>`;
    }
    for (let y = z.y0 + 150; y < end - 14; y += 21) for (const x0 of [22, 64, 104, 148, 200, 252, 296, 338, 376]) {
      const n = (x0 * 31 + y * 17) % 11; const x = x0 + ((n * 7) % 17) - 8;
      if (n > 4 || hit(x - 13, y - 26, x + 15, y + 5)) continue;
      art += z.scene === 'night' || (z.scene === 'noon' && n % 3 === 0) ? pine(x, y, L.leaf, 0.8) : ball(x, y, L.leaf, 6 + (n % 3) * 1.4);
    }
  });
  const d = edges.map(([a, b]) => roadPath(a, b)).join('');
  // 縦につながる部分にだけ、進む向きの矢印を刷る
  const arrows = segs.filter(([p, q]) => p[0] === q[0] && q[1] - p[1] >= 50).map(([p, q]) => {
    const ends = spaces.some((s) => s.x === q[0] && s.y === q[1]); const from = p[1] + 36; const to = ends ? q[1] - 36 : q[1];
    const m = (from + to) / 2;
    return to - from < 14 ? '' : `<path d="M${p[0] - 8} ${m - 5}l8 9 8-9" fill="none" stroke="#a8281f" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`;
  }).join('');
  const frame = spaces.map((s) => { const w = wideTile(s) + 6; return `M${s.x - w / 2} ${s.y - TH / 2 - 3}h${w}v${TH + 6}h${-w}z`; }).join('');
  return `<svg viewBox="0 -${TOP} 400 ${height + TOP}" class="land" font-family="Jost,'Zen Kaku Gothic New','Hiragino Sans',sans-serif">${ground}${folds}
    <g fill="#1d130c" stroke="#1d130c" opacity=".26" transform="translate(3 5)"><path d="${d}" fill="none" stroke-width="42" stroke-linejoin="round"/><path d="${frame}" stroke="none"/></g>
    <path d="${d}" fill="none" stroke="#2a1c12" stroke-width="43" stroke-linejoin="round"/><path d="${frame}" fill="none" stroke="#2a1c12" stroke-width="3"/><path d="${frame}" fill="#fbf3df"/><path d="${d}" fill="none" stroke="#fbf3df" stroke-width="40" stroke-linejoin="round"/>${arrows}${spaces.map(tileSvg).join('')}${art}</svg>`;
}

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// スクロールできる盤面。players を渡すとコマを置く。
export class BoardView {
  constructor(el, map, onTile) {
    this.board = buildBoard(map);
    this.el = el;
    el.innerHTML = `<div class="sheet">${boardSvg(this.board)}<div class="grain"></div><div class="pieces"></div></div>`;
    this.sheet = el.firstElementChild;
    this.layer = el.querySelector('.pieces');
    this.pieces = [];
    this.pos = [];
    this.goalTop = null;
    const free = () => { this.goalTop = null; };
    for (const t of ['pointerdown', 'wheel', 'touchstart']) el.addEventListener(t, free, { passive: true });
    const open = (e) => { const g = e.target.closest('.tile'); if (g) onTile?.(this.board.spaces[g.dataset.space]); };
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(e); });
  }

  setPlayers(players, me) {
    this.layer.innerHTML = players.map((p) => `<div class="piece${p.me ? ' me' : ''}" style="--c:${COLORS[p.color]}"><u></u><i>${iconHtml(p.icon, p.name)}</i><em>${esc(p.name)}</em></div>`).join('');
    this.pieces = [...this.layer.children];
    this.me = me;
  }

  place(i, id) {
    this.pos[i] = id;
    this.arrange();
  }

  placeAll(ids) { this.pos = [...ids]; this.arrange(); }

  // 同じマスに複数いるときは少しずつずらして並べる
  arrange() {
    const h = this.board.height + TOP;
    this.pieces.forEach((el, i) => {
      const s = this.board.spaces[this.pos[i]];
      const mates = this.pos.flatMap((p, k) => (p === this.pos[i] ? [k] : []));
      const n = mates.length; const k = mates.indexOf(i);
      const cols = Math.min(4, n); const row = Math.floor(k / 4);
      const inRow = row === Math.floor((n - 1) / 4) ? ((n - 1) % 4) + 1 : 4;
      const gap = cols > 2 ? 22 : 34;
      const dx = ((k % 4) - (inRow - 1) / 2) * gap;
      el.style.left = `${((s.x + dx) / MAP_W) * 100}%`;
      el.style.top = `${((s.y + TOP + 14 + row * 20 - (n > 4 ? 10 : 0)) / h) * 100}%`;
      el.style.zIndex = Math.round(s.y) + row * 10 + (i === this.active ? 40 : 0);
      el.classList.toggle('small', n > 2);
      el.classList.toggle('left', s.x < 100); el.classList.toggle('right', s.x > 300);
    });
  }

  setActive(i) { this.active = i; this.pieces.forEach((el, k) => el.classList.toggle('active', k === i)); this.arrange(); }

  focus(id, now = false) {
    const s = this.board.spaces[id];
    const y = ((s.y + TOP) / MAP_W) * this.sheet.clientWidth + this.sheet.offsetTop - this.el.clientHeight * 0.48;
    const max = this.el.scrollHeight - this.el.clientHeight;
    this.goalTop = Math.max(0, Math.min(max, y));
    if (now || calm || document.hidden) { this.el.scrollTop = this.goalTop; this.goalTop = null; return; }
    if (this.gliding) return;
    this.gliding = true;
    let at = this.el.scrollTop;
    const step = () => {
      if (this.goalTop === null || !this.el.isConnected) { this.gliding = false; return; }
      at += (this.goalTop - at) * 0.14;
      this.el.scrollTop = at;
      if (Math.abs(this.goalTop - at) < 1) { this.goalTop = null; this.gliding = false; return; }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  async walk(i, path, ms, onStep) {
    for (const id of path) {
      this.place(i, id);
      this.focus(id);
      const el = this.pieces[i];
      el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop');
      onStep?.();
      await wait(ms);
    }
  }
}
