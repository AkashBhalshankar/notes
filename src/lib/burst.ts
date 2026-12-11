/** A short spray of accent-coloured dots from a point. Skipped for reduced motion. */
export function burst(x: number, y: number) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const hues = ['var(--accent)', '#f5b83d', '#34c38f', '#5aa9f0', '#ec6c9a'];
  for (let i = 0; i < 18; i++) {
    const d = document.createElement('span');
    const a = (Math.PI * 2 * i) / 18 + Math.random() * 0.4, r = 50 + Math.random() * 60;
    Object.assign(d.style, { position: 'fixed', left: `${x}px`, top: `${y}px`, width: '8px', height: '8px', borderRadius: i % 3 ? '50%' : '2px',
      background: hues[i % hues.length], pointerEvents: 'none', zIndex: '200' });
    document.body.appendChild(d);
    d.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r + 24}px) scale(.3) rotate(${Math.random() * 360}deg)`, opacity: 0 }],
      { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => d.remove();
  }
}
