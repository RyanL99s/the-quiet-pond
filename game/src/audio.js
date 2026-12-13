// Synthesised pond sounds: no audio files, everything is oscillators and
// filtered noise made on the spot. Starts on the first user gesture.

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startAmbience();
  } catch { ctx = null; }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, dur, { type = 'sine', gain = 0.15, slide = 0, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.12, freq = 900, q = 0.8, delay = 0, sweep = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t0);
  if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freq + sweep), t0 + dur);
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

function startAmbience() {
  // Slow water lap: looped noise through a wandering lowpass.
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
    data[i] = last * 3;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.13;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start(); lfo.start();
}

export const sfx = {
  cast: () => noise(0.35, { gain: 0.1, freq: 1600, sweep: -1100, q: 2 }),
  splash: (big = false) => noise(big ? 0.5 : 0.28, { gain: big ? 0.22 : 0.12, freq: 700, sweep: -350 }),
  nibble: () => tone(880, 0.07, { type: 'triangle', gain: 0.06 }),
  bite: () => { tone(1320, 0.12, { type: 'triangle', gain: 0.14 }); tone(1760, 0.16, { type: 'triangle', gain: 0.12, delay: 0.07 }); },
  hook: () => { tone(520, 0.14, { type: 'square', gain: 0.05, slide: 260 }); noise(0.2, { gain: 0.1, freq: 1000 }); },
  reelClick: () => tone(2400, 0.03, { type: 'square', gain: 0.018 }),
  strain: () => tone(140, 0.2, { type: 'sawtooth', gain: 0.035, slide: 60 }),
  snap: () => { noise(0.16, { gain: 0.2, freq: 2600, q: 4 }); tone(300, 0.3, { gain: 0.08, slide: -180 }); },
  escape: () => tone(660, 0.35, { type: 'triangle', gain: 0.09, slide: -330 }),
  land: () => { noise(0.4, { gain: 0.18, freq: 500, sweep: -200 }); tone(196, 0.35, { gain: 0.12 }); },
  catchJingle: (rare = false) => {
    const notes = rare ? [659, 784, 988, 1319, 1568] : [523, 659, 784, 1047];
    notes.forEach((n, i) => tone(n, 0.32, { type: 'triangle', gain: 0.1, delay: i * 0.09 }));
  },
  coin: () => { tone(1568, 0.1, { type: 'square', gain: 0.045 }); tone(2093, 0.22, { type: 'square', gain: 0.04, delay: 0.07 }); },
  buy: () => { tone(784, 0.12, { type: 'triangle', gain: 0.1 }); tone(1175, 0.2, { type: 'triangle', gain: 0.1, delay: 0.08 }); },
  deny: () => tone(220, 0.18, { type: 'square', gain: 0.05, slide: -60 }),
  bird: () => { const f = 2200 + Math.random() * 900; tone(f, 0.09, { gain: 0.025, slide: 500 }); tone(f * 1.1, 0.08, { gain: 0.02, slide: -400, delay: 0.12 }); },
  quest: () => [784, 988, 1175].forEach((n, i) => tone(n, 0.25, { type: 'triangle', gain: 0.09, delay: i * 0.08 })),
};
