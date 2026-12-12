import { binPoint, still } from './shred';

const sized = (parent: HTMLElement, css: Partial<CSSStyleDeclaration> = {}) => {
  const d = document.createElement('div');
  Object.assign(d.style, { width: '100%', height: '100%', willChange: 'transform, opacity', ...css });
  parent.appendChild(d);
  return d;
};
const hostAt = (r: DOMRect) => {
  const h = document.createElement('div');
  Object.assign(h.style, { position: 'fixed', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, pointerEvents: 'none', zIndex: '250', willChange: 'transform' });
  return h;
};
const cloneOf = (el: HTMLElement) => {
  const c = el.cloneNode(true) as HTMLElement;
  c.removeAttribute('data-note-id'); c.removeAttribute('data-crumple');
  Object.assign(c.style, { position: 'absolute', inset: '0', margin: '0', animation: 'none', translate: 'none', scale: 'none', rotate: 'none', transform: 'none', opacity: '1' });
  return c;
};

export const FOLD_MS = 300;
export const ENVELOPE_FLY_MS = 480;

/**
 * Archive: the card folds in thirds like a letter, becomes an envelope, and slides into the Archive tab.
 * Returns false when motion is off or the tab is not on screen, so the caller can archive at once.
 */
export function foldToEnvelope(el: HTMLElement, href: string, delay = 0): boolean {
  const to = binPoint(href);
  if (still() || !to) return false;
  const r = el.getBoundingClientRect();
  const dx = to.x - (r.left + r.width / 2), dy = to.y - (r.top + r.height / 2);
  const host = hostAt(r);
  const lift = sized(host), spin = sized(lift);
  const sheet = sized(spin, { position: 'absolute', inset: '0' });
  sheet.appendChild(cloneOf(el));
  // Two fold lines show on the sheet as it squeezes into thirds.
  const creases = sized(sheet, { position: 'absolute', inset: '0', opacity: '0', backgroundImage: 'linear-gradient(transparent calc(33.3% - 1px), rgba(0,0,0,.28) calc(33.3% - 1px), rgba(0,0,0,.28) 33.3%, transparent 33.3%, transparent calc(66.6% - 1px), rgba(0,0,0,.28) calc(66.6% - 1px), rgba(0,0,0,.28) 66.6%, transparent 66.6%)' });
  const paper = getComputedStyle(el).backgroundColor;
  const W = 68, H = 46;
  const env = sized(spin, {
    position: 'absolute', left: `calc(50% - ${W / 2}px)`, top: `calc(50% - ${H / 2}px)`, width: `${W}px`, height: `${H}px`, opacity: '0', borderRadius: '5px',
    backgroundColor: paper && paper !== 'rgba(0, 0, 0, 0)' ? paper : '#fffbe3', boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.2), 0 0 0 1px rgba(255,255,255,.22), 0 3px 6px rgba(0,0,0,.18)',
  });
  const flap = sized(env, { position: 'absolute', left: '0', top: '0', height: '58%', backgroundColor: 'rgba(0,0,0,.12)', clipPath: 'polygon(0 0, 100% 0, 50% 100%)' });
  void flap;
  document.body.appendChild(host);
  el.style.visibility = 'hidden'; el.setAttribute('data-crumple', '');

  const C = FOLD_MS, F = ENVELOPE_FLY_MS, wait = { delay, fill: 'both' as const }, fly = { delay: delay + C, duration: F, fill: 'both' as const };
  sheet.animate([
    { transform: 'scale(1, 1)', opacity: 1 },
    { transform: 'scale(0.92, 0.52)', opacity: 1, offset: 0.55 },
    { transform: 'scale(0.4, 0.2)', opacity: 0 },
  ], { ...wait, duration: C, easing: 'cubic-bezier(.4, 0, .2, 1)' });
  creases.animate([{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 1 }], { ...wait, duration: C * 0.6 });
  env.animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1)', offset: 0.75 }, { opacity: 1, transform: 'scale(1)' }], { ...wait, duration: C, easing: 'ease-out' });
  host.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${dx}px)` }], { ...fly, easing: 'cubic-bezier(.35, .05, .5, 1)' });
  lift.animate([
    { transform: 'translateY(0)', easing: 'cubic-bezier(.2, .7, .35, 1)' },
    { transform: 'translateY(-34px)', offset: 0.25, easing: 'cubic-bezier(.5, 0, .85, .55)' },
    { transform: `translateY(${dy}px)` },
  ], { ...fly, easing: 'linear' });
  spin.animate([{ transform: 'rotate(0deg) scale(1)', opacity: 1 }, { transform: 'rotate(8deg) scale(0.62)', opacity: 1, offset: 0.85 }, { transform: 'rotate(10deg) scale(0.4)', opacity: 0 }], { ...fly, easing: 'cubic-bezier(.3, 0, .6, 1)' });
  setTimeout(() => host.remove(), C + F + delay + 250);
  return true;
}

/** Share: a sheet of paper folds into a plane and glides off the top right of the screen. Purely visual, so it never blocks the share. */
export function paperPlane(paper = '#fffdf0') {
  if (still()) return;
  const W = 150, H = 190, x = window.innerWidth / 2 - W / 2, y = window.innerHeight * 0.52 - H / 2;
  const host = hostAt(new DOMRect(x, y, W, H));
  const lift = sized(host), body = sized(lift, { backgroundColor: paper, boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.18)', borderRadius: '6px' });
  document.body.appendChild(host);
  const flyX = window.innerWidth * 0.7, flyY = -(window.innerHeight * 0.75);
  body.animate([
    { clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%)', transform: 'scale(1) rotate(0deg)', opacity: 1, borderRadius: '6px' },
    { clipPath: 'polygon(0 14%, 100% 50%, 0 86%, 22% 50%)', transform: 'scale(0.62, 0.5) rotate(-8deg)', opacity: 1, offset: 0.3, borderRadius: '0px' },
    { clipPath: 'polygon(0 14%, 100% 50%, 0 86%, 22% 50%)', transform: 'scale(0.4, 0.3) rotate(-30deg)', opacity: 0, borderRadius: '0px' },
  ], { duration: 900, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'both' });
  host.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${flyX}px)` }], { duration: 900, delay: 220, easing: 'cubic-bezier(.4, 0, .9, .6)', fill: 'both' });
  lift.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(26px)', offset: 0.3 }, { transform: `translateY(${flyY}px)` }], { duration: 900, delay: 220, easing: 'cubic-bezier(.3, 0, .8, .6)', fill: 'both' });
  setTimeout(() => host.remove(), 1400);
}

/** Duplicate: a light bar sweeps down the card like a copier, with a faint flash. */
export function photocopy(el: HTMLElement) {
  if (still()) return;
  const r = el.getBoundingClientRect();
  const host = hostAt(r);
  host.style.overflow = 'hidden'; host.style.borderRadius = '16px';
  const bar = sized(host, { position: 'absolute', left: '0', top: '0', height: '22%', backgroundImage: 'linear-gradient(transparent, rgba(255,255,255,.9) 55%, rgba(255,255,255,.55) 80%, transparent)' });
  const flash = sized(host, { position: 'absolute', inset: '0', backgroundColor: '#fff', opacity: '0' });
  document.body.appendChild(host);
  bar.animate([{ transform: 'translateY(-100%)' }, { transform: 'translateY(460%)' }], { duration: 520, easing: 'cubic-bezier(.4, 0, .3, 1)', fill: 'both' });
  flash.animate([{ opacity: 0.45 }, { opacity: 0 }], { duration: 260, delay: 80, fill: 'both' });
  setTimeout(() => host.remove(), 700);
}
