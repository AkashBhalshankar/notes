const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.reduceMotion === 'true';
const HREF_SEL = (href: string) => `nav[aria-label="Main"] a[href="${href}"]`;

/** Slice the card into vertical strips that drop away like paper through a shredder. Returns true if it animated. */
export function shred(el: HTMLElement, delay = 0): boolean {
  if (still()) return false;
  const r = el.getBoundingClientRect();
  const N = 9;
  const host = document.createElement('div');
  Object.assign(host.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, pointerEvents: 'none', zIndex: '250' });
  for (let i = 0; i < N; i++) {
    const strip = document.createElement('div');
    Object.assign(strip.style, { position: 'absolute', inset: '0', clipPath: `inset(0 ${100 - ((i + 1) / N) * 100}% 0 ${(i / N) * 100}%)` });
    const clone = el.cloneNode(true) as HTMLElement;
    clone.removeAttribute('data-note-id');
    Object.assign(clone.style, { position: 'absolute', inset: '0', margin: '0', animation: 'none', translate: 'none', scale: 'none', rotate: 'none', transform: 'none', opacity: '1' });
    strip.appendChild(clone); host.appendChild(strip);
    strip.animate([{ transform: 'translateY(0) rotate(0)', opacity: 1 }, { transform: `translateY(${r.height * 0.4}px) rotate(0)`, opacity: 1, offset: 0.35 },
      { transform: `translateY(${220 + Math.random() * 120}px) rotate(${(Math.random() - 0.5) * 24}deg)`, opacity: 0 }],
      { duration: 700 + Math.random() * 200, delay: delay + i * 45, easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'both' });
  }
  document.body.appendChild(host);
  el.style.visibility = 'hidden';
  setTimeout(() => host.remove(), delay + 1300);
  return true;
}

/** Bounce a bottom-bar tab icon, as if something just landed in it. */
export function bounceTab(href: string) {
  const a = document.querySelector<HTMLElement>(HREF_SEL(href));
  if (!a) return;
  a.classList.remove('tab-bounce'); void a.offsetWidth; a.classList.add('tab-bounce');
  setTimeout(() => a.classList.remove('tab-bounce'), 700);
}

/** Fly cards to a bottom-bar tab, then run `then`. Runs at once when there is nothing to animate. */
export function flyTo(ids: string[], href: string, then: () => void, stagger = 60) {
  const els = ids.flatMap((id) => [...document.querySelectorAll<HTMLElement>(`article[data-note-id="${id}"]`)]);
  const tab = document.querySelector<HTMLElement>(HREF_SEL(href));
  if (still() || !els.length || !tab) { then(); return; }
  const t = tab.getBoundingClientRect();
  els.forEach((e, i) => {
    const r = e.getBoundingClientRect();
    e.style.setProperty('--tx', `${t.left + t.width / 2 - (r.left + r.width / 2)}px`);
    e.style.setProperty('--ty', `${t.top + t.height / 2 - (r.top + r.height / 2)}px`);
    e.style.animationDelay = `${i * stagger}ms`;
    e.setAttribute('data-fly', '');
  });
  setTimeout(() => { bounceTab(href); then(); }, 520 + (els.length - 1) * stagger);
}
