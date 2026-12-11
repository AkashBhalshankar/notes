let on = false;
let ctx: AudioContext | undefined;
export const setSounds = (v: boolean) => { on = v; };

/** Tiny synthesized blips, no audio files. Silent unless the user turned sounds on. */
export function blip(kind: 'tick' | 'done' | 'pop' = 'tick') {
  if (!on || typeof AudioContext === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    ctx ??= new AudioContext();
    const notes = kind === 'done' ? [660, 880, 1175] : kind === 'pop' ? [520] : [440];
    notes.forEach((f, i) => {
      const o = ctx!.createOscillator(); const g = ctx!.createGain();
      const t = ctx!.currentTime + i * 0.07;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(g).connect(ctx!.destination); o.start(t); o.stop(t + 0.16);
    });
  } catch { /* audio blocked */ }
}
