// 効果音(その場で合成)。設定は端末に保存する。
let ctx = null;
const store = (v) => { try { if (v === undefined) return localStorage.getItem('jd-mute') === '1'; localStorage.setItem('jd-mute', v ? '1' : '0'); } catch { /* 保存できない環境 */ } return v; };
let muted = !!store();
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; store(muted); return muted; }
// iPhoneは最初の操作のときに音の準備をしないと鳴らない
addEventListener('pointerdown', () => {
  try { ctx ??= new AudioContext(); if (ctx.state !== 'running') ctx.resume(); } catch { /* 音なしで続ける */ }
});
function tone(f, at, len, type = 'triangle', vol = 0.12) {
  if (muted || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + at; const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
}
const seq = (fs, gap, len, type, vol) => fs.forEach((f, i) => tone(f, i * gap, len, type, vol));
export const sfx = {
  step: () => tone(520, 0, 0.08, 'triangle', 0.08),
  spin: () => { for (let i = 0; i < 22; i += 1) tone(900, (i / 22) ** 2 * 1.75, 0.03, 'square', 0.03); },
  gain: () => seq([660, 880, 1100], 0.07, 0.18),
  loss: () => seq([330, 262, 208], 0.11, 0.22),
  card: () => seq([740, 990], 0.08, 0.15),
  turn: () => seq([784, 1047], 0.12, 0.25),
  chat: () => tone(1200, 0, 0.09, 'sine', 0.06),
  fanfare: () => seq([523, 659, 784, 1047, 784, 1047], 0.14, 0.35, 'triangle', 0.14),
};
