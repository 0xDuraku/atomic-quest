/**
 * Classic 8-bit RPG style sound effects, synthesized with the Web Audio API.
 * Every pattern here is original and there are no audio files to download.
 * Voices mimic old sound chips: two pulse waves, a triangle bass and a noise channel.
 */

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** One tone. `to` slides the pitch over the length of the note. */
const tone = (wave, note, at, dur, gain, to) => ({ wave, note, at, dur, gain, to });
/** A burst of noise through a filter whose cutoff can sweep from `from` to `to` (in Hz). */
const noise = (at, dur, gain, filter, from, to) => ({ wave: 'noise', at, dur, gain, filter, from, to });
/** Notes played one after another, `step` seconds apart. */
const run = (wave, notes, step, dur, gain, start = 0) => notes.map((n, i) => tone(wave, n, start + i * step, dur, gain));

export const SOUNDS = {
  /* menus */
  cursor: [tone('pulse25', 81, 0, 0.035, 0.14), tone('pulse25', 88, 0.032, 0.05, 0.12)],
  open: run('pulse25', [69, 76, 81], 0.04, 0.07, 0.13),
  cancel: run('pulse25', [76, 69], 0.055, 0.08, 0.13),
  confirm: run('pulse50', [74, 81], 0.07, 0.11, 0.13),
  error: [tone('pulse50', 46, 0, 0.09, 0.2), tone('pulse50', 45, 0.12, 0.16, 0.2)],

  /* quests */
  quest: [...run('pulse25', [72, 76, 79, 84], 0.06, 0.12, 0.16), tone('triangle', 48, 0, 0.26, 0.28), tone('pulse12', 91, 0.24, 0.18, 0.08)],
  mini: [...run('pulse25', [72, 79], 0.07, 0.13, 0.15), tone('triangle', 55, 0, 0.18, 0.22)],
  timer: run('triangle', [69, 72, 76], 0.09, 0.14, 0.3),
  tick: [tone('pulse12', 93, 0, 0.05, 0.12)],

  /* battle: the hit lands when the hero reaches the monster */
  attack: [noise(0, 0.17, 0.22, 'bandpass', 900, 5200), noise(0.27, 0.13, 0.4, 'lowpass', 1800, 200), tone('pulse50', 55, 0.27, 0.15, 0.2, 31)],
  /* a bow creaks, twangs and thuds; a spell gathers and bursts (timed to ATTACKS in items.js) */
  /* the bow draws power, snaps, and the volley lands */
  bow: [
    noise(0.04, 0.44, 0.07, 'bandpass', 500, 1600), ...run('pulse12', [74, 78, 81, 86, 90], 0.08, 0.09, 0.07, 0.08),
    tone('triangle', 57, 0.52, 0.14, 0.36, 38), noise(0.53, 0.2, 0.24, 'bandpass', 5200, 900), tone('pulse25', 93, 0.53, 0.18, 0.08, 69),
    noise(0.72, 0.2, 0.42, 'lowpass', 2200, 160), tone('pulse50', 52, 0.72, 0.18, 0.2, 28), tone('pulse12', 98, 0.73, 0.14, 0.07),
    noise(0.86, 0.08, 0.2, 'lowpass', 1800, 300), noise(0.98, 0.08, 0.14, 'lowpass', 1800, 300),
  ],
  magic: [...run('pulse12', [69, 73, 76, 81, 85, 88], 0.09, 0.14, 0.11), tone('triangle', 45, 0, 0.58, 0.22, 57), noise(0.58, 0.28, 0.12, 'highpass', 1500, 7000), noise(0.86, 0.42, 0.34, 'lowpass', 3200, 150), tone('pulse25', 86, 0.86, 0.45, 0.13, 55), tone('triangle', 41, 0.86, 0.35, 0.28, 29)],
  defeat: [noise(0, 0.34, 0.3, 'lowpass', 2600, 120), tone('pulse50', 67, 0, 0.34, 0.16, 36), ...run('pulse25', [74, 78, 81, 86], 0.085, 0.16, 0.15, 0.4), tone('triangle', 50, 0.4, 0.46, 0.28)],
  /* attribute effects: a critical hit, a weapon skill, and the shield holding */
  crit: [noise(0, 0.16, 0.34, 'highpass', 2500, 6500), tone('pulse50', 79, 0, 0.1, 0.2, 55), ...run('pulse25', [91, 96, 103], 0.05, 0.12, 0.14, 0.07), tone('triangle', 38, 0, 0.24, 0.34, 26)],
  skill: [
    ...run('pulse12', [64, 69, 73, 76, 81, 85], 0.05, 0.1, 0.12), noise(0.05, 0.3, 0.1, 'bandpass', 600, 5000),
    noise(0.38, 0.45, 0.4, 'lowpass', 3000, 110), tone('triangle', 40, 0.38, 0.5, 0.36, 26), tone('pulse50', 57, 0.38, 0.3, 0.16, 33),
    noise(0.6, 0.12, 0.2, 'lowpass', 2000, 300), noise(0.76, 0.2, 0.18, 'lowpass', 1600, 200),
  ],
  guard: [tone('pulse25', 88, 0, 0.3, 0.16), tone('pulse12', 95, 0.01, 0.4, 0.09), noise(0, 0.07, 0.3, 'highpass', 4000, 7000), tone('triangle', 52, 0, 0.2, 0.3, 45), ...run('pulse25', [76, 83, 88], 0.08, 0.14, 0.11, 0.24)],

  hurt: [tone('sawtooth', 57, 0, 0.26, 0.18, 33), noise(0, 0.11, 0.28, 'lowpass', 1400, 300), tone('pulse50', 40, 0.14, 0.2, 0.12, 33)],

  /* rewards */
  level: [
    ...[[67, 0, 0.11], [71, 0.12, 0.11], [74, 0.24, 0.11], [79, 0.36, 0.22], [76, 0.62, 0.11], [79, 0.74, 0.11], [83, 0.86, 0.6]].map(([n, at, d]) => tone('pulse25', n, at, d, 0.15)),
    ...[[62, 0, 0.11], [67, 0.12, 0.11], [71, 0.24, 0.11], [74, 0.36, 0.22], [72, 0.62, 0.11], [76, 0.74, 0.11], [79, 0.86, 0.6]].map(([n, at, d]) => tone('pulse12', n, at, d, 0.08)),
    tone('triangle', 43, 0, 0.34, 0.28), tone('triangle', 48, 0.62, 0.22, 0.28), tone('triangle', 43, 0.86, 0.6, 0.28),
  ],
  trophy: [...run('pulse25', [79, 83, 86, 91], 0.08, 0.14, 0.13), ...run('pulse12', [79, 83, 86, 91], 0.08, 0.14, 0.05, 0.12)],
  coin: [noise(0, 0.03, 0.15, 'highpass', 6000, 6000), ...run('pulse25', [86, 90, 93], 0.05, 0.1, 0.13), tone('pulse12', 98, 0.15, 0.22, 0.09)],
  start: [...run('pulse25', [60, 64, 67, 72, 76, 79], 0.07, 0.11, 0.14), tone('pulse25', 84, 0.44, 0.45, 0.15), tone('pulse12', 76, 0.44, 0.45, 0.08), tone('triangle', 48, 0.44, 0.45, 0.28)],
};

/** Length of a sound in seconds. */
export const duration = (name) => Math.max(...SOUNDS[name].map((v) => v.at + v.dur));

const VOLUME = { 1: 0.3, 2: 0.65, 3: 1 };
const waves = new WeakMap();
const noises = new WeakMap();

function pulse(ctx, duty) {
  let cache = waves.get(ctx);
  if (!cache) waves.set(ctx, (cache = {}));
  if (!cache[duty]) {
    const size = 48, real = new Float32Array(size), imag = new Float32Array(size);
    for (let n = 1; n < size; n++) {
      real[n] = Math.sin(2 * Math.PI * n * duty) / (Math.PI * n);
      imag[n] = (1 - Math.cos(2 * Math.PI * n * duty)) / (Math.PI * n);
    }
    cache[duty] = ctx.createPeriodicWave(real, imag);
  }
  return cache[duty];
}

function noiseBuffer(ctx) {
  let buffer = noises.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let value = 0;
    for (let i = 0; i < data.length; i++) {
      if (i % 3 === 0) value = Math.random() * 2 - 1; /* sample and hold for a grittier, chip-like hiss */
      data[i] = value;
    }
    noises.set(ctx, buffer);
  }
  return buffer;
}

/** Schedule a sound on any audio context. Also works with OfflineAudioContext for tests. */
export function schedule(ctx, output, name, start) {
  for (const v of SOUNDS[name]) {
    const t0 = start + v.at, t1 = t0 + v.dur;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(v.gain, t0 + 0.005);
    env.gain.setValueAtTime(v.gain, t0 + v.dur * 0.55);
    env.gain.exponentialRampToValueAtTime(0.0001, t1);
    env.connect(output);

    let source;
    if (v.wave === 'noise') {
      source = ctx.createBufferSource();
      source.buffer = noiseBuffer(ctx);
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = v.filter;
      filter.frequency.setValueAtTime(v.from, t0);
      filter.frequency.exponentialRampToValueAtTime(v.to, t1);
      source.connect(filter);
      filter.connect(env);
    } else {
      source = ctx.createOscillator();
      if (v.wave.startsWith('pulse')) source.setPeriodicWave(pulse(ctx, { pulse12: 0.125, pulse25: 0.25, pulse50: 0.5 }[v.wave]));
      else source.type = v.wave;
      source.frequency.setValueAtTime(hz(v.note), t0);
      if (v.to !== undefined) source.frequency.exponentialRampToValueAtTime(hz(v.to), t1);
      source.connect(env);
    }
    source.start(t0);
    source.stop(t1 + 0.02);
  }
}

let ctx = null, master = null, enabled = true, volume = 2;

export function configureAudio(on, level) {
  enabled = !!on;
  volume = VOLUME[level] ? level : 2;
  if (master) master.gain.value = VOLUME[volume];
}

/** Browsers only allow audio after a user gesture, so call this from a tap or key press. */
export function unlockAudio() {
  if (!enabled) return null;
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = VOLUME[volume];
      master.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null; /* no audio support: the game stays silent */
  }
}

export function play(name, delay = 0) {
  if (!enabled || !SOUNDS[name] || globalThis.document?.hidden) return;
  const audio = unlockAudio();
  if (audio) schedule(audio, master, name, audio.currentTime + 0.01 + delay);
}
