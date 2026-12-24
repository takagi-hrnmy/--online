// ユーザーアイコン、スタンプ、お札、ルーレットのSVG。
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// プレイヤーの色(コマの台座の色)
export const COLORS = ['#bf2a20', '#1f5fa8', '#2e7d46', '#d07c10', '#6f45a0', '#bf4a7e', '#1b8585', '#6d4a2f'];

// 型抜きした象牙色のシルエット。--i が図柄、--k が抜きの色。
const I = '#f6ecd6';
const DRAW = {
  hat: (k) => `<path d="M31 27q19-6 38 0l-4 38H35z" fill="${I}"/><path d="M34 54h32l-1 9H35z" fill="${k}"/><path d="M17 63q33 13 66 0 3 11-33 13-36-2-33-13z" fill="${I}"/>`,
  car: (k) => `<path d="M14 61q0-10 12-12l9-14q2-3 6-3h20q4 0 7 3l10 13q9 2 9 11v7H14z" fill="${I}"/><path d="M37 47l6-9h7v9zM54 38h7l8 9H54z" fill="${k}"/><circle cx="31" cy="67" r="9" fill="${I}" stroke="${k}" stroke-width="3.5"/><circle cx="70" cy="67" r="9" fill="${I}" stroke="${k}" stroke-width="3.5"/>`,
  ship: (k) => `<path d="M48 18v44H22q4-28 26-44zM53 26q22 12 24 36H53z" fill="${I}"/><path d="M15 66h70q-5 14-16 16H31q-11-2-16-16z" fill="${I}"/><path d="M27 73h46" stroke="${k}" stroke-width="3"/>`,
  crown: (k) => `<path d="M20 68l-6-34 19 14 17-25 17 25 19-14-6 34z" fill="${I}"/><path d="M20 73h60v8H20z" fill="${I}"/><circle cx="50" cy="55" r="5" fill="${k}"/><circle cx="32" cy="58" r="3.4" fill="${k}"/><circle cx="68" cy="58" r="3.4" fill="${k}"/><circle cx="14" cy="32" r="4" fill="${I}"/><circle cx="50" cy="20" r="4.5" fill="${I}"/><circle cx="86" cy="32" r="4" fill="${I}"/>`,
  key: (k) => `<g transform="rotate(-45 50 50)"><circle cx="28" cy="50" r="17" fill="${I}"/><circle cx="28" cy="50" r="8" fill="${k}"/><path d="M42 45h46v18h-8V55h-7v11h-8V55H42z" fill="${I}"/></g>`,
  cup: (k) => `<path d="M22 40h48v18q0 18-24 18T22 58z" fill="${I}"/><path d="M70 45q16-2 15 10-2 11-18 11" fill="none" stroke="${I}" stroke-width="6"/><path d="M16 80h60" stroke="${I}" stroke-width="5" stroke-linecap="round"/><path d="M36 33q-5-6 0-11t0-9M53 33q-5-6 0-11t0-9" stroke="${I}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M29 47v10" stroke="${k}" stroke-width="3" stroke-linecap="round"/>`,
  guitar: (k) => `<g transform="rotate(40 50 50)"><path d="M46 6h8v40h-8z" fill="${I}"/><path d="M43 3h14v11H43z" fill="${I}"/><path d="M50 40q17 0 14 13-2 6 3 11 8 9 0 20-7 8-17 8t-17-8q-8-11 0-20 5-5 3-11-3-13 14-13z" fill="${I}"/><circle cx="50" cy="62" r="7" fill="${k}"/><path d="M42 79h16" stroke="${k}" stroke-width="3.5"/></g>`,
  plane: (k) => `<path d="M84 17q5 5-2 13L67 44l8 34-7 6-15-28-15 14 2 11-6 5-7-15-15-7 5-6 11 2 14-15-28-15 6-7 34 8 14-15q8-7 13-3z" fill="${I}"/><path d="M73 24l4 4" stroke="${k}" stroke-width="3.5" stroke-linecap="round"/>`,
  camera: (k) => `<path d="M14 36q0-5 5-5h14l5-9h24l5 9h14q5 0 5 5v35q0 5-5 5H19q-5 0-5-5z" fill="${I}"/><circle cx="50" cy="53" r="16" fill="${k}"/><circle cx="50" cy="53" r="9.5" fill="${I}"/><circle cx="76" cy="40" r="3" fill="${k}"/>`,
  knight: (k) => `<path d="M35 72q-2-17 13-29-8 3-12 9l-9-3q-1-9 7-17l4-15 9 7q23 0 25 27 1 11-3 21z" fill="${I}"/><path d="M27 76h47v8H27z" fill="${I}"/><circle cx="45" cy="33" r="3.2" fill="${k}"/><path d="M59 33q7 10 5 27" stroke="${k}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  cat: (k) => `<path d="M38 13l8 7h8l8-7 1 17q2 9-5 13 13 11 13 30v10H30V73q0-19 12-30-7-4-5-13z" fill="${I}"/><path d="M71 80q15-3 13-19-1-9-7-7" stroke="${I}" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="45" cy="30" r="2.4" fill="${k}"/><circle cx="55" cy="30" r="2.4" fill="${k}"/><path d="M50 66v17" stroke="${k}" stroke-width="3"/>`,
  tree: (k) => `<path d="M50 12l18 23h-9l16 20H63l15 18H22l15-18H25l16-20h-9z" fill="${I}"/><path d="M45 73h10v13H45z" fill="${I}"/><path d="M50 30v38" stroke="${k}" stroke-width="3"/>`,
};

const okUrl = (u) => (/^(\/(icon|stamp)\/[\w-]+(\?v=\d+)?|data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+)$/.test(u) ? u : '');

// 丸いアイコン。写真でも絵柄でも同じ大きさの正方形に収まる。
export function iconHtml(icon, label = '') {
  const a11y = label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"';
  if (icon?.kind === 'photo') return `<img class="ico" src="${okUrl(icon.url)}" alt="${esc(label)}" draggable="false">`;
  const back = esc(icon?.back ?? '#a8281f');
  return `<svg class="ico" viewBox="0 0 100 100" ${a11y}><rect width="100" height="100" fill="${back}"/><circle cx="50" cy="50" r="45" fill="none" stroke="#f6ecd6" stroke-opacity=".55" stroke-width="1.6"/><g transform="translate(11 11) scale(.78)">${(DRAW[icon?.face] ?? DRAW.hat)(back)}</g></svg>`;
}

// 絵柄のスタンプはゴム印、画像のスタンプは写真の札として見せる。
export function stampHtml(s) {
  if (s.icon?.kind === 'photo') return `<span class="stamp pic">${iconHtml(s.icon)}<b>${esc(s.label)}</b></span>`;
  const c = esc(s.icon?.back ?? '#a8281f');
  return `<span class="stamp seal" style="--s:${c}"><svg viewBox="0 0 100 100" aria-hidden="true"><g style="--x:0">${(DRAW[s.icon?.face] ?? DRAW.hat)('#fbf6ea').replaceAll(I, c)}</g></svg><b>${esc(s.label)}</b></span>`;
}

const NOTES = [[500, '#8e3b33', '#f0d9cf'], [100, '#3c5f86', '#d8e2ea'], [50, '#3f6b4c', '#d9e6d6'], [10, '#7a6234', '#eee3c6']];
export function noteHtml(v) {
  const [, c, p] = NOTES.find((n) => n[0] === v);
  const wave = Array.from({ length: 5 }, (_, i) => `<ellipse cx="80" cy="37" rx="${20 + i * 3}" ry="${11 + i * 3.4}" transform="rotate(${i * 36} 80 37)" fill="none" stroke="${c}" stroke-width=".7" opacity=".7"/>`).join('');
  return `<svg class="note" viewBox="0 0 160 74" aria-hidden="true"><rect x=".5" y=".5" width="159" height="73" rx="2" fill="${p}" stroke="${c}" stroke-opacity=".5"/><rect x="6" y="6" width="148" height="62" fill="none" stroke="${c}" stroke-width="2.4"/><rect x="10" y="10" width="140" height="54" fill="none" stroke="${c}" stroke-width=".8"/>${wave}<text x="80" y="47" text-anchor="middle" font-size="28" font-weight="800" fill="${c}" stroke="${p}" stroke-width="4" paint-order="stroke">${v}</text><text x="18" y="25" font-size="12" font-weight="800" fill="${c}">${v}</text><text x="142" y="58" text-anchor="end" font-size="12" font-weight="800" fill="${c}">${v}</text><text x="142" y="24" text-anchor="end" font-size="8.5" font-weight="700" fill="${c}">万円</text><text x="18" y="58" font-size="8.5" font-weight="700" fill="${c}">万円</text></svg>`;
}
// 金額をお札の束で見せる(多いときは大きい札から5枚まで)
export function notesHtml(n) {
  let left = Math.abs(n); const list = [];
  for (const [v] of NOTES) while (left >= v && list.length < 5) { list.push(v); left -= v; }
  if (!list.length) list.push(10);
  const mid = (list.length - 1) / 2;
  return `<div class="notes${n < 0 ? ' paid' : ''}">${list.map((v, i) => `<i style="transform:translateX(-50%) translateX(${(i - mid) * 20}px) rotate(${(i - mid) * 7}deg)">${noteHtml(v)}</i>`).join('')}</div>`;
}

const SEG = ['#c8281e', '#e2701a', '#e9b41c', '#7da32c', '#2c8646', '#1f8f94', '#2468b0', '#3f469c', '#7a3f97', '#bf3a74'];
const pt = (r, deg) => { const t = ((deg - 90) * Math.PI) / 180; return [(100 + r * Math.cos(t)).toFixed(2), (100 + r * Math.sin(t)).toFixed(2)]; };
let wheels = 0;
// 樹脂の台座に載った回転盤。.disc だけが回り、光と影は動かない。
export function wheelHtml() {
  wheels += 1;
  const id = `w${wheels}`;
  const segs = SEG.map((c, i) => {
    const a = i * 36;
    return `<path d="M100 100L${pt(78, a - 18).join(' ')}A78 78 0 0 1 ${pt(78, a + 18).join(' ')}z" fill="${c}" stroke="#fbf6ea" stroke-width="1.4"/>
      <text transform="rotate(${a} 100 100)" x="100" y="47" text-anchor="middle" font-size="24" font-weight="800" fill="#fffaf0" stroke="#1d130c" stroke-opacity=".35" stroke-width="1.6" paint-order="stroke">${i + 1}</text>`;
  }).join('');
  const pegs = SEG.map((_, i) => { const [x, y] = pt(73, i * 36 + 18); return `<circle cx="${x}" cy="${y}" r="3.3" fill="#fffaf0" stroke="#1d130c" stroke-opacity=".4" stroke-width=".8"/>`; }).join('');
  return `<svg class="wheel" viewBox="0 0 200 212" aria-hidden="true"><defs>
      <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#cfc3a8"/></linearGradient>
      <radialGradient id="${id}s" cx=".34" cy=".26" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></radialGradient>
      <radialGradient id="${id}k" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#b9ac90"/></radialGradient></defs>
    <circle cx="103" cy="110" r="97" fill="#000" opacity=".38"/><circle cx="100" cy="104" r="97" fill="#a4967a"/><circle cx="100" cy="100" r="97" fill="url(#${id}b)"/>
    <circle cx="100" cy="100" r="84" fill="#1d130c" opacity=".55"/>
    <g class="disc"><circle cx="100" cy="100" r="80" fill="#fbf6ea"/>${segs}${pegs}<circle cx="100" cy="100" r="24" fill="#fbf6ea"/></g>
    <circle cx="100" cy="100" r="80" fill="url(#${id}s)" pointer-events="none"/>
    <circle cx="102" cy="104" r="20" fill="#000" opacity=".3"/><circle cx="100" cy="100" r="19" fill="url(#${id}k)"/>
    <g class="disc grip"><rect x="96" y="84" width="8" height="32" rx="4" fill="#d9cdb3" stroke="#8f8165" stroke-width=".8"/></g>
    <path d="M90 2h20l-3 22-7 14-7-14z" transform="translate(2 3)" fill="#000" opacity=".35"/><path d="M90 2h20l-3 22-7 14-7-14z" fill="#b3261e" stroke="#fffaf0" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
}
