// ルーレットの絵。どの絵柄も1から10で、出る確率は同じ。色と形だけが変わる。
const SEG = ['#c8281e', '#e2701a', '#e9b41c', '#7da32c', '#2c8646', '#1f8f94', '#2468b0', '#3f469c', '#7a3f97', '#bf3a74'];
const pt = (r, deg) => { const t = ((deg - 90) * Math.PI) / 180; return `${(100 + r * Math.cos(t)).toFixed(2)} ${(100 + r * Math.sin(t)).toFixed(2)}`; };

// 1区画ぶんのふち。角度 a-18 から a+18 まで、いちばん外が top、谷が low の線を返す
const EDGES = {
  round: { low: 78, top: 78, line: (a, l) => `A${l} ${l} 0 0 1 ${pt(l, a + 18)}` },
  petal: { low: 69, top: 88, line: (a, l, t) => `C${pt(t + 4, a - 17)} ${pt(t + 4, a + 17)} ${pt(l, a + 18)}` },
  star: { low: 65, top: 90, line: (a, l, t) => `L${pt(t, a)}L${pt(l, a + 18)}` },
  gear: { low: 73, top: 86, line: (a, l, t) => `L${pt(l, a - 11)}L${pt(t, a - 8)}L${pt(t, a + 8)}L${pt(l, a + 11)}L${pt(l, a + 18)}` },
  deca: { low: 83, top: 83, line: (a, l) => `L${pt(l, a + 18)}` },
  sun: { low: 72, top: 90, line: (a, l, t) => `L${pt(t, a - 9)}L${pt(l, a)}L${pt(t, a + 9)}L${pt(l, a + 18)}` },
};
// 台座は同じ形を大きくしたもの。谷が浅いので、盤が回っても下が見えない
const stand = (e, low, top) => `M${pt(low, -18)}${SEG.map((_, i) => e.line(i * 36, low, top)).join('')}z`;

const LIGHT = ['#fffdf6', '#cfc3a8', '#a4967a'];
const DARK = ['#4a4f63', '#1b1e2c', '#0e1019'];
const GOLD = ['#fff0b8', '#c08a1e', '#7a5410'];
const STEEL = ['#eef2f5', '#8f99a3', '#59636d'];
const WOOD = ['#c08a56', '#6f4526', '#472a15'];
const twinkle = (list, c) => list.map(([a, r, s]) => `<circle cx="${pt(r, a).split(' ')[0]}" cy="${pt(r, a).split(' ')[1]}" r="${s}" fill="${c}"/>`).join('');
const gems = (c) => Array.from({ length: 10 }, (_, i) => `<path transform="rotate(${i * 36} 100 100)" d="M100 60l5 6-5 8-5-8z" fill="${c[i % c.length]}" stroke="#fffaf0" stroke-width="1"/>`).join('');
// c: 区画の色(くり返す) line: 区切り ink: 数字 base: 台座 edge: 形 more: 盤の上の飾り
const WHEELS = {
  pastel: { c: ['#f08a8a', '#f2ac7a', '#e6c56a', '#a5c77a', '#7dc4a0', '#78c3cf', '#86aee0', '#9d9fdf', '#c197d8', '#ea95bb'], ink: '#3a2a3c', halo: '#fff' },
  mono: { c: ['#25272c', '#f3f1ec'], line: '#8d8f94', ink: ['#fffaf0', '#25272c'], halo: 'none', base: STEEL },
  forest: { c: ['#1f5a38', '#3f8a4a', '#7da352', '#2f7159'], line: '#e8f0d0', base: WOOD },
  ocean: { c: ['#0f4c75', '#1b7fa6', '#2aa3b0', '#14618f'], line: '#dff5f7' },
  sunset: { c: ['#7a2f5b', '#b83a4b', '#e0633a', '#ee9a3c', '#b83a4b'], line: '#ffe9c4' },
  sakura: { c: ['#d9698a', '#f3b7c6', '#e58aa5', '#f7d3dc'], line: '#fffafb', ink: '#5a1f33', halo: '#fff' },
  woodgrain: { c: ['#7a4a28', '#a86e3e', '#8c5830', '#c08a52'], line: '#3f2413', base: WOOD },
  flowery: { edge: 'petal', c: ['#e0567f', '#ef8a5a', '#efc04a', '#8fb84c', '#4aa77c', '#3fa3b8', '#4f7fcb', '#7266c2', '#a65cbc', '#d8529a'] },
  starry: { edge: 'star', c: ['#d99a1c', '#2b4c94'], line: '#fff3cf', base: DARK },
  cog: { edge: 'gear', c: ['#59636d', '#8a5a2b', '#3f4a54', '#a9742f'], line: '#e8d9b4', base: STEEL },
  decagon: { edge: 'deca', c: ['#0f7173', '#e07a3f', '#d9a42b', '#7a2f3f', '#33658a'], line: '#fbf6ea' },
  watch: { c: ['#f6eed6', '#e9dcb8'], line: '#8a6a2c', ink: '#2a1c12', halo: 'none', base: GOLD, more: Array.from({ length: 50 }, (_, i) => `<path transform="rotate(${i * 7.2} 100 100)" d="M100 24v${i % 5 ? 3 : 0}" stroke="#8a6a2c" stroke-width="1"/>`).join('') },
  casino: { c: ['#a3161f', '#1a1a1c'], line: '#e6c067', base: WOOD, more: '<circle cx="100" cy="100" r="44" fill="none" stroke="#e6c067" stroke-width="2"/>' },
  sunny: { edge: 'sun', c: ['#e2521a', '#f0a01c', '#d8362a', '#f3bd32'], line: '#fff3c4', base: GOLD },
  galaxy: { c: ['#141a45', '#3a2470', '#1c3b7a', '#5a2a7d', '#0f2c5c'], line: '#9fb4f2', base: DARK, more: twinkle([[10, 66, 1.4], [28, 40, 1], [47, 70, 1.8], [64, 38, 1.3], [85, 68, 1], [101, 45, 1.6], [122, 71, 1.3], [139, 36, 1], [160, 66, 1.8], [176, 42, 1.2], [196, 70, 1], [212, 39, 1.7], [231, 68, 1.4], [248, 43, 1], [267, 70, 1.6], [284, 37, 1.2], [305, 67, 1], [320, 44, 1.5], [341, 71, 1.7]], '#ffe9a0') },
  golden: { edge: 'petal', c: ['#b07a14', '#e3b63e'], line: '#fff6d0', ink: '#fffdf2', base: GOLD },
  jewel: { edge: 'deca', c: ['#b01f3c', '#1c5fa8', '#1f8a55', '#6b3aa0', '#c98a12'], line: '#fff', base: GOLD, more: gems(['#ff9db0', '#a9d5ff', '#a6efc6', '#d9bbff', '#ffe08a']) },
};

let count = 0;
// 樹脂の台座に載った回転盤。.disc だけが回り、光と影は動かない。
export function wheelHtml(kind) {
  count += 1;
  const id = `w${count}`;
  const { edge = 'round', c = SEG, line = '#fbf6ea', ink = '#fffaf0', halo = '#1d130c', base = LIGHT, more = '' } = WHEELS[kind] ?? {};
  const e = EDGES[edge]; const foot = edge === 'round' ? stand(e, 97, 97) : stand(e, edge === 'deca' ? 98 : 89, edge === 'deca' ? 98 : 98);
  const segs = SEG.map((_, i) => {
    const a = i * 36;
    return `<path d="M100 100L${pt(e.low, a - 18)}${e.line(a, e.low, e.top)}z" fill="${c[i % c.length]}" stroke="${line}" stroke-width="1.4" stroke-linejoin="round"/>
      <text transform="rotate(${a} 100 100)" x="100" y="56" text-anchor="middle" font-size="24" font-weight="800" fill="${Array.isArray(ink) ? ink[i % ink.length] : ink}" stroke="${halo}" stroke-opacity=".35" stroke-width="1.6" paint-order="stroke">${i + 1}</text>`;
  }).join('');
  const pegs = SEG.map((_, i) => { const [x, y] = pt(e.low - 5, i * 36 + 18).split(' '); return `<circle cx="${x}" cy="${y}" r="3.3" fill="#fffaf0" stroke="#1d130c" stroke-opacity=".4" stroke-width=".8"/>`; }).join('');
  return `<svg class="wheel" viewBox="0 0 200 212" aria-hidden="true"><defs>
      <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${base[0]}"/><stop offset="1" stop-color="${base[1]}"/></linearGradient>
      <radialGradient id="${id}s" cx=".34" cy=".26" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></radialGradient>
      <radialGradient id="${id}k" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#b9ac90"/></radialGradient></defs>
    <path d="${foot}" transform="translate(3 10)" fill="#000" opacity=".38"/><path d="${foot}" transform="translate(0 4)" fill="${base[2]}"/><path d="${foot}" fill="url(#${id}b)"/>
    <circle cx="100" cy="100" r="84" fill="#1d130c" opacity=".55"/>
    <g class="disc">${edge === 'round' ? `<circle cx="100" cy="100" r="80" fill="${line}"/>` : ''}${segs}${more}${pegs}<circle cx="100" cy="100" r="24" fill="${line}"/></g>
    <circle cx="100" cy="100" r="${e.low + 2}" fill="url(#${id}s)" pointer-events="none"/>
    <circle cx="102" cy="104" r="20" fill="#000" opacity=".3"/><circle cx="100" cy="100" r="19" fill="url(#${id}k)"/>
    <g class="disc grip"><rect x="96" y="84" width="8" height="32" rx="4" fill="#d9cdb3" stroke="#8f8165" stroke-width=".8"/></g>
    <path d="M90 2h20l-3 22-7 14-7-14z" transform="translate(2 3)" fill="#000" opacity=".35"/><path d="M90 2h20l-3 22-7 14-7-14z" fill="#b3261e" stroke="#fffaf0" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
}
