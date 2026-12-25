// マップの景色。道のまわりに生える木を、別のものに置きかえる。自分の画面だけに出る。
// 絵は (0, 0) が地面で、高さ36、左右16くらいに収める。n は 0〜1 の乱数で、色や形の選び分けに使う。
export const shade = (c, k) => { // k<0で暗く、k>0で明るく
  const n = parseInt(c.slice(1), 16);
  const f = (v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k);
  return `rgb(${f(n >> 16)} ${f((n >> 8) & 255)} ${f(n & 255)})`;
};
export const ball = (x, y, c, r = 9) => `<ellipse cx="${x + r * 0.7}" cy="${y + 2}" rx="${r * 1.2}" ry="${r * 0.42}" fill="#1d130c" opacity=".22"/><path d="M${x - 1.6} ${y + 1}v-7h3.2v7z" fill="#5b3b24"/><circle cx="${x}" cy="${y - r - 3}" r="${r}" fill="${c}"/><circle cx="${x - r * 0.28}" cy="${y - r - 3 - r * 0.3}" r="${r * 0.58}" fill="${shade(c, 0.24)}"/>`;
const SH = '<path d="M-3 1l27 3-12-6z" fill="#1d130c" opacity=".2"/>';
const pick = (list, n) => list[Math.min(list.length - 1, Math.floor(n * list.length))];
const dot = (x, y, r, c, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${more}/>`;
const spark = (x, y, r, c) => `<path transform="translate(${x} ${y}) scale(${r})" d="M0-1Q.15-.15 1 0 .15.15 0 1-.15.15-1 0-.15-.15 0-1z" fill="${c}"/>`;
const crystal = (x, y, w, h, c) => `<path d="M${x - w} ${y}l-1 ${-h * 0.7} ${w + 1} ${-h * 0.3} ${w + 1} ${h * 0.3}-1 ${h * 0.7}z" fill="${c}"/><path d="M${x - w} ${y}l-1 ${-h * 0.7} ${w + 1} ${-h * 0.3}v${h}z" fill="${shade(c, 0.45)}"/>`;
const planet = (c, r, ring) => `${dot(0, -18, r, c)}<path d="M${-r} -18a${r} ${r} 0 0 0 ${r * 1.6} ${r * 0.78}A${r * 1.15} ${r * 1.15} 0 0 1 ${-r} -18z" fill="${shade(c, -0.35)}"/>${dot(-r * 0.3, -18 - r * 0.35, r * 0.28, shade(c, 0.4))}${ring ? `<ellipse cx="0" cy="-18" rx="${r * 1.75}" ry="${r * 0.42}" transform="rotate(-18 0 -18)" fill="none" stroke="${ring}" stroke-width="2.4" stroke-dasharray="${r * 5} 100" stroke-dashoffset="${-r * 0.2}"/>` : ''}`;
const tower = (x, w, h, c, lamp) => { let win = ''; for (let a = 6; a < h - 4; a += 7) for (let b = 3; b < w - 4; b += 6) win += `M${x + b} ${-h + a}h3.500v3.500h-3.500z`; return `<path d="M${x} 0v${-h}h${w}V0z" fill="${c}"/><path d="M${x + w} 0v${-h}l5-3V-3z" fill="${shade(c, -0.4)}"/><path d="${win}" fill="${lamp}"/><path d="M${x} ${-h}h${w}" stroke="${lamp}" stroke-width="2"/>`; };

// 大きな模型。[絵の中での位置x, y, 占める半径, 絵]
const BIG = {
  cosmos: [
    [0, 0, 26, () => `<path d="M0-62q15 14 13 38l-3 14h-20l-3-14Q-15-48 0-62z" fill="#f4f1ea"/><path d="M0-62q15 14 13 38l-3 14H0z" fill="#c9cbd6"/><path d="M0-62q8 7 11 17h-22q3-10 11-17z" fill="#c8281e"/>${dot(0, -32, 5.5, '#7ec8e8', 'stroke="#3a3f5c" stroke-width="2"')}<path d="M-12-24l-10 14v8l12-8zM12-24l10 14v8l-12-8z" fill="#c8281e"/><path d="M-7-9H7L0 10z" fill="#f0a01c"/>`],
    [0, 0, 28, () => `<path d="M-14-14L-24 6h48L14-14z" fill="#bff3d6" opacity=".35"/><path d="M-13-24a13 13 0 0 1 26 0z" fill="#9fe3ef"/><ellipse cx="0" cy="-20" rx="28" ry="9" fill="#8a93a8"/><ellipse cx="0" cy="-23" rx="28" ry="8" fill="#c5ccdb"/>${[-18, -6, 6, 18].map((x) => dot(x, -20, 2.2, '#ffd968')).join('')}`],
    [0, 0, 30, () => `<g transform="translate(0 -8) scale(1.4)">${planet('#d08a4a', 15, '#f1dcae')}</g>`],
  ],
  seabed: [
    [0, 0, 34, () => `<path d="M-34-14q4-22 34-22 24 0 30 18 8-1 10-12 8 4 6 12 5 0 8 5-10 8-22 6-10 12-34 12-28 0-32-19z" fill="#2c5f96"/><path d="M-34-14q12 8 34 7 20 0 32-7-10 19-34 19-28 0-32-19z" fill="#dfe9ee"/>${dot(-20, -19, 2.2, '#0d1c30')}<path d="M-6-42q-1-10-8-11M-4-42q1-10 8-11" fill="none" stroke="#cdeef5" stroke-width="3" stroke-linecap="round"/>`],
    [0, 0, 26, () => `<path d="M-12-6l-12 9 14 0zM10-6l10 9-14 0z" fill="#5f9a55"/><path d="M-20-8a20 17 0 0 1 40 0z" fill="#3f7a4a"/><path d="M-9-22L-3-10h9l4-12M-3-10l-4 2M6-10l5 2" fill="none" stroke="#a9cf7a" stroke-width="2"/><path d="M18-9q12-8 15 0-3 8-15 6z" fill="#7fb468"/>${dot(27, -9, 1.5, '#0d1c30')}`],
  ],
  neon: [
    [0, 0, 34, () => `<path d="M-14 6L0-30 14 6" fill="none" stroke="#e8ecff" stroke-width="3"/>${dot(0, -30, 27, 'none', 'stroke="#ff4fa3" stroke-width="3.500"')}${dot(0, -30, 21, 'none', 'stroke="#46e0e8" stroke-width="1.5"')}${Array.from({ length: 8 }, (_, i) => `<g transform="rotate(${i * 45} 0 -30)"><path d="M0-30v-27" stroke="#8d95d8" stroke-width="1.3"/>${dot(0, -57, 4.5, ['#ffd23f', '#46e0e8', '#ff4fa3', '#9dff6a'][i % 4])}</g>`).join('')}`],
    [0, 0, 26, () => `<path d="M-13 6L-3-46h6L13 6H7L0-22-7 6z" fill="#ff7a3f"/><path d="M-9-8H9M-6-24H6" stroke="#ffe27a" stroke-width="3"/><path d="M0-46v-14" stroke="#e8ecff" stroke-width="2"/>${dot(0, -60, 3, '#ff4fa3')}`],
    [0, 0, 30, () => tower(-24, 17, 46, '#2c2b63', '#ffd23f') + tower(-3, 20, 60, '#3b2360', '#46e0e8')],
  ],
  dino: [
    [0, 0, 36, () => `${SH}<path d="M-34-6q10-2 16-14Q-10-32 4-28q8-8 9-24 1-10 11-10 10 1 9 8l-10 3q0 20-7 31-2 6-4 8V4H4v-9h-10v9h-9V-8q-10 6-19 2z" fill="#6f9a45"/><path d="M-12-6q12 4 22-4l-6 5h-14z" fill="#c9d98a"/>${dot(25, -57, 1.6, '#1d130c')}<path d="M-8-24l3-5 4 3 4-4 3 3" fill="none" stroke="#466b2a" stroke-width="2"/>`],
    [0, 0, 28, () => `${SH}<path d="M-28-3q8-3 12-12 4-10 16-10 11 0 15 8l10-5 3 9-4 9H14l-1 8H6V-3H-6v7h-7v-8q-8 4-15 1z" fill="#b8753a"/><path d="M13-20q-3-9 3-13 2 6 5 9 5-6 9-4-1 7-4 11z" fill="#e2a765"/><path d="M27-18l9-4-5 8zM22-20l6-9 1 9z" fill="#fbf6ea"/>${dot(22, -13, 1.5, '#1d130c')}`],
  ],
};
const lolly = (c) => `${SH}<path d="M-1.300 1v-20h2.600V1z" fill="#fffaf0"/>${dot(0, -25, 10, c)}<path d="M0-25q5-5 6 1t-7 6-8-7 9-10" fill="none" stroke="#fffaf0" stroke-width="2.4" stroke-linecap="round"/>`;
// 木のかわりに立てるもの。land があるものは、地面と海の色も変わる
const SCENES = {
  blossom: { art: (n) => `${ball(0, 0, pick(['#f2b3c4', '#e98fab', '#f7cfd8'], n), 12)}${dot(-9, -5, 1.4, '#f7cfd8')}${dot(11, -4, 1.4, '#f2b3c4')}${dot(5, 1, 1.4, '#f7cfd8')}` },
  tulips: { art: (n) => [-9, 0, 9].map((x, i) => { const c = pick(['#d8362a', '#efb52c', '#e0669a', '#fffaf0', '#8a4bb5'], (n * 3 + i * 0.37) % 1); const y = i === 1 ? -4 : 1; return `<path d="M${x} ${y}v-15M${x} ${y - 1}q-7-3-6-11 6 4 6 11M${x} ${y - 1}q6-2 6-9" fill="none" stroke="#3f7a3a" stroke-width="2.2"/><path d="M${x - 5} ${y - 23}l3 3 2-4 2 4 3-3q2 10-5 10t-5-10z" fill="${c}" stroke="#1d130c" stroke-opacity=".25" stroke-width=".8"/>`; }).join('') },
  maple: { art: (n) => { const c = pick(['#c23b1f', '#df7a22', '#e0ac2c', '#a82a2a'], n); return `${SH}<path d="M-1.800 1v-12h3.600V1z" fill="#5b3b24"/>${dot(-7, -13, 8, shade(c, -0.12))}${dot(8, -13, 8, shade(c, -0.2))}${dot(0, -22, 10, c)}${dot(-3, -25, 5, shade(c, 0.25))}`; } },
  mushrooms: { art: (n) => { const c = pick(['#c8281e', '#8a5a2b', '#7a4aa0'], n); return `${SH}<path d="M-4 1q2-8 0-14h8q-2 6 0 14z" fill="#f4ead0"/><path d="M-15-12q1-17 15-17t15 17q-15 5-30 0z" fill="${c}"/>${dot(-7, -18, 2.6, '#fffaf0')}${dot(3, -23, 3, '#fffaf0')}${dot(9, -15, 2, '#fffaf0')}<path d="M10 2q1-4 0-7h4q-1 3 0 7z" fill="#f4ead0"/><path d="M5-4q1-8 7-8t7 8q-7 2-14 0z" fill="${shade(c, 0.2)}"/>`; } },
  wheat: { art: (n) => [-9, -3, 3, 9].map((x, i) => `<path d="M${x * 0.6} 1Q${x * 0.7}-12 ${x * 1.1} ${-22 - (i % 2) * 5 - n * 3}" fill="none" stroke="#b98a24" stroke-width="1.8"/><ellipse cx="${x * 1.15}" cy="${-25 - (i % 2) * 5 - n * 3}" rx="3" ry="7.500" transform="rotate(${x * 1.4} ${x * 1.15} -25)" fill="#e9bd48" stroke="#a87412" stroke-width=".8"/>`).join('') },
  bamboo: { art: (n) => `${SH}${[[-7, 30], [0, 38], [7, 27]].map(([x, h], i) => `<path d="M${x} 1v${-h}" stroke="${i === 1 ? '#4c9a4a' : '#6fb04e'}" stroke-width="4"/><path d="M${x - 2.5} -9h5M${x - 2.5} -19h5" stroke="#28602c" stroke-width="1.300"/>`).join('')}<path d="M0-30q9-8 15-3-7 5-15 3zM-7-24q-9-6-13 0 7 4 13 0zM7-${n < 0.5 ? 20 : 24}q8-4 11 2-6 3-11-2z" fill="#3f8a4a"/>` },
  lanterns: { art: (n) => { const c = pick(['#d8321f', '#ee9a2c', '#fffaf0'], n * 1.2); return `${SH}<path d="M-1.500 1v-34h12M9-33v4" fill="none" stroke="#3b2212" stroke-width="2.600"/>${dot(9, -19, 13, '#ffd968', 'opacity=".3"')}<ellipse cx="9" cy="-19" rx="8" ry="10" fill="${c}"/><path d="M2-23h14M1-19h16M2-15h14" stroke="#1d130c" stroke-opacity=".3" stroke-width="1"/><path d="M5-30h8v3H5zM5-11h8v3H5z" fill="#2a1c12"/>`; } },
  crystals: { art: (n) => { const c = pick(['#6a5acd', '#2fa7c0', '#d0579a', '#3fae7a'], n); return SH + crystal(-8, 1, 4, 18, c) + crystal(8, 1, 4, 15, shadeHex(c)) + crystal(0, 2, 5.5, 32, c) + spark(-11, -24, 4, '#fff'); } },
  balloons: { art: (n) => { const [a, b] = pick([['#c8281e', '#f6e3b0'], ['#2468b0', '#f4f1ea'], ['#2c8646', '#f3c94a'], ['#7a3f97', '#f2b3c4']], n); return `<ellipse cx="12" cy="3" rx="9" ry="3" fill="#1d130c" opacity=".2"/><path d="M-5-14L-3-6M5-14L3-6" stroke="#5b3b24" stroke-width="1"/><path d="M0-40c18 0 17 18 5 27H-5C-17-22-18-40 0-40z" fill="${a}"/><path d="M0-40c9 0 9 18 3 27h-6C-9-22-9-40 0-40z" fill="${b}"/><path d="M0-40c3 0 3 18 1 27h-2C-3-22-3-40 0-40z" fill="${a}"/><path d="M-4-6h8v6h-8z" fill="#8a5630"/>`; } },
  sweets: { art: (n) => (n < 0.4 ? lolly(pick(['#e0567f', '#3fa3b8', '#efa52c'], n / 0.4)) : n < 0.7 ? `${SH}<path d="M-6 1v-22a7 7 0 0 1 14 0v3" fill="none" stroke="#fffaf0" stroke-width="6"/><path d="M-6 1v-22a7 7 0 0 1 14 0v3" fill="none" stroke="#d8321f" stroke-width="6" stroke-dasharray="4 5"/>` : `${SH}<path d="M-9-11H9L6 1H-6z" fill="#c98a4a"/><path d="M-4-11l1 12M1-11v12M6-11l-2 12" stroke="#8a5630" stroke-width="1"/><path d="M-12-10q-1-8 6-8 0-8 6-9 6 1 6 9 7 0 6 8z" fill="#f7cfd8"/>${dot(0, -29, 3.6, '#c8281e')}`) },
  toybox: { art: (n) => { const c = pick([['#c8281e', '#2468b0', '#e9b41c'], ['#2c8646', '#e2701a', '#7a3f97'], ['#e9b41c', '#1f8f94', '#c8281e']], n); return `${SH}<path d="M-13 1v-12h12V1z" fill="${c[0]}"/><path d="M1 1v-12h12V1z" fill="${c[1]}"/><path d="M-6-11v-12H6v12z" fill="${c[2]}"/><path d="M-7-23L0-34l7 11z" fill="${c[0]}"/><path d="M-10-8h6v6h-6zM4-8h6v6H4zM-3-20h6v6h-6z" fill="#fffaf0" opacity=".55"/>`; } },
  cosmos: { land: ['#2b2d5e', '#4a4d8c'], water: ['#141736', '#6a6fc4'], shore: '#565aa0', art: (n) => (n < 0.3 ? spark(0, -14, 9, '#ffe9a0') : n < 0.5 ? spark(-5, -20, 5, '#fff') + spark(6, -9, 6, '#cfe0ff') : planet(pick(['#d9663a', '#4aa3c8', '#a878d0', '#d8b04a', '#8d93ab'], (n - 0.5) * 2), 10, n > 0.8 ? '#f1dcae' : '')) },
  seabed: { land: ['#4fa3b5', '#7cc4d0'], water: ['#1f5f8c', '#8fd6e2'], shore: '#e8d9a8', art: (n) => (n < 0.35 ? `<path d="M0 2V-14M0-8q-9-1-10-13M0-12q8-1 9-14M0-14q-3-6-1-14M-8-15q-5-1-6-6M7-17q6 0 7-5" fill="none" stroke="${n < 0.18 ? '#e8604c' : '#e58ab0'}" stroke-width="4.500" stroke-linecap="round"/>` : n < 0.7 ? `<path d="M-6 2q-6-8 0-15t0-16M1 2q-6-9 0-17t0-18M8 2q-5-7 0-13t0-12" fill="none" stroke="#2f7f4f" stroke-width="3.600" stroke-linecap="round"/>` : n < 0.85 ? `<path d="M-13 1q-1-17 13-18 14 1 13 18z" fill="#f4d3b0"/><path d="M0 1v-17M-6 0l-3-13M6 0l3-13" stroke="#c98a5a" stroke-width="1.5"/>` : `<path d="M-13-14q9-10 20 0 -11 10-20 0z" fill="#f0a01c"/><path d="M5-14l9-7v14z" fill="#f0a01c"/><path d="M-3-19v10" stroke="#fffaf0" stroke-width="3"/>${dot(-9, -15, 1.400, '#1d130c')}${dot(-15, -23, 2, '#e8fbff')}${dot(-12, -30, 2.800, '#e8fbff')}`) },
  neon: { land: ['#2a2547', '#443c74'], water: ['#15244f', '#46a0e0'], shore: '#4d4480', art: (n) => (n < 0.45 ? tower(-8, 14, 20 + n * 34, pick(['#3b2f73', '#23315f', '#4b2458'], n * 2.2), pick(['#ffd23f', '#46e0e8', '#ff6fb5'], (n * 7) % 1)) : n < 0.75 ? `<path d="M0 1v-26" stroke="#8d95d8" stroke-width="2.200"/>${dot(0, -28, 11, '#ffe27a', 'opacity=".28"')}${dot(0, -28, 5, '#fff3b8')}` : `<path d="M0 1v-14" stroke="#8d95d8" stroke-width="2"/><rect x="-13" y="-30" width="26" height="17" rx="4" fill="#15132b" stroke="${n < 0.88 ? '#ff4fa3' : '#46e0e8'}" stroke-width="2.400"/>${n < 0.88 ? spark(0, -21.5, 6, '#ffd23f') : '<path d="M-7-21h14M3-26l5 5-5 5" fill="none" stroke="#9dff6a" stroke-width="2.400"/>'}`) },
  dino: { land: ['#93a552', '#74883c'], water: ['#2f8f86', '#9fd6bf'], shore: '#d9c58a', art: (n) => (n < 0.6 ? `${SH}<path d="M-3 1q1-8 0-14h6q-1 6 0 14z" fill="#7a5230"/>${[-70, -35, 0, 35, 70].map((a) => `<path transform="translate(0 -13) rotate(${a})" d="M0 0q-5-10 0-20 5 10 0 20z" fill="${a % 2 ? '#3f7a3a' : '#5f9a45'}"/>`).join('')}` : n < 0.85 ? `<ellipse cx="0" cy="1" rx="17" ry="5" fill="#8a6239"/>${[[-7, '#f1e4c8'], [6, '#d5e6da']].map(([x, c]) => `<ellipse cx="${x}" cy="-7" rx="6" ry="8.500" fill="${c}"/>${dot(x - 1, -10, 1.500, '#7fae8a')}${dot(x + 2, -5, 1.300, '#7fae8a')}`).join('')}` : `<path d="M-13 1l3-11 8-6 9 3 6 14z" fill="#8a8574"/><path d="M-13 1l3-11 8-6 1 17z" fill="#b1ab97"/>`) },
};
function shadeHex(c) { const n = parseInt(c.slice(1), 16); return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * 0.78).toString(16).padStart(2, '0')).join('')}`; }

export const sceneOf = (id) => (SCENES[id] ? { ...SCENES[id], big: BIG[id] } : null);
export const standing = (scene, x, y, r, n) => `<g transform="translate(${x} ${y}) scale(${(r / 12).toFixed(2)})">${scene.art(n)}</g>`;

// ガチャと付け替えで見せる小さな絵
export function sceneHtml(id) {
  const s = SCENES[id];
  const land = s?.land ?? ['#a9bd78', '#8ea65f'];
  const art = s ? s.art : (n) => ball(0, 0, n < 0.5 ? '#6f8f45' : '#3f7048', 11);
  return `<svg class="view" viewBox="0 0 120 84" aria-hidden="true"><rect width="120" height="84" rx="5" fill="${land[0]}"/><path d="M-4 66Q40 40 124 58" fill="none" stroke="#2a1c12" stroke-width="17"/><path d="M-4 66Q40 40 124 58" fill="none" stroke="#fbf3df" stroke-width="14"/>
    ${[[22, 42, 0.05], [58, 38, 0.42], [97, 43, 0.8], [40, 80, 0.62], [84, 81, 0.25]].map(([x, y, n]) => `<g transform="translate(${x} ${y}) scale(.9)">${art(n)}</g>`).join('')}</svg>`;
}
