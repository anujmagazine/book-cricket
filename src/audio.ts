/**
 * Every sound is synthesised with the Web Audio API: no files, no network.
 * Volumes are kept low and soft. The context is created on the first tap
 * (Android Chrome blocks audio until a user gesture).
 */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let noiseBuf: AudioBuffer | null = null;

export function setSoundEnabled(on: boolean) { enabled = on; if (!on && ctx) ctx.suspend().catch(() => {}); if (on && ctx) ctx.resume().catch(() => {}); }

export function unlockAudio() {
  if (!enabled) return;
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}

function ready(): AudioContext | null {
  if (!enabled || !ctx || !master || ctx.state !== 'running') return null;
  return ctx;
}

function noise(c: AudioContext, t: number, dur: number, opts: { type: BiquadFilterType; freq: number; q?: number; gain: number; attack?: number; freqEnd?: number }) {
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const f = c.createBiquadFilter();
  f.type = opts.type; f.frequency.setValueAtTime(opts.freq, t); f.Q.value = opts.q ?? 0.8;
  if (opts.freqEnd) f.frequency.exponentialRampToValueAtTime(opts.freqEnd, t + dur);
  const g = c.createGain();
  const a = opts.attack ?? 0.004;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(opts.gain, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master!);
  src.start(t, Math.random() * 1.5);
  src.stop(t + dur + 0.05);
  return { src, f, g };
}

function tone(c: AudioContext, t: number, freq: number, dur: number, gain: number, type: OscillatorType = 'sine', freqEnd?: number) {
  const o = c.createOscillator();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master!);
  o.start(t); o.stop(t + dur + 0.05);
}

/** Paper riffle: many short, bright paper ticks that slow down. */
export function riffle(durationMs = 1100, leaves = 22) {
  const c = ready(); if (!c) return;
  const t0 = c.currentTime + 0.02;
  const dur = durationMs / 1000;
  for (let i = 0; i < leaves; i++) {
    const x = i / leaves;
    const t = t0 + dur * (x * x * 0.55 + x * 0.45) + (Math.random() - 0.5) * 0.012;
    noise(c, t, 0.025 + Math.random() * 0.03, { type: 'bandpass', freq: 2600 + Math.random() * 2600, q: 0.9, gain: 0.09 + Math.random() * 0.06 });
  }
  // the soft whoosh of the block of pages
  noise(c, t0, dur * 0.8, { type: 'lowpass', freq: 1400, freqEnd: 500, gain: 0.03, attack: 0.08 });
}

/** The book landing open on the desk. */
export function thud() {
  const c = ready(); if (!c) return;
  const t = c.currentTime + 0.01;
  tone(c, t, 110, 0.16, 0.22, 'sine', 55);
  noise(c, t, 0.1, { type: 'lowpass', freq: 600, gain: 0.16 });
}

/** Ball pen scribble: a few wobbly strokes. */
export function penScribble(strokes = 3) {
  const c = ready(); if (!c) return;
  let t = c.currentTime + 0.02;
  for (let i = 0; i < strokes; i++) {
    const d = 0.07 + Math.random() * 0.08;
    noise(c, t, d, { type: 'bandpass', freq: 1500 + Math.random() * 900, q: 2.5, gain: 0.045, attack: 0.015 });
    t += d + 0.02 + Math.random() * 0.03;
  }
}

/** Pencil scratch: drier and higher than the pen. */
export function pencilScratch() {
  const c = ready(); if (!c) return;
  let t = c.currentTime + 0.02;
  for (let i = 0; i < 2; i++) {
    noise(c, t, 0.09, { type: 'highpass', freq: 3800, gain: 0.04, attack: 0.01 });
    t += 0.12;
  }
}

/** Knuckles on a wooden desk, for a wicket. */
export function deskKnock() {
  const c = ready(); if (!c) return;
  const t = c.currentTime + 0.01;
  for (const dt of [0, 0.16]) {
    tone(c, t + dt, 190, 0.09, 0.28, 'triangle', 120);
    noise(c, t + dt, 0.04, { type: 'bandpass', freq: 900, q: 1.5, gain: 0.15 });
  }
}

/** A small crowd: rising cheer for a six, groan for an out. */
export function crowd(kind: 'cheer' | 'groan') {
  const c = ready(); if (!c) return;
  const t = c.currentTime + 0.05;
  if (kind === 'cheer') {
    noise(c, t, 1.6, { type: 'bandpass', freq: 700, freqEnd: 1400, q: 0.6, gain: 0.07, attack: 0.35 });
    noise(c, t + 0.1, 1.4, { type: 'bandpass', freq: 1800, freqEnd: 2600, q: 1.2, gain: 0.025, attack: 0.3 });
  } else {
    noise(c, t, 1.3, { type: 'bandpass', freq: 650, freqEnd: 260, q: 3, gain: 0.07, attack: 0.15 });
    noise(c, t, 1.2, { type: 'bandpass', freq: 420, freqEnd: 200, q: 4, gain: 0.05, attack: 0.2 });
  }
}

/** Electric school bell: inharmonic partials struck rapidly. */
export function schoolBell(seconds = 1.6) {
  const c = ready(); if (!c) return;
  const t0 = c.currentTime + 0.05;
  const partials = [1240, 1786, 2650, 3410];
  for (let t = 0; t < seconds; t += 0.045) {
    for (const [i, p] of partials.entries()) tone(c, t0 + t, p, 0.09, 0.016 / (i + 1), 'sine');
  }
}

/** Coin-toss style ping for the toss result. */
export function softDing() {
  const c = ready(); if (!c) return;
  const t = c.currentTime + 0.01;
  tone(c, t, 880, 0.4, 0.06); tone(c, t, 1320, 0.3, 0.03);
}

/* ---- stadium sounds (simple game) ---- */

/** Many hands clapping: short random noise bursts. */
function claps(c: AudioContext, t0: number, seconds: number, perSec: number, gain: number) {
  for (let t = 0; t < seconds; t += 1 / perSec) {
    const fade = 1 - t / seconds;
    noise(c, t0 + t + Math.random() * 0.04, 0.03 + Math.random() * 0.02,
      { type: 'bandpass', freq: 1200 + Math.random() * 1600, q: 1.2, gain: gain * (0.5 + Math.random() * 0.5) * fade + 0.0002 });
  }
}

/** A dhol beat: low thumps with a slap on top. */
function dhol(c: AudioContext, t0: number, beats: number[]) {
  for (const b of beats) {
    tone(c, t0 + b, 95, 0.28, 0.3, 'sine', 60);
    noise(c, t0 + b, 0.05, { type: 'bandpass', freq: 700, q: 1.4, gain: 0.08 });
  }
}

/** Stadium horn toots ("paa-paa-paaa"). */
function horn(c: AudioContext, t0: number, notes: [number, number, number][]) {
  for (const [dt, f, d] of notes) {
    const o = c.createOscillator();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t0 + dt);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0 + dt);
    g.gain.exponentialRampToValueAtTime(0.05, t0 + dt + 0.03);
    g.gain.setValueAtTime(0.05, t0 + dt + d - 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + d);
    o.connect(lp).connect(g).connect(master!);
    o.start(t0 + dt); o.stop(t0 + dt + d + 0.05);
  }
}

/** Two-finger whistle from the stands. */
function whistle(c: AudioContext, t: number) {
  tone(c, t, 2300, 0.18, 0.03, 'sine', 3100);
  tone(c, t + 0.22, 3100, 0.35, 0.03, 'sine', 2500);
}

/** The full stadium for a 50 or a 100: roar, claps, dhol, horns and whistles. */
export function stadiumRoar(big = false) {
  const c = ready(); if (!c) return;
  const t = c.currentTime + 0.05;
  const len = big ? 3.6 : 2.6;
  noise(c, t, len, { type: 'bandpass', freq: 600, freqEnd: 1100, q: 0.5, gain: 0.12, attack: 0.25 });
  noise(c, t + 0.15, len - 0.3, { type: 'bandpass', freq: 1500, freqEnd: 2200, q: 0.9, gain: 0.05, attack: 0.3 });
  claps(c, t + 0.3, len - 0.4, big ? 34 : 26, 0.06);
  dhol(c, t + 0.2, big ? [0, 0.25, 0.5, 0.62, 0.75, 1, 1.25, 1.5, 1.62, 1.75, 2, 2.25] : [0, 0.25, 0.5, 0.62, 0.75, 1, 1.25]);
  horn(c, t + 0.4, big ? [[0, 466, 0.18], [0.24, 466, 0.18], [0.48, 587, 0.5], [1.2, 466, 0.18], [1.44, 587, 0.6]] : [[0, 466, 0.18], [0.24, 466, 0.18], [0.48, 587, 0.45]]);
  whistle(c, t + 0.7);
  if (big) whistle(c, t + 1.9);
}

/** Stumps rattling, then the whole ground goes "ohhh". */
export function stadiumOut() {
  const c = ready(); if (!c) return;
  const t = c.currentTime + 0.02;
  for (const [dt, f] of [[0, 1400], [0.05, 1100], [0.11, 1650], [0.19, 900]] as const) {
    tone(c, t + dt, f, 0.07, 0.12, 'triangle', f * 0.8);
    noise(c, t + dt, 0.03, { type: 'bandpass', freq: f * 1.5, q: 2, gain: 0.07 });
  }
  noise(c, t + 0.2, 1.8, { type: 'bandpass', freq: 700, freqEnd: 240, q: 2.2, gain: 0.11, attack: 0.12 });
  noise(c, t + 0.2, 1.6, { type: 'bandpass', freq: 450, freqEnd: 180, q: 3, gain: 0.07, attack: 0.18 });
  noise(c, t + 0.25, 1.2, { type: 'bandpass', freq: 1600, freqEnd: 900, q: 1, gain: 0.02, attack: 0.1 });
}
