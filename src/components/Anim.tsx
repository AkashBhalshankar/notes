import { useEffect, useState } from 'react';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.reduceMotion === 'true';

/** Types the text out one letter at a time, once per mount. Shows it whole for reduced motion. */
export function Typed({ text, speed = 38 }: { text: string; speed?: number }) {
  const [n, setN] = useState(() => (still() ? text.length : 0));
  useEffect(() => {
    if (still()) { setN(text.length); return; }
    setN(0);
    const t = setInterval(() => setN((v) => { if (v >= text.length) { clearInterval(t); return v; } return v + 1; }), speed);
    return () => clearInterval(t);
  }, [text, speed]);
  return <span className={n < text.length ? 'typed' : 'typed typed-done'} aria-label={text}><span aria-hidden>{text.slice(0, n)}</span></span>;
}

/** Counts up from 0 to the value, like an odometer. Shows the value at once for reduced motion. */
export function CountUp({ value, ms = 700 }: { value: number; ms?: number }) {
  const [v, setV] = useState(() => (still() ? value : 0));
  useEffect(() => {
    if (still() || value === 0) { setV(value); return; }
    const t0 = performance.now(); let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(value * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return <>{v}</>;
}
