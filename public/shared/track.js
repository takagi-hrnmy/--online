// 盤面の道の形を決める。左下の隅から出発し、盤のふちを左回りにめぐって内側へ入っていく1本の線を引き、
// その上にマスを等間隔に置く。分かれ道では、線の両側に2本の道が並ぶ。

export const TILE_W = 108; export const TILE_H = 84;
export const STOP_W = 118; // 必ず止まるマスの幅
export const tileW = (s) => (s.stop ? STOP_W : TILE_W);

const PITCH = 154; // 道にそったマスの間隔
const SIDE = 106; // 分かれ道で、中心の線から左右へ離れる距離
const RAMP = 176; // 二手に分かれきるまでの長さ
const R = 205; // 曲がり角の丸み
const WAVE = 30; // 道のうねりの幅
const STEP = 8; // 線を点に分ける細かさ
const EDGE = SIDE + 116; // 盤のふちから道まで

const smooth = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;

// 幅 w、高さ h の範囲を、間隔 gap で内側へ巻いていく線。点は [x, y, 向きx, 向きy, 始点からの長さ]
function spiral(w, h, gap) {
  const dirs = [[1, 0], [0, -1], [-1, 0], [0, 1]];
  const raw = []; let x = 0; let y = h;
  for (let leg = 0; ; leg += 1) {
    const [dx, dy] = dirs[leg % 4];
    const len = leg % 2 ? h - gap * ((leg - 1) / 2) : w - gap * Math.max(0, leg / 2 - 1);
    if (len < R * 2) break;
    const from = leg ? R : 0; const flat = len - from - R;
    const waves = Math.max(1, Math.round(flat / 330));
    for (let s = 0; s < flat; s += STEP) { // まっすぐな部分をゆるくうねらせる
      const off = flat < 200 ? 0 : WAVE * Math.sin((Math.PI * waves * s) / flat) * smooth(s / 130) * smooth((flat - s) / 130);
      raw.push([x + dx * (from + s) + dy * off, y + dy * (from + s) - dx * off]);
    }
    const [ex, ey] = dirs[(leg + 1) % 4];
    const cx = x + dx * (len - R); const cy = y + dy * (len - R);
    for (let a = 0; a < Math.PI / 2; a += STEP / R) raw.push([cx + dx * R * Math.sin(a) + ex * R * (1 - Math.cos(a)), cy + dy * R * Math.sin(a) + ey * R * (1 - Math.cos(a))]);
    x += dx * len; y += dy * len;
  }
  let at = 0;
  return raw.map((p, i) => {
    if (i) at += Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]);
    const a = raw[Math.max(0, i - 1)]; const b = raw[Math.min(raw.length - 1, i + 1)]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0], p[1], (b[0] - a[0]) / d, (b[1] - a[1]) / d, at];
  });
}

const pointAt = (line, s) => {
  let i = Math.min(line.length - 2, Math.max(0, Math.floor(s / (line.at(-1)[4] / (line.length - 1)))));
  while (i > 0 && line[i][4] > s) i -= 1;
  while (i < line.length - 2 && line[i + 1][4] < s) i += 1;
  const a = line[i]; const b = line[i + 1]; const t = Math.min(1, Math.max(0, (s - a[4]) / (b[4] - a[4] || 1)));
  return a.map((v, k) => lerp(v, b[k], t));
};

// 線の s0〜s1 を、横へ off(s) だけずらした点の列。最後の値は線の上の長さ
function strip(line, s0, s1, off = () => 0) {
  const n = Math.max(1, Math.round((s1 - s0) / 12)); const out = [];
  for (let i = 0; i <= n; i += 1) { const s = lerp(s0, s1, i / n); const p = pointAt(line, s); const o = off(s); out.push([p[0] + p[3] * o, p[1] - p[2] * o, s]); }
  return out;
}

// steps: [{ one: マス }] か [{ two: [マスの列, マスの列] }] を順に線の上へ置く。長さが足りなければ null
function place(line, steps) {
  const total = line.at(-1)[4];
  const at = []; const roads = [];
  let s = 0; let tails = []; // tails: 次のマスへつなぐ道の終わり { id, pts }
  const put = (id, p) => { at[id] = [p[0], p[1]]; };
  for (const st of steps) {
    if (st.one !== undefined) {
      if (tails.length) s += PITCH;
      if (s > total) return null;
      put(st.one, pointAt(line, s));
      for (const t of tails) roads.push({ from: t.id, to: st.one, pts: [...t.pts, ...strip(line, t.s, s)].map(([x, y]) => [x, y]) });
      tails = [{ id: st.one, s, pts: [] }];
      continue;
    }
    // 分かれ道: 長いほうの列がゆったり入る長さをとる
    const fork = tails[0]; const s0 = s; const from = s0 + RAMP;
    const n = Math.max(st.two[0].length, st.two[1].length);
    let span = (n - 1) * PITCH; let lanes;
    for (;;) {
      const to = from + span; const end = to + RAMP - PITCH * 0.5;
      if (end > total) return null;
      lanes = [1, -1].map((side) => strip(line, s0, end, (v) => side * SIDE * Math.min(smooth((v - s0) / RAMP), smooth((to + RAMP - v) / RAMP))));
      const ok = lanes.every((pts, k) => {
        const inner = pts.filter((p) => p[2] >= from && p[2] <= to);
        const len = inner.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - inner[i - 1][0], p[1] - inner[i - 1][1]) : 0), 0);
        return st.two[k].length < 2 || len / (st.two[k].length - 1) >= PITCH;
      });
      if (ok) { s = end; break; }
      span += 24;
    }
    const to = from + span;
    tails = lanes.map((pts, k) => {
      const ids = st.two[k];
      const sum = [0]; pts.forEach((p, i) => { if (i) sum.push(sum[i - 1] + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])); });
      const near = (v) => pts.reduce((best, p, i) => (Math.abs(p[2] - v) < Math.abs(pts[best][2] - v) ? i : best), 0);
      const a = near(from); const b = near(to);
      let last = 0; let prev = fork.id;
      ids.forEach((id, j) => {
        const goal = lerp(sum[a], sum[b], ids.length > 1 ? j / (ids.length - 1) : 0.5);
        const i = sum.findIndex((v) => v >= goal - 0.01);
        put(id, pts[i]);
        roads.push({ from: prev, to: id, pts: pts.slice(last, i + 1).map(([x, y]) => [x, y]) });
        prev = id; last = i;
      });
      return { id: prev, s, pts: pts.slice(last) };
    });
    s -= PITCH * 0.5;
  }
  return { at, roads };
}

// マスどうしが重ならず、すき間があるか
function clear(at, spaces) {
  for (let i = 0; i < at.length; i += 1) for (let j = 0; j < i; j += 1) {
    if (Math.abs(at[i][0] - at[j][0]) < (tileW(spaces[i]) + tileW(spaces[j])) / 2 + 10 && Math.abs(at[i][1] - at[j][1]) < TILE_H + 10) return false;
  }
  return true;
}

export function layTrack(steps, spaces) {
  let got; let w; let h;
  // 入る大きさのうち、マスが重ならない最小の盤を選ぶ。見つからなければ巻きの間隔を広げる
  search: for (let gap = 400; gap <= 700; gap += 60) {
    let tries = 0;
    for (w = 560; tries < 12; w += 40) {
      h = Math.round(w * 1.08);
      got = place(spiral(w, h, gap), steps);
      if (!got) continue;
      if (clear(got.at, spaces)) break search;
      tries += 1;
    }
    w -= 40;
  }
  const move = ([x, y]) => [Math.round(x + EDGE), Math.round(y + EDGE)];
  return { width: w + EDGE * 2, height: h + EDGE * 2, at: got.at.map(move), roads: got.roads.map((r) => ({ ...r, pts: r.pts.map(move) })) };
}
