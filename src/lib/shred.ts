export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.reduceMotion === 'true';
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

export const CRUSH_MS = 260;
export const FLY_MS = 520;

/** Where the bin is: the Trash tab in the bottom bar, or the Trash link in the desktop sidebar. */
export function binPoint(href: string): { x: number; y: number } | null {
  const el = document.querySelector<HTMLElement>(HREF_SEL(href)) ?? document.querySelector<HTMLElement>(`aside[aria-label="Sidebar"] a[href="${href}"]`);
  const r = el?.getBoundingClientRect();
  return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
}

/**
 * Crush the card into a paper ball and throw it into the bin.
 *  1. Crush: the card squeezes in (a quick grip first) while a crumpled ball takes its place.
 *  2. Throw: the ball rises, then drops along a curve into the bin, spinning and shrinking.
 * Only transform and opacity are animated, so it stays smooth. Returns false when motion is off or the bin is not on screen.
 */
export function crumpleToss(el: HTMLElement, href: string, delay = 0): boolean {
  const to = binPoint(href);
  if (still() || !to) return false;
  const r = el.getBoundingClientRect();
  const dx = to.x - (r.left + r.width / 2), dy = to.y - (r.top + r.height / 2);
  const box = (parent: HTMLElement, css: Partial<CSSStyleDeclaration> = {}) => { const d = document.createElement('div'); Object.assign(d.style, { width: '100%', height: '100%', willChange: 'transform, opacity', ...css }); parent.appendChild(d); return d; };
  const host = document.createElement('div');
  Object.assign(host.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, pointerEvents: 'none', zIndex: '250', willChange: 'transform' });
  const lift = box(host);
  const spin = box(lift);
  const sheet = box(spin, { position: 'absolute', inset: '0' });
  const clone = el.cloneNode(true) as HTMLElement;
  clone.removeAttribute('data-note-id'); clone.removeAttribute('data-crumple');
  Object.assign(clone.style, { position: 'absolute', inset: '0', margin: '0', animation: 'none', translate: 'none', scale: 'none', rotate: 'none', transform: 'none', opacity: '1' });
  sheet.appendChild(clone);
  // The ball takes the colour of the note, with facets and an uneven outline so it reads as crumpled paper.
  const paper = getComputedStyle(el).backgroundColor;
  const BALL = 46;
  const ball = box(spin, {
    position: 'absolute', left: `calc(50% - ${BALL / 2}px)`, top: `calc(50% - ${BALL / 2}px)`, width: `${BALL}px`, height: `${BALL}px`, opacity: '0',
    backgroundColor: paper && paper !== 'rgba(0, 0, 0, 0)' ? paper : '#fffbe3',
    backgroundImage: 'radial-gradient(circle at 30% 26%, rgba(255,255,255,.8), transparent 40%), conic-gradient(from 25deg, rgba(0,0,0,.16), rgba(255,255,255,.22), rgba(0,0,0,.1), rgba(255,255,255,.2), rgba(0,0,0,.18), rgba(255,255,255,.14), rgba(0,0,0,.16))',
    clipPath: 'polygon(50% 0, 67% 5%, 85% 15%, 97% 34%, 100% 53%, 91% 73%, 77% 91%, 56% 100%, 33% 95%, 13% 83%, 2% 62%, 5% 37%, 17% 15%, 35% 5%)',
    boxShadow: 'inset -5px -6px 9px rgba(0,0,0,.2)',
  });
  document.body.appendChild(host);
  el.style.visibility = 'hidden'; el.setAttribute('data-crumple', '');

  const C = CRUSH_MS, F = FLY_MS, wait = { delay, fill: 'both' as const };
  const fly = { delay: delay + C, duration: F, fill: 'both' as const };
  // 1. Crush: grip (a touch bigger), then squeeze to a ball. The sheet fades as the ball fades in.
  sheet.animate([
    { transform: 'scale(1) rotate(0deg)', opacity: 1 },
    { transform: 'scale(1.04) rotate(-2deg)', opacity: 1, offset: 0.18 },
    { transform: 'scale(0.5, 0.42) rotate(8deg)', opacity: 1, offset: 0.62 },
    { transform: 'scale(0.16) rotate(20deg)', opacity: 0 },
  ], { ...wait, duration: C, easing: 'cubic-bezier(.4, 0, .2, 1)' });
  ball.animate([{ opacity: 0, transform: 'scale(0.5)' }, { opacity: 1, transform: 'scale(1)', offset: 0.7 }, { opacity: 1, transform: 'scale(1)' }], { ...wait, duration: C, easing: 'ease-out' });
  // 2. Throw: sideways eases toward the bin, vertical rises first and then falls (gravity), the ball spins and shrinks into the bin.
  host.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${dx}px)` }], { ...fly, easing: 'cubic-bezier(.3, .1, .5, 1)' });
  lift.animate([
    { transform: 'translateY(0)', easing: 'cubic-bezier(.2, .7, .35, 1)' },
    { transform: 'translateY(-84px)', offset: 0.32, easing: 'cubic-bezier(.55, 0, .9, .55)' },
    { transform: `translateY(${dy}px)` },
  ], { ...fly, easing: 'linear' });
  spin.animate([
    { transform: 'rotate(0deg) scale(1)', opacity: 1 },
    { transform: 'rotate(420deg) scale(0.7)', opacity: 1, offset: 0.85 },
    { transform: 'rotate(560deg) scale(0.3)', opacity: 0 },
  ], { ...fly, easing: 'cubic-bezier(.3, 0, .6, 1)' });
  setTimeout(() => host.remove(), C + F + delay + 250);
  return true;
}

interface Placed { rect: DOMRect; el: Element }
/** Remember where every card is now, so the ones that move after a change can glide instead of jump. */
export function snapshotLayout(): Map<string, Placed> {
  const m = new Map<string, Placed>();
  document.querySelectorAll<HTMLElement>('article[data-note-id]').forEach((el) => m.set(el.dataset.noteId!, { rect: el.getBoundingClientRect(), el }));
  return m;
}

/**
 * After the data changes, ease cards that landed in a new spot (for example another column) toward it with a short fade and shift.
 * Cards that stayed mounted are left to their own layout animation. Waits until the deleted cards are gone from the page.
 */
export function glideFrom(before: Map<string, Placed>, gone: string[], ms = 260) {
  if (still()) return;
  const t0 = performance.now();
  const wait = () => {
    if (gone.some((id) => document.querySelector(`article[data-note-id="${id}"]`)) && performance.now() - t0 < 1000) { requestAnimationFrame(wait); return; }
    requestAnimationFrame(() => {
      document.querySelectorAll<HTMLElement>('article[data-note-id]').forEach((a) => {
        const old = before.get(a.dataset.noteId!);
        if (!old || old.el === a) return;
        const now = a.getBoundingClientRect();
        const dx = old.rect.left - now.left, dy = old.rect.top - now.top;
        if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
        // A short fade with a small shift toward the new spot: a long slide would cross other cards on the way.
        (a.parentElement ?? a).animate([{ transform: `translate(${dx * 0.3}px, ${dy * 0.3}px)`, opacity: 0.55 }, { transform: 'none', opacity: 1 }], { duration: ms, easing: 'cubic-bezier(.2, .9, .25, 1)' });
      });
    });
  };
  requestAnimationFrame(wait);
}

/** A short shake of a bottom-bar tab icon, like a bin being emptied. */
export function shakeTab(href: string) {
  const a = document.querySelector<HTMLElement>(HREF_SEL(href));
  if (!a) return;
  a.classList.remove('tab-shake'); void a.offsetWidth; a.classList.add('tab-shake');
  setTimeout(() => a.classList.remove('tab-shake'), 800);
}
