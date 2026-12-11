/** A short spray from a point. 'confetti' is coloured dots, 'paper' is torn white scraps. Skipped for reduced motion. */
export function burst(x: number, y: number, kind: 'confetti' | 'paper' = 'confetti') {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const paper = kind === 'paper';
  const hues = paper ? ['#fffdf0', '#f4ead0', '#e8dcc0', '#ffffff'] : ['var(--accent)', '#f5b83d', '#34c38f', '#5aa9f0', '#ec6c9a'];
  const n = paper ? 14 : 18;
  for (let i = 0; i < n; i++) {
    const d = document.createElement('span');
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.4, r = 50 + Math.random() * 60;
    Object.assign(d.style, { position: 'fixed', left: `${x}px`, top: `${y}px`, width: paper ? `${6 + Math.random() * 8}px` : '8px', height: paper ? `${5 + Math.random() * 6}px` : '8px',
      borderRadius: paper ? '1px' : i % 3 ? '50%' : '2px', border: paper ? '1px solid rgba(0,0,0,.12)' : '',
      background: hues[i % hues.length], pointerEvents: 'none', zIndex: '200' });
    document.body.appendChild(d);
    d.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + (paper ? 90 : 24)}px) scale(.3) rotate(${Math.random() * 540}deg)`, opacity: 0 }],
      { duration: (paper ? 800 : 650) + Math.random() * 250, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => d.remove();
  }
}
