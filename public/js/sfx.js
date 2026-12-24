// 音。効果音もBGMも、録音を使わずその場で合成する。音量は端末に保存する。
import { renderBgm } from './bgm.js';

const KEY = 'jd-audio';
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const vol = { bgm: 40, sfx: 80 };
try {
  if (read('jd-mute') === '1') { vol.bgm = 0; vol.sfx = 0; } // 以前の「音なし」を引きつぐ
  const v = JSON.parse(read(KEY) ?? '{}');
  for (const k of ['bgm', 'sfx']) if (Number.isFinite(v[k])) vol[k] = Math.min(100, Math.max(0, v[k]));
} catch { /* はじめの音量を使う */ }

let ctx = null; let out = null; let tune = null; let making = false;
const level = (k) => (vol[k] / 100) ** 2 * (k === 'sfx' ? 1.55 : 0.9);
export const volume = (k) => vol[k];
export function setVolume(k, v) {
  vol[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(vol)); } catch { /* 保存できない環境 */ }
  if (out) out[k].gain.setTargetAtTime(level(k), ctx.currentTime, 0.03);
  if (k === 'bgm') music();
}

// BGMは1度だけ合成して、くり返し流す。音量0なら作らない
async function music() {
  if (!ctx || tune || making || !vol.bgm) return;
  making = true;
  try {
    const buffer = await renderBgm();
    tune = ctx.createBufferSource(); tune.buffer = buffer; tune.loop = true;
    tune.connect(out.bgm); tune.start();
  } catch { /* BGMなしで続ける */ }
  making = false;
}

// ブラウザは、最初の操作があるまで音を鳴らさない。iPhoneでは指を離したときに許可される
function wake() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      out = {};
      for (const k of ['bgm', 'sfx']) { out[k] = ctx.createGain(); out[k].gain.value = level(k); out[k].connect(ctx.destination); }
      music();
    }
    if (ctx.state !== 'running') ctx.resume();
  } catch { /* 音なしで続ける */ }
}
for (const t of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(t, wake, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) ctx?.suspend(); else ctx?.resume(); });

function tone(f, at, len, type = 'triangle', v = 0.12) {
  if (!vol.sfx || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + at; const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(out.sfx); o.start(t); o.stop(t + len);
}
const seq = (fs, gap, len, type, v) => fs.forEach((f, i) => tone(f, i * gap, len, type, v));
export const sfx = {
  step: () => tone(520, 0, 0.08, 'triangle', 0.08),
  spin: () => { for (let i = 0; i < 22; i += 1) tone(900, (i / 22) ** 2 * 1.75, 0.03, 'square', 0.03); },
  crank: () => { for (let i = 0; i < 9; i += 1) tone(i % 2 ? 210 : 260, i * 0.11, 0.05, 'square', 0.05); seq([420, 300, 240], 0.09, 0.12); tone(180, 1.2, 0.14, 'triangle', 0.16); },
  gain: () => seq([660, 880, 1100], 0.07, 0.18),
  loss: () => seq([330, 262, 208], 0.11, 0.22),
  card: () => seq([740, 990], 0.08, 0.15),
  turn: () => seq([784, 1047], 0.12, 0.25),
  chat: () => tone(1200, 0, 0.09, 'sine', 0.06),
  fanfare: () => seq([523, 659, 784, 1047, 784, 1047], 0.14, 0.35, 'triangle', 0.14),
};
