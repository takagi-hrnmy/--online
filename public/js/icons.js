// キャラクターの絵、ユーザーアイコン、スタンプ、ルーレットのSVG。
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const COLORS = ['#e8352e', '#1f7fe0', '#2fa84f', '#f59a0c', '#8a4fd3', '#ee5a9b', '#0fa5a5', '#7a5230'];
export const COLOR_NAMES = ['赤', '青', '緑', 'だいだい', 'むらさき', 'ピンク', '水色', '茶'];

const INK = '#2b2440';
const eyes = (x = 16, y = 56, r = 4.5) => `<circle cx="${50 - x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${50 + x}" cy="${y}" r="${r}" fill="${INK}"/>`;
const smile = (y = 68, w = 7) => `<path d="M${50 - w} ${y}q${w} ${w} ${w * 2} 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
const blush = '<circle cx="24" cy="68" r="5" fill="#ff7d8e" opacity=".55"/><circle cx="76" cy="68" r="5" fill="#ff7d8e" opacity=".55"/>';
const head = (fill, rx = 34, ry = 30) => `<ellipse cx="50" cy="60" rx="${rx}" ry="${ry}" fill="${fill}"/>`;

const DRAW = {
  cat: `<path d="M20 52 22 20l22 16zM80 52 78 20 56 36z" fill="#f2a23a"/><path d="M27 40l1-11 9 7zM73 40l-1-11-9 7z" fill="#ffd0c2"/>${head('#f2a23a')}<path d="M50 31v12M41 33l2 9M59 33l-2 9" stroke="#c9741a" stroke-width="4" stroke-linecap="round"/><ellipse cx="50" cy="71" rx="14" ry="10" fill="#fff4e2"/>${eyes()}<path d="M47 65h6l-3 4z" fill="#d9576a"/><path d="M50 69q-4 6-8 2M50 69q4 6 8 2" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`,
  dog: `${head('#f7e3c4')}<path d="M50 30c18 0 30 10 33 26-12 4-22-2-24-14z" fill="#a9683a"/><path d="M22 34C8 36 8 62 18 72c8-4 12-20 12-32zM78 34c14 2 14 28 4 38-8-4-12-20-12-32z" fill="#8a5029"/>${eyes()}<ellipse cx="50" cy="65" rx="6" ry="4.5" fill="${INK}"/><path d="M50 69v4q-5 6-9 1M50 73q5 6 9 1" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>`,
  bear: `<circle cx="24" cy="34" r="12" fill="#8b5a36"/><circle cx="76" cy="34" r="12" fill="#8b5a36"/><circle cx="24" cy="34" r="6" fill="#d9a77c"/><circle cx="76" cy="34" r="6" fill="#d9a77c"/>${head('#8b5a36')}<ellipse cx="50" cy="70" rx="15" ry="11" fill="#e8c6a0"/>${eyes()}<ellipse cx="50" cy="65" rx="5" ry="4" fill="${INK}"/>${smile(72, 5)}`,
  rabbit: `<ellipse cx="35" cy="24" rx="9" ry="22" fill="#fff"/><ellipse cx="65" cy="24" rx="9" ry="22" fill="#fff"/><ellipse cx="35" cy="26" rx="4" ry="15" fill="#ffb3c4"/><ellipse cx="65" cy="26" rx="4" ry="15" fill="#ffb3c4"/>${head('#fff', 31, 27)}${blush}${eyes(14, 58)}<path d="M47 66h6l-3 4z" fill="#ee6c86"/>${smile(71, 5)}`,
  panda: `<circle cx="24" cy="35" r="11" fill="${INK}"/><circle cx="76" cy="35" r="11" fill="${INK}"/>${head('#fff')}<ellipse cx="34" cy="57" rx="9" ry="11" fill="${INK}" transform="rotate(20 34 57)"/><ellipse cx="66" cy="57" rx="9" ry="11" fill="${INK}" transform="rotate(-20 66 57)"/><circle cx="35" cy="56" r="4" fill="#fff"/><circle cx="65" cy="56" r="4" fill="#fff"/><ellipse cx="50" cy="68" rx="5" ry="3.6" fill="${INK}"/>${smile(74, 5)}`,
  frog: `<circle cx="30" cy="36" r="14" fill="#58b947"/><circle cx="70" cy="36" r="14" fill="#58b947"/>${head('#58b947', 36, 27)}<circle cx="30" cy="36" r="9" fill="#fff"/><circle cx="70" cy="36" r="9" fill="#fff"/><circle cx="31" cy="37" r="4.6" fill="${INK}"/><circle cx="69" cy="37" r="4.6" fill="${INK}"/>${blush}<path d="M30 66q20 16 40 0" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/>`,
  chick: `<path d="M50 32c-6-8-2-14 2-16-1 5 6 5 5 12z" fill="#f2a200"/>${head('#ffdc3d', 33, 31)}${blush}${eyes()}<path d="M41 64q9-7 18 0-9 12-18 0z" fill="#f2801c"/>`,
  fox: `<path d="M16 50 20 16l24 20zM84 50 80 16 56 36z" fill="#e8682a"/><path d="M23 36l2-10 9 8zM77 36l-2-10-9 8z" fill="${INK}"/><path d="M14 52q36-36 72 0-10 34-36 38-26-4-36-38z" fill="#e8682a"/><path d="M14 52q20 0 36 38-26-4-36-38zM86 52q-20 0-36 38 26-4 36-38z" fill="#fff5ea"/>${eyes(15, 58)}<ellipse cx="50" cy="82" rx="5" ry="4" fill="${INK}"/>`,
  penguin: `${head('#33476e', 34, 32)}<path d="M50 46c8-12 26-4 24 14-2 18-14 28-24 28s-22-10-24-28c-2-18 16-26 24-14z" fill="#fff"/>${blush}${eyes(13, 58)}<path d="M42 66h16l-8 9z" fill="#f59a0c"/>`,
  robot: `<path d="M50 30V18" stroke="#6d7c94" stroke-width="4"/><circle cx="50" cy="15" r="6" fill="#e8352e"/><rect x="10" y="50" width="10" height="20" rx="4" fill="#6d7c94"/><rect x="80" y="50" width="10" height="20" rx="4" fill="#6d7c94"/><rect x="18" y="30" width="64" height="56" rx="14" fill="#b9c8dc"/><rect x="26" y="40" width="48" height="24" rx="10" fill="${INK}"/><circle cx="39" cy="52" r="5" fill="#5df0d0"/><circle cx="61" cy="52" r="5" fill="#5df0d0"/><path d="M36 75h28" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 8"/>`,
  boy: `${head('#ffd9b5', 31, 29)}<path d="M18 56c-4-26 14-38 34-37 20 0 34 14 30 37-6-4-9-10-10-15-12 5-30 5-40-2-2 8-7 14-14 17z" fill="#4a3426"/>${blush}${eyes(14, 60)}${smile(71)}`,
  girl: `<path d="M16 88C8 50 18 20 50 19s42 31 34 69z" fill="#7a3b22"/>${head('#ffd9b5', 29, 28)}<path d="M21 54c2-14 14-22 28-23 14 1 27 8 30 23-12-2-20-7-25-14-6 8-19 13-33 14z" fill="#7a3b22"/><circle cx="76" cy="32" r="7" fill="#ee5a9b"/>${blush}${eyes(13, 60)}${smile(71)}`,
};

const okUrl = (u) => (/^(\/(icon|stamp)\/[\w-]+(\?v=\d+)?|data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+)$/.test(u) ? u : '');

// 丸いアイコン。写真でもキャラクターでも同じ大きさの正方形に収まる。
export function iconHtml(icon, label = '') {
  const a11y = label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"';
  if (icon?.kind === 'photo') return `<img class="ico" src="${okUrl(icon.url)}" alt="${esc(label)}" draggable="false">`;
  return `<svg class="ico" viewBox="0 0 100 100" ${a11y}><rect width="100" height="100" fill="${esc(icon?.back ?? '#ffd21f')}"/>${DRAW[icon?.face] ?? DRAW.cat}</svg>`;
}

export function stampHtml(s) {
  return `<span class="stamp">${iconHtml(s.icon)}<b>${esc(s.label)}</b></span>`;
}

const SEG = ['#e8352e', '#ffd21f', '#1f7fe0', '#ff8f1f', '#2fa84f', '#ee5a9b', '#ffd21f', '#8a4fd3', '#ff8f1f', '#0fa5a5'];
const pt = (r, deg) => { const t = ((deg - 90) * Math.PI) / 180; return `${(100 + r * Math.cos(t)).toFixed(2)} ${(100 + r * Math.sin(t)).toFixed(2)}`; };
export function wheelHtml() {
  const segs = SEG.map((c, i) => {
    const a = i * 36;
    const dark = c === '#ffd21f';
    return `<path d="M100 100L${pt(86, a - 18)}A86 86 0 0 1 ${pt(86, a + 18)}z" fill="${c}" stroke="#fff" stroke-width="2"/>
      <text transform="rotate(${a} 100 100)" x="100" y="42" text-anchor="middle" font-size="25" font-weight="900" fill="${dark ? INK : '#fff'}">${i + 1}</text>`;
  }).join('');
  const pins = SEG.map((_, i) => `<circle cx="${pt(90, i * 36 + 18).split(' ')[0]}" cy="${pt(90, i * 36 + 18).split(' ')[1]}" r="3.4" fill="#fff"/>`).join('');
  return `<svg class="wheel" viewBox="0 0 200 206" aria-hidden="true">
    <ellipse cx="100" cy="108" rx="97" ry="97" fill="#1b1533" opacity=".28"/>
    <circle cx="100" cy="100" r="97" fill="#fff"/><circle cx="100" cy="100" r="93" fill="#c9252b"/>
    <g class="disc">${segs}${pins}
      <circle cx="100" cy="100" r="25" fill="#fff"/><circle cx="100" cy="100" r="20" fill="#ffd21f"/>
      <rect x="95" y="83" width="10" height="34" rx="5" fill="#c9252b"/><rect x="83" y="95" width="34" height="10" rx="5" fill="#c9252b"/></g>
    <path d="M100 26 88 0h24z" fill="${INK}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>`;
}
