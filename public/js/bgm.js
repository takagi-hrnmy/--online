// BGM。このゲームのために書いた、ゆったりしたボサノバ風の曲(32小節、約74秒)を譜面から合成する。
const BEAT = 60 / 104;
const RATE = 32000;

// 1小節ごとの伴奏。[低音, 和音の音...] を小節の中の拍で並べる。数は音の高さ(60がまん中のド)
const F = [41, 57, 60, 64, 67]; const Dm = [38, 57, 60, 65, 69]; const Gm = [43, 58, 62, 65, 69]; const C7 = [36, 58, 62, 64, 69];
const Am = [45, 55, 60, 64, 67]; const D7 = [38, 54, 60, 64, 69]; const Bb = [46, 57, 62, 65, 69]; const G7 = [43, 53, 59, 62, 69];
const A_CHORDS = [[F], [Dm], [Gm], [C7], [Am], [D7], [Gm, C7], [F]];
const B_CHORDS = [[Bb], [C7], [Am], [Dm], [Gm], [G7], [Gm], [C7]];

// 旋律。[拍, 高さ, 長さ]
const A = [
  [[0, 69, 1.5], [1.5, 72, 0.5], [2, 69, 1], [3, 67, 1]], [[0, 65, 1.5], [1.5, 69, 0.5], [2, 74, 2]],
  [[0, 70, 1.5], [1.5, 74, 0.5], [2, 72, 1], [3, 70, 1]], [[0, 67, 1.5], [1.5, 70, 0.5], [2, 64, 2]],
  [[0, 72, 1.5], [1.5, 76, 0.5], [2, 74, 1], [3, 72, 1]], [[0, 66, 1], [1, 69, 1], [2, 72, 2]],
  [[0, 70, 1], [1, 69, 0.5], [1.5, 67, 0.5], [2, 64, 1], [3, 67, 1]], [[0, 65, 3]],
];
const A2 = [...A.slice(0, 7), [[0, 65, 1.5], [2, 69, 0.5], [2.5, 72, 0.5], [3, 77, 1]]];
const B = [
  [[0, 74, 1.5], [1.5, 77, 0.5], [2, 74, 2]], [[0, 76, 1], [1, 74, 1], [2, 72, 2]],
  [[0, 72, 1.5], [1.5, 76, 0.5], [2, 72, 2]], [[0, 77, 1], [1, 76, 0.5], [1.5, 74, 0.5], [2, 69, 2]],
  [[0, 70, 1], [1, 74, 1], [2, 77, 1], [3, 74, 1]], [[0, 71, 1.5], [1.5, 74, 0.5], [2, 77, 2]],
  [[0, 77, 1], [1, 74, 1], [2, 72, 1], [3, 70, 1]], [[0, 67, 1], [1, 69, 0.5], [1.5, 70, 0.5], [2, 72, 2]],
];
const SONG = [[A, A_CHORDS], [A2, A_CHORDS], [B, B_CHORDS], [A, A_CHORDS]];

export async function renderBgm() {
  const bars = SONG.flatMap(([tune, chords]) => tune.map((line, i) => ({ line, chords: chords[i] })));
  const length = bars.length * 4 * BEAT; const tail = 2;
  const ctx = new OfflineAudioContext(1, Math.ceil((length + tail) * RATE), RATE);
  const master = ctx.createBiquadFilter(); master.type = 'lowpass'; master.frequency.value = 5200; master.connect(ctx.destination);
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const note = (type, f, t, len, v, attack = 0.006) => {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0006, t + len);
    o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.02);
  };
  const hiss = ctx.createBuffer(1, RATE / 4, RATE); const h = hiss.getChannelData(0);
  let seed = 7; for (let i = 0; i < h.length; i += 1) { seed = (seed * 16807) % 2147483647; h[i] = (seed / 1073741824 - 1) * Math.exp(-i / 900); }
  const high = ctx.createBiquadFilter(); high.type = 'highpass'; high.frequency.value = 3500; high.connect(master);

  bars.forEach(({ line, chords }, n) => {
    const t0 = n * 4 * BEAT; const at = (b) => t0 + b * BEAT;
    for (const [b, m, len] of line) { // 鉄琴のような旋律
      const d = Math.max(0.7, len * BEAT * 1.5);
      note('sine', hz(m), at(b), d, 0.2); note('sine', hz(m) * 4, at(b), 0.22, 0.035); note('triangle', hz(m), at(b), d * 0.6, 0.04);
    }
    const chord = (b) => chords[b >= 2 && chords[1] ? 1 : 0];
    for (const b of n % 2 ? [0.5, 2, 3.5] : [0, 1.5, 3]) for (const m of chord(b).slice(1)) note('triangle', hz(m), at(b), 0.62, 0.042, 0.012);
    for (const [b, up, v] of [[0, 0, 0.26], [1.5, 7, 0.15], [2, chords[1] ? 0 : 7, 0.22], [3.5, 0, 0.13]]) note('sine', hz(chord(b)[0] + up), at(b), 0.75, v, 0.015);
    for (let k = 0; k < 8; k += 1) { // しゃらしゃらした小さな打楽器
      const s = ctx.createBufferSource(); const g = ctx.createGain(); s.buffer = hiss; g.gain.value = k % 2 ? 0.03 : 0.055;
      s.connect(g).connect(high); s.start(at(k / 2));
    }
  });
  const whole = await ctx.startRendering();
  // 終わりの余韻を曲のはじめに重ね、つなぎ目なくくり返せるようにする
  const from = whole.getChannelData(0); const size = Math.round(length * RATE);
  const loop = new AudioBuffer({ length: size, numberOfChannels: 1, sampleRate: RATE }); const to = loop.getChannelData(0);
  to.set(from.subarray(0, size));
  for (let i = size; i < from.length; i += 1) to[i - size] += from[i];
  return loop;
}
