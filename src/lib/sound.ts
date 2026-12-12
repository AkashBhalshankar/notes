let on = false;
let ctx: AudioContext | undefined;
export const setSounds = (v: boolean) => { on = v; };
let pack: 'paper' | 'soft' | 'retro' = 'paper';
export const setSoundPack = (p: 'paper' | 'soft' | 'retro') => { pack = p; };

const quiet = () => !on || typeof AudioContext === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const audio = () => (ctx ??= new AudioContext());

/** Short burst of filtered noise. Used for crunch and swish sounds. */
function noise(c: AudioContext, start: number, dur: number, rawGain: number, freq: number, q = 1, sweepTo?: number) {
  const gain = pack === 'soft' ? rawGain * 0.45 : rawGain;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, start);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, start + dur);
  const g = c.createGain(); g.gain.setValueAtTime(gain, start); g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f).connect(g).connect(c.destination); src.start(start); src.stop(start + dur + 0.02);
}

function tone(c: AudioContext, start: number, f0: number, f1: number, dur: number, rawGain: number, kind?: OscillatorType) {
  const type: OscillatorType = kind ?? (pack === 'retro' ? 'square' : pack === 'soft' ? 'triangle' : 'sine');
  const gain = pack === 'retro' ? rawGain * 0.5 : pack === 'soft' ? rawGain * 0.8 : rawGain;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, start); o.frequency.exponentialRampToValueAtTime(f1, start + dur);
  g.gain.setValueAtTime(0.0001, start); g.gain.exponentialRampToValueAtTime(gain, start + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(c.destination); o.start(start); o.stop(start + dur + 0.02);
}

export type BlipKind = 'tick' | 'done' | 'pop' | 'crunch' | 'swish' | 'thunk' | 'sparkle' | 'shred' | 'slam' | 'zip' | 'lid' | 'discard' | 'land' | 'crumple' | 'throw' | 'bin';

/** Tiny synthesized sounds, no audio files. Silent unless the user turned sounds on. */
export function blip(kind: BlipKind = 'tick') {
  if (quiet()) return;
  try {
    const c = audio(); const t = c.currentTime;
    if (kind === 'crunch') { // paper scrunch, then a soft thud into the bin
      noise(c, t, 0.09, 0.5, 3200, 0.8); noise(c, t + 0.07, 0.1, 0.45, 2400, 0.8);
      noise(c, t + 0.16, 0.12, 0.4, 3800, 0.8); tone(c, t + 0.34, 150, 60, 0.18, 0.28);
      return;
    }
    // Delete, kept quiet: a soft downward whoosh as the card leaves, then a low, round tap as it lands in the bin.
    if (kind === 'discard') { noise(c, t, 0.17, 0.13, 2600, 0.7, 650); return; }
    if (kind === 'land') { tone(c, t, 200, 115, 0.1, 0.15, 'sine'); noise(c, t, 0.025, 0.05, 3200); return; }
    // Crush and throw: short dry paper crackles, a light whoosh in the air, then a hollow thump in the bin.
    if (kind === 'crumple') { noise(c, t, 0.05, 0.3, 3400, 0.9); noise(c, t + 0.06, 0.06, 0.28, 2600, 0.9); noise(c, t + 0.13, 0.05, 0.26, 4000, 0.9); noise(c, t + 0.19, 0.06, 0.22, 3000, 0.9); return; }
    if (kind === 'throw') { noise(c, t, 0.3, 0.09, 700, 0.8, 2200); return; }
    if (kind === 'bin') { tone(c, t, 170, 72, 0.16, 0.22, 'sine'); noise(c, t, 0.05, 0.1, 900); tone(c, t + 0.07, 520, 480, 0.05, 0.03); return; }
    if (kind === 'shred') { // paper shredder whirr: low buzz plus ripping noise
      const o = c.createOscillator(); const g = c.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(70, t); o.frequency.linearRampToValueAtTime(130, t + 0.5);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.65);
      for (let i = 0; i < 5; i++) noise(c, t + i * 0.1, 0.1, 0.25, 2800 + i * 300, 0.7);
      return;
    }
    if (kind === 'slam') { tone(c, t, 120, 40, 0.25, 0.4); noise(c, t, 0.08, 0.35, 900); return; }
    if (kind === 'lid') { tone(c, t, 260, 110, 0.1, 0.22); noise(c, t, 0.03, 0.15, 2200); return; }
    if (kind === 'zip') { noise(c, t, 0.28, 0.25, 500, 0.9, 3600); tone(c, t + 0.2, 700, 1400, 0.14, 0.05); return; }    if (kind === 'swish') { noise(c, t, 0.22, 0.3, 700, 0.9, 3200); return; }
    if (kind === 'thunk') { tone(c, t, 220, 70, 0.12, 0.3); noise(c, t, 0.04, 0.2, 1800); return; }
    if (kind === 'sparkle') { [1568, 2093, 2637, 3136].forEach((f, i) => tone(c, t + i * 0.05, f, f * 1.01, 0.18, 0.04)); return; }
    const notes = kind === 'done' ? [660, 880, 1175] : kind === 'pop' ? [520] : [440];
    notes.forEach((f, i) => tone(c, t + i * 0.07, f, f, 0.14, 0.06));
  } catch { /* audio blocked */ }
}

/** Unlock audio on the first touch so a later gesture can make noise. */
export function primeAudio() {
  if (typeof AudioContext === 'undefined') return;
  const go = () => { try { void audio().resume(); } catch { /* ignore */ } };
  addEventListener('pointerdown', go, { once: true, passive: true });
}


