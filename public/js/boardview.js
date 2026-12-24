// 盤面の描画。地面・道・マスは1枚のSVG、コマはその上に重ねたHTML要素。
import { BANNER, buildBoard, MAP_W, TYPES } from '../shared/map.js';
import { COLORS, esc, iconHtml } from './icons.js';

export const TILE = {
  start: ['#2fa84f', '出'], goal: ['#e8352e', '終'], route: ['#e8352e', '分'],
  pay: ['#2fa84f'], item: ['#8a4fd3'], memory: ['#ee5a9b'], duel: ['#e4572e'], child: ['#ff7fa8'], lot: ['#f59a0c'],
  gift: ['#0fa5a5'], go: ['#1fa3c9'], first: ['#c79200'], luck: ['#f0672a'], warp: ['#3d3a66'], skip: ['#6d6a86'], tax: ['#7a5230'], job: ['#e8352e'], home: ['#e8352e'], house: ['#e8352e'],
};
export const tileColor = (s) => (s.type === 'money' ? (s.amount < 0 ? '#d8452f' : '#1f7fe0') : TILE[s.type][0]);
export const signed = (n) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`);
export function tileMark(s) {
  if (s.type === 'money') return signed(s.amount);
  if (s.type === 'gift') return `皆${signed(s.amount)}`;
  if (s.type === 'go') return s.amount > 0 ? `${s.amount}すすむ` : `${-s.amount}もどる`;
  if (s.type === 'first') return `先着${s.amount}`;
  if (s.type === 'luck') return `運±${s.amount}`;
  return { start: 'スタート', goal: 'ゴール', pay: '給料日', item: 'カード', memory: '思い出', duel: '対決', child: '家族', lot: 'くじ', warp: 'トンネル', skip: '1回休み', tax: '税金', job: '就職', home: '暮らし', house: '住まい', route: 'わかれ道' }[s.type] ?? TYPES[s.type].name;
}

const LAND = {
  dawn: { sky: ['#ffd3a8', '#ffeec9'], land: '#a9dc6b', far: '#8fcf6d', tree: '#4fa84a', road: '#fff7e3', ink: '#2b2440' },
  noon: { sky: ['#3fb6f2', '#bdeaff'], land: '#6cc954', far: '#52b34a', tree: '#2c8f45', road: '#fff7e3', ink: '#2b2440' },
  dusk: { sky: ['#ff7a59', '#ffcf6b'], land: '#f3b552', far: '#e08a45', tree: '#b9562f', road: '#fff2d8', ink: '#2b2440' },
  night: { sky: ['#1c2261', '#4a4fa8'], land: '#34509a', far: '#2a3f82', tree: '#1f7a78', road: '#e9ecff', ink: '#ffffff' },
};

const tree = (x, y, c, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="3" cy="17" rx="15" ry="4" fill="#1b1533" opacity=".15"/><rect x="-3" y="4" width="6" height="13" fill="#8a5a34"/><circle cy="-4" r="14" fill="${c}"/><path d="M0-18a14 14 0 0 1 0 28 18 18 0 0 0 0-28z" fill="#1b1533" opacity=".14"/></g>`;
const cloud = (x, y, k = 1, o = 0.95) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-30 10a11 11 0 0 1 4-21 16 16 0 0 1 30-5 13 13 0 0 1 22 10 9 9 0 0 1 2 16z" fill="#fff" opacity="${o}"/>`;
const home = (x, y, wall, roof, w = 44) => `<g transform="translate(${x} ${y})"><path d="M0 0h${w}v-28H0z" fill="${wall}"/><path d="M${w * 0.62} 0h${w * 0.38}v-28h-${w * 0.38}z" fill="#1b1533" opacity=".12"/><path d="M-6-26 ${w / 2}-50 ${w + 6}-26z" fill="${roof}"/><path d="M8 0v-16h11V0z" fill="#7a4a2a"/><path d="M${w - 17}-20h10v10h-10z" fill="#bfeaff"/></g>`;
const tower = (x, y, w, h, c, lit = '#fff3b0') => {
  let win = '';
  for (let r = 0; r < Math.floor((h - 14) / 16); r += 1) for (let k = 0; k < Math.floor((w - 8) / 12); k += 1) win += `M${x + 7 + k * 12} ${y - h + 9 + r * 16}h6v8h-6z`;
  return `<path d="M${x} ${y}v-${h}h${w}v${h}z" fill="${c}"/><path d="M${x + w * 0.7} ${y}v-${h}h${w * 0.3}v${h}z" fill="#1b1533" opacity=".13"/><path d="${win}" fill="${lit}"/>`;
};

const SCENE = {
  dawn: () => `<circle cx="306" cy="108" r="40" fill="#ff9d5c"/><circle cx="306" cy="108" r="54" fill="#ff9d5c" opacity=".25"/>${cloud(92, 48, 0.9)}${cloud(238, 34, 0.6, 0.8)}
    <path d="M0 150Q80 84 190 140T400 118v72H0z" fill="#c6e58b"/><path d="M0 166q110-44 220-8t180-12v44H0z" fill="#a9dc6b"/>
    <path d="M150 164v-44h100v44z" fill="#fff6e0"/><path d="M186 164v-66h28v66z" fill="#ffe9bd"/><path d="M180 100l20-20 20 20z" fill="#e8352e"/><path d="M144 122h36l-4-10h-26zM220 122h36l-6-10h-26z" fill="#c9252b"/><circle cx="200" cy="112" r="7" fill="#fff" stroke="#2b2440" stroke-width="2"/><path d="M200 112v-4M200 112h3" stroke="#2b2440" stroke-width="1.6"/><path d="M158 130h9v11h-9zM171 130h9v11h-9zM221 130h9v11h-9zM234 130h9v11h-9z" fill="#7fd3f7"/><path d="M194 164v-16h12v16z" fill="#7a4a2a"/>
    ${tree(122, 152, '#ffa9c4', 1.1)}${tree(278, 154, '#ffa9c4', 1.2)}${tree(40, 160, '#ffb9cf', 1)}${tree(366, 160, '#ffa9c4', 0.9)}`,
  noon: () => `<circle cx="70" cy="46" r="24" fill="#ffe14a"/>${cloud(170, 40, 1)}${cloud(330, 60, 0.8)}
    <path d="M0 160Q60 120 130 146T400 130v60H0z" fill="#8fdc72"/>
    ${tower(112, 164, 40, 84, '#ff8f1f')}${tower(156, 164, 34, 110, '#1f7fe0')}${tower(194, 164, 44, 70, '#ee5a9b')}${tower(242, 164, 32, 98, '#ffd21f', '#fff')}${home(48, 166, '#fff6e0', '#2fa84f')}${home(292, 166, '#fff', '#e8352e', 50)}
    <path d="M0 162h400v28H0z" fill="#6cc954"/>${tree(28, 158, '#2c8f45')}${tree(372, 158, '#2c8f45', 1.1)}`,
  dusk: () => `<circle cx="200" cy="112" r="44" fill="#fff0a8"/><circle cx="200" cy="112" r="62" fill="#fff0a8" opacity=".3"/>${cloud(74, 50, 0.9, 0.6)}${cloud(334, 40, 0.7, 0.6)}
    <path d="M0 112h400v50H0z" fill="#e2566a"/><path d="M168 118h64M156 128h88M172 138h56M184 148h32" stroke="#fff0a8" stroke-width="4" stroke-linecap="round"/>
    <path d="M286 122h48l-8 14h-32z" fill="#fff"/><path d="M308 120V84l24 32z" fill="#ffd21f"/><path d="M304 120V92l-14 24z" fill="#fff"/>
    <path d="M0 156q70-22 150-4t250-4v42H0z" fill="#f3b552"/><path d="M60 166c2-30-2-46-8-60" stroke="#8a4a2c" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M52 106q-24-14-38 4 20-4 38-4zM52 106q24-18 42 0-22-6-42 0zM52 106q-8-24 10-32 2 18-10 32zM52 106q-26 6-26 24 14-16 26-24z" fill="#b9562f"/>`,
  night: () => `<g fill="#fff">${[[30, 30, 1.6], [70, 62, 1.2], [110, 24, 2], [160, 50, 1.3], [206, 22, 1.6], [250, 64, 1.2], [352, 30, 1.8], [380, 74, 1.2], [140, 86, 1.1], [44, 92, 1.4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><path d="M318 32a30 30 0 1 0 18 52 34 34 0 0 1-18-52z" fill="#ffe98a"/>
    <path d="M0 158 70 96l44 38 60-58 72 74 50-40 104 54v26H0z" fill="#3a479c"/><path d="M174 76l-20 20 14 4 8-6 10 8 8-6z" fill="#dfe6ff"/><path d="M0 164q120-20 220-4t180-6v36H0z" fill="#34509a"/>
    ${home(150, 172, '#ffe9bd', '#8a4fd3', 54)}${tree(130, 164, '#1f7a78', 1.1)}${tree(232, 166, '#1f7a78', 0.9)}${tree(262, 164, '#1f7a78', 1.2)}`,
};

// 全角12文字までの題名を1〜2行に分ける
function lines(t) {
  const c = [...t];
  if (c.length <= 7) return [t];
  const cut = Math.ceil(c.length / 2);
  return [c.slice(0, cut).join(''), c.slice(cut).join('')];
}

function tileSvg(s) {
  const big = s.stop || s.type === 'start';
  const w = big && s.x === MAP_W / 2 ? 132 : 88;
  const h = 80; const x = s.x - w / 2; const y = s.y - h / 2;
  const c = tileColor(s); const mark = tileMark(s);
  const t = lines(s.title);
  const size = mark.length > 5 ? 14 : mark.length > 4 ? 16 : 20;
  return `<g class="tile" data-space="${s.id}" tabindex="0" role="button" aria-label="${esc(`${mark} ${s.title}`)}">
    <rect x="${x + 2}" y="${y + 4}" width="${w}" height="${h}" rx="12" fill="#1b1533" opacity=".22"/>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${c}"/>
    <path d="M${x + 4} ${y + 36}h${w - 8}v${h - 48}a8 8 0 0 1-8 8h-${w - 24}a8 8 0 0 1-8-8z" fill="#fff"/>
    <text x="${s.x}" y="${y + 26}" text-anchor="middle" font-size="${size}" font-weight="900" fill="#fff">${esc(mark)}</text>
    ${t.map((l, i) => `<text x="${s.x}" y="${y + (t.length === 1 ? 60 : 53 + i * 15)}" text-anchor="middle" font-size="12" font-weight="800" fill="#2b2440"${[...l].length > 6 && w < 100 ? ` textLength="78" lengthAdjust="spacingAndGlyphs"` : ''}>${esc(l)}</text>`).join('')}</g>`;
}

function roadPath(a, b) {
  if (a.x === b.x || a.y === b.y) return `M${a.x} ${a.y}L${b.x} ${b.y}`;
  const my = b.y - 54;
  return `M${a.x} ${a.y}V${my - 12}Q${a.x} ${my} ${a.x + Math.sign(b.x - a.x) * 12} ${my}H${b.x - Math.sign(b.x - a.x) * 12}Q${b.x} ${my} ${b.x} ${my + 12}V${b.y}`;
}

export function boardSvg(board) {
  const { spaces, zones, height } = board;
  const ground = zones.map((z) => {
    const L = LAND[z.scene];
    const id = `sky${z.y0}`;
    return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${L.sky[0]}"/><stop offset="1" stop-color="${L.sky[1]}"/></linearGradient>
      <rect y="${z.y0 - 1}" width="400" height="${z.y1 - z.y0 + 2}" fill="${L.land}"/>
`;
  }).join('');
  // 風景は道の上に重ねる。道は景色の向こうへ消え、手前からまた現れる。
  const views = zones.map((z) => `<g transform="translate(0 ${z.y0 - TOP})"><rect width="400" height="${BANNER}" fill="url(#sky${z.y0})"/>${SCENE[z.scene]()}</g>`).join('');
  const zoneAt = (y) => zones.findLast((z) => y >= z.y0) ?? zones[0];
  let deco = '';
  for (let y = 60; y < height - 40; y += 54) {
    for (const x of [16, 103, 200, 297, 384]) {
      const z = zoneAt(y);
      if (y - z.y0 < 150 || z.y1 - y < 80) continue;
      if (spaces.some((s) => Math.abs(s.x - x) < 84 && Math.abs(s.y - y) < 70)) continue;
      if (((x * 7 + y * 13) % 5) < 2) continue;
      deco += tree(x, y, LAND[z.scene].tree, 0.9);
    }
  }
  const d = spaces.flatMap((s) => s.next.map((n) => roadPath(s, spaces[n]))).join('');
  const names = zones.map((z) => (z.name ? `<g transform="translate(200 ${z.y0 + 98})"><rect x="-84" y="-17" width="168" height="30" rx="15" fill="#fff"/><text y="4.5" text-anchor="middle" font-size="15" font-weight="900" fill="#2b2440">${esc(z.name)}</text></g>` : '')).join('');
  return `<svg viewBox="0 -${TOP} 400 ${height + TOP}" class="land" font-family="Jost,'Zen Kaku Gothic New','Hiragino Sans',sans-serif">${ground}${deco}
    <path d="${d}" fill="none" stroke="#1b1533" stroke-opacity=".2" stroke-width="42" stroke-linejoin="round" transform="translate(0 4)"/>
    <path d="${d}" fill="none" stroke="#5a5f78" stroke-width="40" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="9 8"/>${views}${names}${spaces.map(tileSvg).join('')}</svg>`;
}

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const TOP = 76; // 最初の風景を置くため、座標0より上に広げる高さ
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// スクロールできる盤面。players を渡すとコマを置く。
export class BoardView {
  constructor(el, map, onTile) {
    this.board = buildBoard(map);
    this.el = el;
    el.innerHTML = `<div class="sheet">${boardSvg(this.board)}<div class="pieces"></div></div>`;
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
    this.layer.innerHTML = players.map((p) => `<div class="piece${p.me ? ' me' : ''}" style="--c:${COLORS[p.color]}"><i>${iconHtml(p.icon, p.name)}</i><em>${esc(p.name)}</em></div>`).join('');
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
      el.style.top = `${((s.y + TOP + 2 + row * 20 - (n > 4 ? 10 : 0)) / h) * 100}%`;
      el.style.zIndex = Math.round(s.y) + row * 10 + (i === this.active ? 40 : 0);
      el.classList.toggle('small', n > 2);
      el.classList.toggle('left', s.x < 100); el.classList.toggle('right', s.x > 300);
    });
  }

  setActive(i) { this.active = i; this.pieces.forEach((el, k) => el.classList.toggle('active', k === i)); this.arrange(); }

  focus(id, now = false) {
    const s = this.board.spaces[id];
    const y = ((s.y + TOP) / MAP_W) * this.sheet.clientWidth - this.el.clientHeight * 0.48;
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
