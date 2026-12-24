// 盤面の描画。地面・道・マスは1枚のSVG、コマはその上に重ねたHTML要素。
import { buildBoard, TYPES } from '../shared/map.js';
import { TILE_H, tileW } from '../shared/track.js';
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

// 風景ごとの模型。[絵の中での位置x, y, 占める半径, 絵]。空いている場所を探して置く
const boat = () => yacht(0, 0);
const MODELS = {
  dawn: [
    [204, 96, 40, () => `${box(160, 100, 70, 24, '#efe3c4', 14)}${box(184, 100, 22, 42, '#f6ecd6', 14)}<path d="M184 58l14-14 14 6-6 8z" fill="#a8281f"/><circle cx="195" cy="72" r="5" fill="#fff" stroke="#1d130c"/>`],
    [330, 92, 28, () => house(312, 96, '#f1e4c8', '#a8281f')], [376, 70, 16, () => ball(376, 72, '#c98a9a', 10)], [282, 78, 14, () => ball(282, 82, '#c98a9a', 11)], [128, 92, 14, () => ball(128, 96, '#c98a9a', 11)], [28, 104, 14, (l) => ball(28, 108, l.leaf, 9)],
  ],
  noon: [
    [246, 90, 46, () => `${box(204, 104, 22, 44, '#c9b58d')}${box(231, 104, 24, 56, '#7c95a8')}${box(261, 104, 20, 34, '#b86b4a')}`], [330, 92, 34, () => `${box(306, 100, 22, 56, '#8f9f86')}${box(334, 100, 22, 38, '#d1ab62')}`],
    [48, 92, 26, () => `${box(30, 100, 26, 44, '#9a7f95')}`], [104, 96, 22, () => house(90, 100, '#f1e4c8', '#3f6f8f')], [264, 92, 12, (l) => ball(262, 104, l.leaf, 9)],
  ],
  dusk: [[60, 92, 22, () => light(60, 100)], [0, 0, 22, boat], [0, 0, 18, boat], [0, 0, 18, boat], [380, 122, 12, (l) => ball(376, 122, l.leaf, 9)], [24, 122, 12, (l) => ball(24, 124, l.leaf, 9)]],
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

function tileSvg(s) {
  const w = tileW(s); const x = s.x - w / 2; const y = s.y - TILE_H / 2;
  const mark = tileMark(s); const t = lines(s.title);
  const units = [...mark].reduce((n, c) => n + (c.charCodeAt(0) > 255 && c !== '−' ? 1 : 0.6), 0);
  const size = Math.min(23, (w - 10) / units);
  const edge = s.stop ? `<rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="${TILE_H - 8}" rx="2" fill="none" stroke="#fbf0d4" stroke-width="1.4"/>` : '';
  return `<g class="tile" data-space="${s.id}" tabindex="0" role="button" aria-label="${esc(`${mark} ${s.title}`)}">
    <rect x="${x}" y="${y}" width="${w}" height="${TILE_H}" rx="4" fill="${tileColor(s)}"/>${edge}
    <text x="${s.x}" y="${y + 32}" text-anchor="middle" font-size="${size.toFixed(1)}" font-weight="900" fill="#fffaf0">${esc(mark)}</text>
    <path d="M${s.x - 34} ${y + 41.5}h68" stroke="#fffaf0" stroke-opacity=".5" stroke-width=".9"/>
    ${t.map((l, i) => `<text x="${s.x}" y="${y + (t.length === 1 ? 64 : 57 + i * 16)}" text-anchor="middle" font-size="14" font-weight="700" fill="#fffaf0">${esc(l)}</text>`).join('')}</g>`;
}

const CELL = 40; // 風景の塗り分けを決めるマス目の大きさ
const PAD = 3; // 盤の外へ余分に広げるマス目の数

// マス目の集まりのふちをたどり、角を丸めた線にする
function outline(on, nx, ny) {
  const next = new Map(); const at = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && on[j * nx + i];
  const link = (x0, y0, x1, y1) => { const k = `${x0},${y0}`; if (!next.has(k)) next.set(k, []); next.get(k).push([x1, y1]); };
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
    if (!at(i, j)) continue;
    if (!at(i, j - 1)) link(i, j, i + 1, j);
    if (!at(i + 1, j)) link(i + 1, j, i + 1, j + 1);
    if (!at(i, j + 1)) link(i + 1, j + 1, i, j + 1);
    if (!at(i - 1, j)) link(i, j + 1, i, j);
  }
  let d = '';
  for (const [k, list] of next) while (list.length) {
    let loop = [k.split(',').map(Number)]; let p = list.pop();
    while (`${p}` !== k) { loop.push(p); p = next.get(`${p}`).pop(); }
    loop = loop.map((q, i) => { const r = loop[(i + 1) % loop.length]; return [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; }); // 辺の中点をつなぐと階段が斜めになる
    for (let n = 0; n < 2; n += 1) loop = loop.flatMap((q, i) => { const r = loop[(i + 1) % loop.length]; return [[q[0] * 0.75 + r[0] * 0.25, q[1] * 0.75 + r[1] * 0.25], [q[0] * 0.25 + r[0] * 0.75, q[1] * 0.25 + r[1] * 0.75]]; });
    d += `M${loop.map((q) => q.map((v) => Math.round((v - PAD) * CELL)).join(' ')).join('L')}Z`;
  }
  return d;
}

export function boardSvg(board) {
  const { spaces, zones, roads, width, height } = board;
  const dots = roads.flatMap((r) => r.pts.filter((_, i) => i % 3 === 0 || i === r.pts.length - 1).map(([x, y]) => [x, y, spaces[r.to].zone]));
  const nx = Math.ceil(width / CELL) + PAD * 2; const ny = Math.ceil(height / CELL) + PAD * 2;
  const zone = []; const far = [];
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
    const x = (i - PAD + 0.5) * CELL; const y = (j - PAD + 0.5) * CELL; let best = Infinity; let z = 0;
    for (const p of dots) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < best) { best = d; [, , z] = p; } }
    zone.push(z); far.push(Math.sqrt(best));
  }
  const cellOf = (x, y) => (Math.floor(y / CELL) + PAD) * nx + Math.floor(x / CELL) + PAD;
  // 海辺の風景では、道から離れたところを海にする
  const sea = zone.map((z, i) => zones[z].scene === 'dusk' && far[i] > 122);
  const seen = new Set();
  sea.forEach((on, i) => { // 小さな水たまりは消す
    if (!on || seen.has(i)) return;
    const pool = [i]; seen.add(i);
    for (const c of pool) for (const n of [c - 1, c + 1, c - nx, c + nx]) if (sea[n] && !seen.has(n) && Math.abs((n % nx) - (c % nx)) < 2) { seen.add(n); pool.push(n); }
    if (pool.length < 8) for (const c of pool) sea[c] = false;
  });

  // 四角い範囲に何もないか。taken にはすでに置いた模型や札が入る
  const taken = spaces.map((s) => [s.x - tileW(s) / 2 - 8, s.y - TILE_H / 2 - 8, s.x + tileW(s) / 2 + 12, s.y + TILE_H / 2 + 12]);
  const free = (x0, y0, x1, y1) => x0 > 14 && y0 > 14 && x1 < width - 14 && y1 < height - 14
    && !taken.some((t) => t[0] < x1 && t[2] > x0 && t[1] < y1 && t[3] > y0)
    && !dots.some(([x, y]) => x + 34 > x0 && x - 34 < x1 && y + 34 > y0 && y - 34 < y1);
  // (cx, cy) の近くから順に、w×h が入る場所を探す
  const near = (cx, cy, w, h, max) => {
    for (let r = 0; r <= max; r += 16) for (let a = 0; a < 24; a += 1) {
      const x = cx + r * Math.cos((a * Math.PI) / 12) - w / 2; const y = cy + r * Math.sin((a * Math.PI) / 12) - h / 2;
      if (free(x, y, x + w, y + h)) { taken.push([x, y, x + w, y + h]); return [Math.round(x), Math.round(y)]; }
    }
    return null;
  };

  let signs = '';
  for (const z of zones) {
    if (!z.name) continue;
    const w = [...z.name].length * 34 + 40; const s = spaces[z.first]; const at = near(s.x, s.y, w, 58, 460);
    if (at) signs += `<g transform="translate(${at})"><rect x="3" y="5" width="${w}" height="52" fill="#1d130c" opacity=".28"/><rect width="${w}" height="52" fill="#fbf3df"/><rect x="4.5" y="4.5" width="${w - 9}" height="43" fill="none" stroke="#a8281f" stroke-width="1.6"/><text x="${w / 2}" y="37" text-anchor="middle" font-size="31" font-weight="900" fill="#2a1c12" letter-spacing="1.5">${esc(z.name)}</text></g>`;
  }
  // 分かれ道の名前は、その道の最初のマスのそばに立てる
  for (const s of spaces) for (const r of s.routes ?? []) {
    const w = [...r.name].length * 18 + 24; const f = spaces[r.to]; const at = near(f.x, f.y, w, 34, 260);
    if (at) signs += `<g transform="translate(${at})"><rect x="2" y="3" width="${w}" height="32" rx="3" fill="#1d130c" opacity=".28"/><rect width="${w}" height="32" rx="3" fill="#a8281f"/><text x="${w / 2}" y="22" text-anchor="middle" font-size="17" font-weight="900" fill="#fffaf0">${esc(r.name)}</text></g>`;
  }

  let seed = spaces.length * 7919 + width;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const art = [];
  zones.forEach((z, zi) => {
    const L = LAND[z.scene];
    const cells = zone.flatMap((v, i) => (v === zi && far[i] > 70 ? [i] : []));
    const spot = () => { const c = cells[Math.floor(rnd() * cells.length)]; return [((c % nx) - PAD + rnd()) * CELL, (Math.floor(c / nx) - PAD + rnd()) * CELL, sea[c]]; };
    if (!cells.length) return;
    const rounds = Math.min(3, Math.ceil(cells.length / 220));
    for (let n = 0; n < rounds; n += 1) for (const [mx, my, mr, draw] of MODELS[z.scene]) {
      const wet = draw === boat; const k = 1.55; const r = mr * k;
      for (let t = 0; t < 40; t += 1) {
        const [x, y, water] = spot();
        if (!!water !== wet || !free(x - r, y - r * 1.2 - 48, x + r * 1.15, y + 16)) continue;
        if (!wet && [[x - r, y], [x + r, y]].some(([a, b]) => sea[cellOf(a, b)])) continue;
        if (wet && [[x - 60, y], [x + 60, y], [x, y + 40], [x, y - 40]].some(([a, b]) => !sea[cellOf(a, b)])) continue;
        taken.push([x - r, y - r * 1.2 - 48, x + r * 1.15, y + 16]);
        art.push([y, `<g transform="translate(${Math.round(x - mx * k)} ${Math.round(y - (my + 8) * k)}) scale(${k})">${draw(L)}</g>`]);
        break;
      }
    }
    for (let n = 0; n < cells.length * 0.55; n += 1) {
      const [x, y, water] = spot(); const r = 9 + rnd() * 5;
      if (water || sea[cellOf(x, y + 30)] || !free(x - r - 6, y - r * 2 - 12, x + r + 12, y + 8)) continue;
      taken.push([x - r - 6, y - r * 2 - 12, x + r + 12, y + 8]);
      const X = Math.round(x); const Y = Math.round(y);
      art.push([y, z.scene === 'night' || (z.scene === 'noon' && rnd() < 0.3) ? pine(X, Y, L.leaf, (r / 9).toFixed(2)) : ball(X, Y, L.leaf, Math.round(r))]);
    }
  });
  art.sort((a, b) => a[0] - b[0]);

  let ground = '';
  zones.forEach((z, i) => {
    const L = LAND[z.scene];
    ground += `<pattern id="g${i}" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M5 6h3M15 17h3" stroke="${L.dot}" stroke-width="1.7"/></pattern>`;
    const d = i ? outline(zone.map((v) => v >= i), nx, ny) : `M0 0H${width}V${height}H0z`;
    ground += `<path d="${d}" fill="${L.land}"${i ? ' stroke="#fbf3df" stroke-opacity=".55" stroke-width="5"' : ''}/><path d="${d}" fill="url(#g${i})"/>`;
  });
  const shore = outline(sea, nx, ny);
  if (shore) {
    ground += `<pattern id="wave" width="120" height="64" patternUnits="userSpaceOnUse"><path d="M12 18q8-6 16 0t16 0M70 48q8-6 16 0t16 0" fill="none" stroke="#a9cfd6" stroke-width="2.2" stroke-linecap="round"/></pattern>
      <path d="${shore}" fill="#f3e6c4" stroke="#f3e6c4" stroke-width="30" stroke-linejoin="round"/><path d="${shore}" fill="#4c8ea3" stroke="#83b7c0" stroke-width="5"/><path d="${shore}" fill="url(#wave)"/>`;
  }

  const d = roads.map((r) => `M${r.pts.map((p) => p.join(' ')).join('L')}`).join('');
  // マスとマスのすき間に、進む向きの矢印を刷る
  const arrows = roads.map((r) => {
    const out = r.pts.filter(([x, y]) => [spaces[r.from], spaces[r.to]].every((s) => Math.abs(x - s.x) > tileW(s) / 2 || Math.abs(y - s.y) > TILE_H / 2));
    if (out.length < 2) return '';
    const [x, y] = out[Math.floor(out.length / 2)]; const p = out[Math.max(0, Math.floor(out.length / 2) - 2)]; const q = out[Math.min(out.length - 1, Math.floor(out.length / 2) + 2)];
    return `<path transform="translate(${x} ${y}) rotate(${Math.round((Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI)})" d="M-5-9 5 0-5 9"/>`;
  }).join('');
  const frame = spaces.map((s) => { const w = tileW(s) + 8; return `M${s.x - w / 2} ${s.y - TILE_H / 2 - 4}h${w}v${TILE_H + 8}h${-w}z`; }).join('');
  return `<svg viewBox="0 0 ${width} ${height}" class="land" font-family="Jost,'Zen Kaku Gothic New','Hiragino Sans',sans-serif">${ground}<rect x="7" y="7" width="${width - 14}" height="${height - 14}" fill="none" stroke="#fbf3df" stroke-width="3"/>
    <g fill="#1d130c" stroke="#1d130c" opacity=".28" transform="translate(4 7)" stroke-linejoin="round" stroke-linecap="round"><path d="${d}" fill="none" stroke-width="50"/><path d="${frame}" stroke-width="3"/></g>
    <path d="${d}" fill="none" stroke="#2a1c12" stroke-width="51" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fbf3df" stroke-width="47" stroke-linejoin="round"/>
    <g fill="none" stroke="#a8281f" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${arrows}</g>
    <path d="${frame}" fill="#fbf3df" stroke="#2a1c12" stroke-width="2" stroke-linejoin="round"/>${spaces.map(tileSvg).join('')}${art.map((x) => x[1]).join('')}${signs}</svg>`;
}

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MAX = 1.8; // いちばん大きくしたときの倍率

// 指やマウスで動かせる盤面。players を渡すとコマを置く。
// k は盤面の1に対する画面のpx。whole は全体を映しているとき、free は見る人が自分で動かしているとき
export class BoardView {
  constructor(el, map, onTile, { whole = false, from } = {}) {
    this.board = buildBoard(map);
    this.el = el;
    el.innerHTML = `<div class="sheet">${boardSvg(this.board)}<div class="grain"></div><div class="pieces"></div></div>`;
    this.sheet = el.firstElementChild;
    this.layer = el.querySelector('.pieces');
    this.pieces = [];
    this.pos = [];
    this.goal = null;
    const bar = document.createElement('div');
    bar.className = 'mapbtns';
    bar.innerHTML = '<button data-map="back" hidden>コマへもどる</button><button data-map="whole"></button>';
    el.parentElement?.querySelector('.mapbtns')?.remove();
    el.after(bar);
    this.bar = bar;
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      e.stopPropagation();
      if (b.dataset.map === 'back') { this.follow(); return; }
      if (this.whole) this.follow(); else this.showAll();
    });
    this.whole = whole;
    if (from) { this.whole = from.whole; this.zoom(from.k); this.seen = [from.left, from.top]; } else this.zoom(this.usual());
    this.buttons();
    this.gestures();
    const open = (e) => {
      const g = e.target.closest('.tile');
      if (this.dragged) { this.dragged = false; return; }
      if (this.whole) { // 全体を見ているときは、触ったところへ寄る
        const [x, y] = g && e.type === 'keydown' ? [this.board.spaces[g.dataset.space].x, this.board.spaces[g.dataset.space].y] : this.unit(e.clientX, e.clientY);
        this.whole = false; this.zoom(this.usual()); this.center(x, y); this.loose();
      } else if (g) onTile?.(this.board.spaces[g.dataset.space]);
    };
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') open(e); });
    // 隠れている間は位置が失われるので、見えるようになったときに戻す
    el.addEventListener('scroll', () => { if (el.clientWidth && !hidden) this.seen = [el.scrollLeft, el.scrollTop]; }, { passive: true });
    let hidden = true;
    new ResizeObserver(() => {
      if (!el.clientWidth) { hidden = true; return; }
      if (this.whole) this.zoom(); else if (hidden && this.seen) [el.scrollLeft, el.scrollTop] = this.seen;
      hidden = false;
    }).observe(el);
  }

  // いまの見え方。作り直した盤面へ引きつぐ
  get state() { return { whole: this.whole, k: this.k, left: this.seen?.[0] ?? 0, top: this.seen?.[1] ?? 0 }; }

  usual() { return this.el.clientWidth < 600 ? 0.8 : 1; }

  fit() { return Math.max(0.05, Math.min((this.el.clientWidth - 28) / this.board.width, (this.el.clientHeight - 40) / this.board.height)); }

  // 画面の位置を盤面の座標に直す
  unit(cx, cy) { const r = this.sheet.getBoundingClientRect(); return [(cx - r.left) / this.k, (cy - r.top) / this.k]; }

  zoom(k) {
    this.k = this.whole ? this.fit() : k;
    this.sheet.style.width = `${this.board.width * this.k}px`;
    this.sheet.style.setProperty('--p', Math.min(1.3, Math.max(0.5, this.k * 1.15)).toFixed(3));
    this.sheet.classList.toggle('far', this.whole);
  }

  // 盤面の (x, y) が、画面の (cx, cy) に来るように動かす
  pin(x, y, cx, cy) {
    const r = this.sheet.getBoundingClientRect();
    this.el.scrollLeft += r.left + x * this.k - cx;
    this.el.scrollTop += r.top + y * this.k - cy;
  }

  center(x, y) { const r = this.el.getBoundingClientRect(); this.pin(x, y, r.left + r.width / 2, r.top + r.height / 2); }

  showAll() { this.goal = null; this.whole = true; this.zoom(); this.buttons(); }

  // コマを追う表示にもどす
  follow() {
    this.free = false;
    if (this.whole) { this.whole = false; this.zoom(this.usual()); }
    if (this.last !== undefined) this.focus(this.last, true); else this.center(this.board.spaces[0].x, this.board.spaces[0].y);
    this.buttons();
  }

  track() { this.free = false; this.buttons(); }

  loose() { this.goal = null; this.free = true; this.buttons(); }

  buttons() {
    this.bar.lastElementChild.textContent = this.whole ? '近くで見る' : 'マップ';
    this.bar.firstElementChild.hidden = this.whole || !this.free || !this.pieces.length;
  }

  gestures() {
    const { el } = this;
    el.addEventListener('wheel', (e) => {
      if (!e.ctrlKey) { if (!this.whole) this.loose(); return; }
      e.preventDefault();
      this.zoomAt(this.k * Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
    }, { passive: false });
    // マウスではつかんで動かす。指では画面のスクロールをそのまま使う
    el.addEventListener('pointerdown', (e) => {
      this.dragged = false;
      if (e.pointerType !== 'mouse' || e.button) return;
      const x = e.clientX; const y = e.clientY; const left = el.scrollLeft; const top = el.scrollTop;
      const move = (m) => {
        if (!this.dragged && Math.hypot(m.clientX - x, m.clientY - y) < 5) return;
        if (!this.dragged) { this.dragged = true; el.classList.add('grab'); if (!this.whole) this.loose(); }
        el.scrollLeft = left - (m.clientX - x); el.scrollTop = top - (m.clientY - y);
      };
      const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); el.classList.remove('grab'); setTimeout(() => { this.dragged = false; }); };
      addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
    // 2本指で拡大と縮小。動かしている間は見た目だけを伸ばし、離したときに描き直す
    let pinch = null;
    const mid = (t) => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1];
    el.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 2) return;
      this.goal = null;
      const [cx, cy, d] = mid(e.touches);
      pinch = { cx, cy, d, at: this.unit(cx, cy), r: 1, x: cx, y: cy };
      this.sheet.style.transformOrigin = `${pinch.at[0] * this.k}px ${pinch.at[1] * this.k}px`;
    }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (!pinch) { if (!this.whole && !this.free) this.loose(); return; }
      if (e.cancelable) e.preventDefault();
      if (e.touches.length !== 2) return;
      const [cx, cy, d] = mid(e.touches);
      Object.assign(pinch, { r: Math.min(MAX, Math.max(this.fit() * 0.9, (this.k * d) / pinch.d)) / this.k, x: cx, y: cy });
      this.sheet.style.transform = `translate(${cx - pinch.cx}px,${cy - pinch.cy}px) scale(${pinch.r})`;
    }, { passive: false });
    const end = (e) => {
      if (!pinch || e.touches.length > 1) return;
      const q = pinch; pinch = null;
      this.sheet.style.transform = '';
      this.zoomAt(this.k * q.r, q.x, q.y, q.at);
    };
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }

  zoomAt(k, cx, cy, at = this.unit(cx, cy)) {
    const fit = this.fit();
    if (k <= fit * 1.04) { this.showAll(); return; }
    this.whole = false;
    this.zoom(Math.min(MAX, k));
    this.pin(...at, cx, cy);
    this.loose();
  }

  setPlayers(players) {
    this.layer.innerHTML = players.map((p) => `<div class="piece${p.me ? ' me' : ''}" style="--c:${COLORS[p.color]}"><u></u><i>${iconHtml(p.icon, p.name)}</i><em>${esc(p.name)}</em></div>`).join('');
    this.pieces = [...this.layer.children];
  }

  place(i, id) {
    this.pos[i] = id;
    this.arrange();
  }

  placeAll(ids) { this.pos = [...ids]; this.arrange(); }

  // 同じマスに複数いるときは少しずつずらして並べる
  arrange() {
    this.pieces.forEach((el, i) => {
      const s = this.board.spaces[this.pos[i]];
      const mates = this.pos.flatMap((p, k) => (p === this.pos[i] ? [k] : []));
      const n = mates.length; const k = mates.indexOf(i);
      const cols = Math.min(4, n); const row = Math.floor(k / 4);
      const inRow = row === Math.floor((n - 1) / 4) ? ((n - 1) % 4) + 1 : 4;
      const gap = cols > 2 ? 26 : 38;
      const dx = ((k % 4) - (inRow - 1) / 2) * gap;
      el.style.left = `${(s.x / this.board.width) * 100}%`;
      el.style.top = `${(s.y / this.board.height) * 100}%`;
      el.style.translate = `calc(${dx}px*var(--p)) calc(${16 + row * 22 - (n > 4 ? 10 : 0)}px*var(--p))`;
      el.style.zIndex = Math.round(s.y) + row * 10 + (i === this.active ? 40 : 0);
      el.classList.toggle('small', n > 2);
    });
  }

  setActive(i) { this.active = i; this.pieces.forEach((el, k) => el.classList.toggle('active', k === i)); this.arrange(); }

  // マス id が真ん中に来るように動かす。全体を見ているときや、自分で動かしているときは動かさない
  focus(id, now = false) {
    this.last = id;
    if (this.whole || this.free) return;
    const s = this.board.spaces[id]; const { el } = this;
    const lim = (v, max) => Math.max(0, Math.min(max, v));
    this.goal = [
      lim(s.x * this.k + this.sheet.offsetLeft - el.clientWidth / 2, el.scrollWidth - el.clientWidth),
      lim(s.y * this.k + this.sheet.offsetTop - el.clientHeight * 0.5, el.scrollHeight - el.clientHeight),
    ];
    if (now || calm || document.hidden) { [el.scrollLeft, el.scrollTop] = this.goal; this.goal = null; return; }
    if (this.gliding) return;
    this.gliding = true;
    const at = [el.scrollLeft, el.scrollTop];
    const step = () => {
      if (!this.goal || !el.isConnected) { this.gliding = false; return; }
      at[0] += (this.goal[0] - at[0]) * 0.14; at[1] += (this.goal[1] - at[1]) * 0.14;
      [el.scrollLeft, el.scrollTop] = at;
      if (Math.abs(this.goal[0] - at[0]) + Math.abs(this.goal[1] - at[1]) < 1.5) { this.goal = null; this.gliding = false; return; }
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
