// アイコンのフレームの絵。丸いアイコン(半径50)のふちに重ねるので、120四方の中心に描く。
const round = (n, f) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${((i * 360) / n).toFixed(1)} 60 60)">${f(i)}</g>`).join('');
const ring = (r, w, c, more = '') => `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${c}" stroke-width="${w}" ${more}/>`;
const EDGE = '#2a1c12';
// 金属の輪。暗いふち、地金、光の順に重ねる
const metal = (dark, base, light) => ring(47, 11, dark) + ring(47, 8.5, base) + ring(48.5, 2.2, light, 'stroke-dasharray="70 40 24 171" stroke-linecap="round" transform="rotate(-160 60 60)"');
const GOLD = ['#6e4a0c', '#d9a42b', '#fff0b8'];
const star = (x, y, r, c) => `<path transform="translate(${x} ${y}) scale(${r})" d="M0-1 .24-.32.95-.31.38.12.59.81 0 .4-.59.81-.38.12-.95-.31-.24-.32z" fill="${c}"/>`;
const gem = (x, y, r, c) => `<g transform="translate(${x} ${y}) scale(${r})"><path d="M-.6-.8h1.200L1-.2 0 1-1-.2z" fill="${c}" stroke="#fffaf0" stroke-width=".16" stroke-linejoin="round"/><path d="M-.6-.8 0-.2.6-.8M-1-.2h2M0-.2V1" stroke="#fffaf0" stroke-opacity=".6" stroke-width=".1" fill="none"/></g>`;
const WHEEL = ['#c8281e', '#e2701a', '#e9b41c', '#7da32c', '#2c8646', '#1f8f94', '#2468b0', '#3f469c', '#7a3f97', '#bf3a74'];
const C = 2 * Math.PI * 47;
const dash = (n, share = 0.5, r = 47) => { const s = (2 * Math.PI * r) / n; return `stroke-dasharray="${(s * share).toFixed(3)} ${(s * (1 - share)).toFixed(3)}"`; };
const wing = `<path d="M11 78C-4 72-1 50 3 38c2 7 5 10 9 11-3-9-2-17 1-23 2 10 7 16 12 19z" fill="#e6b93f" stroke="#6e4a0c" stroke-width="2" stroke-linejoin="round"/><path d="M4 52c4 5 9 7 14 7M5 62c4 4 8 5 12 5" fill="none" stroke="#6e4a0c" stroke-width="1.6" stroke-linecap="round"/>`;

const FRAMES = {
  brass: () => metal('#4f3a17', '#b08a45', '#f3e2b4'),
  rope: () => ring(47, 11, '#5f4420') + ring(47, 8.5, '#cda869') + round(26, () => '<path d="M57 9.500l6 7" stroke="#7d5b2c" stroke-width="2" stroke-linecap="round"/>'),
  wood: () => ring(47, 11, '#3b2212') + ring(47, 8.5, '#8a5630') + ring(49, 1, '#b57c4c') + ring(45.5, 1, '#5f3719') + round(4, () => '<circle cx="60" cy="13" r="3.2" fill="#e6c67f" stroke="#3b2212" stroke-width="1.2"/>'),
  candy: () => ring(47, 11, '#7c1812') + ring(47, 8.5, '#fffaf0') + ring(47, 8.5, '#c22f25', dash(16)),
  tile: () => ring(47, 11, '#123a5c') + ring(47, 8.5, '#f1ead8') + ring(47, 7, '#2f79b0', dash(20, 0.82)),
  stitch: () => ring(47, 11, '#35190f') + ring(47, 8.5, '#7a3b22') + ring(49.5, 1.4, '#f0d6a4', dash(34, 0.6, 49.5)) + ring(44.5, 1.4, '#f0d6a4', dash(34, 0.6, 44.5)),
  laurel: () => ring(47, 4, '#6e4a0c') + ring(47, 2, '#d9a42b') + [1, -1].map((s) => `<g transform="translate(60 60) scale(${s} 1)">${Array.from({ length: 9 }, (_, i) => `<g transform="rotate(${170 - i * 18.5}) translate(0 -47)"><path d="M0 0C-9-3-11-9-8-14c6 1 10 7 8 14z" fill="#3f8a4a" stroke="#1b4426" stroke-width="1.1"/><path d="M0 0c8-2 11-7 9-12-6 0-10 5-9 12z" fill="#66ad5b" stroke="#1b4426" stroke-width="1.1"/></g>`).join('')}</g>`).join(''),
  gear: () => round(14, () => '<path d="M54.5 11l1.5-9.500h8L65.5 11z" fill="#8c949c" stroke="#2b3036" stroke-width="1.6" stroke-linejoin="round"/>') + metal('#2b3036', '#9aa3ab', '#f4f7f9') + round(7, () => '<circle cx="60" cy="13" r="1.9" fill="#2b3036"/>'),
  night: () => ring(47, 13, '#0f1736') + ring(47, 10, '#26376f') + round(9, (i) => star(60, 13, i % 3 ? 2.6 : 5.6, i % 3 ? '#cfe0ff' : '#ffd968')),
  wheel: () => ring(47, 13, EDGE) + WHEEL.map((c, i) => ring(47, 10, c, `stroke-dasharray="${(C / 10).toFixed(3)} ${C}" transform="rotate(${i * 36 - 108} 60 60)"`)).join('') + round(10, () => '<circle cx="60" cy="13" r="2" fill="#fffaf0"/>'),
  crown: () => metal(...GOLD) + `<path d="M37 17L33-3l13 8L60-9 74 5l13-8-4 20q-23-7-46 0z" fill="#e6b93f" stroke="#6e4a0c" stroke-width="2.2" stroke-linejoin="round"/><path d="M39 12.500q21-6 42 0" fill="none" stroke="#fff0b8" stroke-width="1.8"/>${[[33, -3], [60, -9], [87, -3]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#c22f25" stroke="#6e4a0c" stroke-width="1.3"/>`).join('')}`,
  wings: () => `${wing}<g transform="translate(120 0) scale(-1 1)">${wing}</g>${metal(...GOLD)}${star(60, 108, 8, '#fff0b8')}`,
  gem: () => metal(...GOLD) + round(8, (i) => gem(60, 12.5, i % 2 ? 5 : 8, ['#d23a50', '#2f86c9', '#2f9d62', '#8a4bb5'][(i / 2) % 4 | 0])),
};
export const frameHtml = (id) => (FRAMES[id] ? `<svg class="ring" viewBox="0 0 120 120" aria-hidden="true">${FRAMES[id]()}</svg>` : '');

// ガチャの機械。つまみとカプセルだけが動く
const BALLS = [[52, 92, 0], [82, 98, 1], [112, 95, 2], [140, 90, 3], [66, 72, 4], [97, 73, 5], [127, 70, 0], [82, 50, 3], [112, 49, 1]];
const TINT = ['#c8281e', '#2468b0', '#e9b41c', '#2c8646', '#7a3f97', '#e2701a'];
const ball = (x, y, c, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})"><circle r="15.5" fill="#fffaf0"/><path d="M-15.5 0a15.5 15.5 0 0 1 31 0z" fill="${c}"/><circle r="15.5" fill="none" stroke="${EDGE}" stroke-opacity=".5"/><path d="M-9.5-6a11 11 0 0 1 7-5" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2.6" stroke-linecap="round"/></g>`;
export const machineHtml = () => `<svg class="machine" viewBox="0 0 192 218" aria-hidden="true">
  <ellipse cx="96" cy="209" rx="80" ry="8" fill="#000" opacity=".35"/>
  <rect x="26" y="20" width="140" height="98" rx="16" fill="#dcebf0" stroke="${EDGE}" stroke-width="3"/>
  <g class="balls">${BALLS.map(([x, y, c], i) => ball(x, y, TINT[c], i * 47 - 60)).join('')}</g>
  <path d="M38 104V40q0-10 10-10h12L44 104z" fill="#fff" opacity=".45"/>
  <rect x="18" y="8" width="156" height="17" rx="5" fill="#a8281f" stroke="${EDGE}" stroke-width="3"/><path d="M24 13h144" stroke="#e6c67f" stroke-width="2"/>
  <rect x="18" y="110" width="156" height="96" rx="6" fill="#a8281f" stroke="${EDGE}" stroke-width="3"/><rect x="25" y="117" width="142" height="82" rx="3" fill="none" stroke="#e6c67f" stroke-width="1.8"/>
  <g transform="translate(67 152)"><circle r="25" fill="#e6c67f" stroke="${EDGE}" stroke-width="2.5"/><circle r="19" fill="#fbf4e3"/><g class="knob"><rect x="-19" y="-6" width="38" height="12" rx="6" fill="#d9a42b" stroke="${EDGE}" stroke-width="2.2"/><circle r="4" fill="${EDGE}"/></g></g>
  <path d="M108 199v-34q0-14 14-14h18q14 0 14 14v34z" fill="${EDGE}"/><g class="drop">${ball(131, 182, '#e9b41c', -14)}</g></svg>`;
