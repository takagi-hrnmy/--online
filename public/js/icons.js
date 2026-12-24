// ユーザーアイコン、スタンプ、お札、ルーレットのSVG。
import { frameHtml } from './wear-art.js';
import { HOUSES, ITEMS, JOBS, RULES, TREASURES, usd } from '../shared/catalog.js';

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
// 職業カードとお宝カードだけで使う図柄
const MORE = {
  bag: (k) => `<path d="M12 36h76v44H12z" fill="${I}"/><path d="M36 35v-9h28v9" fill="none" stroke="${I}" stroke-width="7"/><path d="M12 56h76" stroke="${k}" stroke-width="3"/><path d="M44 51h12v10H44z" fill="${k}"/>`,
  cross: (k) => `<path d="M38 14h24v24h24v24H62v24H38V62H14V38h24z" fill="${I}"/><path d="M26 50h12l6-13 9 27 7-14h14" fill="none" stroke="${k}" stroke-width="4" stroke-linejoin="round"/>`,
  scale: () => `<path d="M47 16h6v58h-6zM30 74h40v8H30z" fill="${I}"/><path d="M16 28h68" stroke="${I}" stroke-width="5"/><path d="M8 56 22 30l14 26zM64 56l14-26 14 26z" fill="none" stroke="${I}" stroke-width="3"/><path d="M6 56h32q-3 13-16 13T6 56zM62 56h32q-3 13-16 13T62 56z" fill="${I}"/>`,
  ruler: (k) => `<path d="M16 84V18l66 66z" fill="${I}"/><path d="M30 70V52l18 18z" fill="${k}"/><path d="M16 34h7M16 46h7M16 58h7" stroke="${k}" stroke-width="3"/><path d="M58 14l8-4 18 38-3 9-8-5z" fill="${I}"/>`,
  flask: (k) => `<path d="M38 12h24v7h-4v22l24 37q3 8-6 9H24q-9-1-6-9l24-37V19h-4z" fill="${I}"/><path d="M34 60h32l12 19H22z" fill="${k}"/><circle cx="45" cy="70" r="4" fill="${I}"/><circle cx="58" cy="66" r="3" fill="${I}"/>`,
  chef: (k) => `<path d="M27 58Q10 54 13 38q4-13 19-11 5-14 18-14t18 14q15-2 19 11 3 16-14 20l-2 24H29z" fill="${I}"/><path d="M29 71h42M40 45l2 17M60 45l-2 17" stroke="${k}" stroke-width="3.4" stroke-linecap="round"/>`,
  scissors: () => `<circle cx="28" cy="74" r="12" fill="none" stroke="${I}" stroke-width="7"/><circle cx="72" cy="74" r="12" fill="none" stroke="${I}" stroke-width="7"/><path d="M33 63 66 12q6 10 0 20L41 68zM67 63 34 12q-6 10 0 20l25 36z" fill="${I}"/>`,
  pen: (k) => `<path d="M50 88 30 46l10-32h20l10 32z" fill="${I}"/><path d="M50 84V54" stroke="${k}" stroke-width="3"/><circle cx="50" cy="50" r="5.5" fill="${k}"/><path d="M38 20h24" stroke="${k}" stroke-width="3"/>`,
  star: () => `<path d="M50 10l12 27 29 3-22 19 7 29-26-15-26 15 7-29L9 40l29-3z" fill="${I}"/>`,
  pad: (k) => `<path d="M28 30h44q15 0 18 22 3 24-8 26-8 0-16-15H34Q26 78 18 78 7 76 10 52q3-22 18-22z" fill="${I}"/><path d="M27 48h16M35 40v16" stroke="${k}" stroke-width="5"/><circle cx="62" cy="52" r="4" fill="${k}"/><circle cx="73" cy="44" r="4" fill="${k}"/>`,
  gem: (k) => `<path d="M28 20h44l18 22-40 44L10 42z" fill="${I}"/><path d="M10 42h80M36 42l14 44 14-44-14-22z" fill="none" stroke="${k}" stroke-width="3" stroke-linejoin="round"/>`,
  scroll: (k) => `<path d="M20 18h60q-6 8 0 16v48H20q6-8 0-16z" fill="${I}"/><path d="M32 68q8-22 20-16t16-20" fill="none" stroke="${k}" stroke-width="3.4" stroke-dasharray="6 5"/><path d="M62 24l11 11M73 24 62 35" stroke="${k}" stroke-width="4"/>`,
  home: (k) => `<path d="M50 14 90 48H78v36H22V48H10z" fill="${I}"/><path d="M42 84V60h16v24z" fill="${k}"/>`,
  ticket: (k) => `<path d="M12 30h76v13q-8 7 0 14v13H12V57q8-7 0-14z" fill="${I}"/><path d="M36 34v32" stroke="${k}" stroke-width="3" stroke-dasharray="4 4"/><path d="M46 44h28M46 56h20" stroke="${k}" stroke-width="4"/>`,
};
const emblem = (id, back) => `<svg viewBox="0 0 100 100" aria-hidden="true">${(DRAW[id] ?? MORE[id] ?? DRAW.hat)(back)}</svg>`;

// 手元に持つカード。show = {kind, id, up}
export function playCard(show) {
  let c; let head; let art; let name; let foot;
  if (show.kind === 'job') {
    const j = JOBS.find((x) => x.id === show.id); const now = show.up >= 0 ? j.ups[show.up] : j;
    c = show.up >= 0 ? '#8a6210' : '#1d4f8c'; head = '職業'; art = j.emblem; name = now.name;
    foot = `<strong>${usd(now.salary)}</strong><small>${show.up >= 0 ? 'ランクアップ済み' : `${j.from}〜10で昇進`}</small>`;
  } else if (show.kind === 'treasure') {
    const t = TREASURES.find((x) => x.id === show.id);
    c = '#64407f'; head = 'お宝'; art = t.emblem; name = t.name; foot = `<strong>${usd(t.value)}</strong><small>${esc(t.text)}</small>`;
  } else if (show.kind === 'house') {
    const h = HOUSES.find((x) => x.id === show.id);
    c = '#a8281f'; head = '家の権利書'; art = 'home'; name = h.name; foot = `<strong>${usd(h.cost * RULES.houseRate)}</strong><small>終了時の売値</small>`;
  } else {
    const t = ITEMS[show.id];
    c = '#2c6e49'; head = 'カード'; art = 'ticket'; name = t.name; foot = `<small>${esc(t.desc)}</small>`;
  }
  return `<div class="pcard" style="--k:${c}"><header>${head}</header><div class="art">${emblem(art, c)}</div><b>${esc(name)}</b><footer>${foot}</footer></div>`;
}

const okUrl = (u) => (/^(\/(icon|stamp)\/[\w-]+(\?v=\d+)?|data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+)$/.test(u) ? u : '');

// 丸いアイコン。写真でも絵柄でも同じ大きさの正方形に収まる。フレームは少し外へはみ出す。
export function iconHtml(icon, label = '') {
  if (icon?.frame) return `<span class="ico framed">${iconHtml({ ...icon, frame: null }, label)}${frameHtml(icon.frame)}</span>`;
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

const NOTES = [[100000, '#7a5a12', '#f0e2b8'], [50000, '#6a4284', '#e6d9ea'], [20000, '#8e3b33', '#f0d9cf'], [10000, '#3c5f86', '#d8e2ea'], [5000, '#3f6b4c', '#d9e6d6'], [1000, '#5f5a50', '#e8e4d8']];
export function noteHtml(v) {
  const [, c, p] = NOTES.find((n) => n[0] === v);
  const wave = Array.from({ length: 5 }, (_, i) => `<ellipse cx="80" cy="37" rx="${20 + i * 3}" ry="${11 + i * 3.4}" transform="rotate(${i * 36} 80 37)" fill="none" stroke="${c}" stroke-width=".7" opacity=".7"/>`).join('');
  return `<svg class="note" viewBox="0 0 160 74" aria-hidden="true"><rect x=".5" y=".5" width="159" height="73" rx="2" fill="${p}" stroke="${c}" stroke-opacity=".5"/><rect x="6" y="6" width="148" height="62" fill="none" stroke="${c}" stroke-width="2.4"/><rect x="10" y="10" width="140" height="54" fill="none" stroke="${c}" stroke-width=".8"/>${wave}<text x="80" y="47" text-anchor="middle" font-size="${v >= 100000 ? 23 : 26}" font-weight="800" fill="${c}" stroke="${p}" stroke-width="4" paint-order="stroke">${usd(v)}</text><text x="15" y="22" font-size="10" font-weight="800" fill="${c}">${v / 1000}K</text><text x="145" y="60" text-anchor="end" font-size="10" font-weight="800" fill="${c}">${v / 1000}K</text></svg>`;
}
// 金額をお札の束で見せる(多いときは大きい札から5枚まで)
export function notesHtml(n) {
  let left = Math.abs(n); const list = [];
  for (const [v] of NOTES) while (left >= v && list.length < 5) { list.push(v); left -= v; }
  if (!list.length) list.push(1000);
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
