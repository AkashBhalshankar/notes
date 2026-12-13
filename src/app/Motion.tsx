import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useUI } from './store';
import { blip, setSoundPack } from '../lib/sound';
import { haptic } from '../lib/haptics';
import { loadHandFonts } from '../lib/fonts';

const TABS = ['/', '/today', '/archive', '/trash'];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.reduceMotion === 'true';

/** Small floating dot or spark that fades away. */
function speck(x: number, y: number, bg: string, size: number, rise: number) {
  const d = document.createElement('span');
  Object.assign(d.style, { position: 'fixed', left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px`, borderRadius: '50%', background: bg, pointerEvents: 'none', zIndex: '300' });
  document.body.appendChild(d);
  d.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 0.9 }, { transform: `translate(-50%,${-50 - rise}%) scale(.2)`, opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => d.remove();
}

/** App-wide gestures and ambient motion. Renders nothing. */
export function Motion() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const trail = useUI((s) => s.trail);
  const soundPack = useUI((s) => s.soundPack);
  useEffect(() => setSoundPack(soundPack), [soundPack]);
  const palette = useUI((s) => s.palette);
  useEffect(() => { document.documentElement.dataset.palette = palette; }, [palette]);
  const deskColor = useUI((s) => s.deskColor);
  useEffect(() => { document.documentElement.dataset.deskColor = deskColor; }, [deskColor]);
  const appFont = useUI((s) => s.appFont);
  useEffect(() => {
    document.documentElement.dataset.appFont = appFont;
    if (appFont === 'neat' || appFont === 'messy') loadHandFonts();
  }, [appFont]);

  // Swipe sideways on empty space to change tab. Swipe in from the left edge to go back.
  useEffect(() => {
    let s: { x: number; y: number; t: number; edge: boolean; ok: boolean } | null = null;
    const start = (e: TouchEvent) => {
      const t = e.touches[0]; const el = e.target as Element;
      const busy = !!document.querySelector('[role="dialog"]') || useUI.getState().editingId;
      const skip = !!el.closest?.('article, input, textarea, select, .ProseMirror, .strip, [data-wb], canvas, [role="slider"], [data-no-swipe]');
      s = { x: t.clientX, y: t.clientY, t: Date.now(), edge: t.clientX < 22, ok: !busy && !skip };
    };
    const end = (e: TouchEvent) => {
      const a = s; s = null; if (!a) return;
      const t = e.changedTouches[0]; const dx = t.clientX - a.x, dy = t.clientY - a.y;
      if (Date.now() - a.t > 700 || Math.abs(dy) > 60 || Math.abs(dx) < 80) return;
      if (a.edge && dx > 0) {
        if (useUI.getState().editingId || document.querySelector('[role="dialog"]')) return; // the editor handles its own back swipe
        if (pathname !== '/' && history.length > 1) { haptic(8); navigate(-1); }
        return;
      }
      const i = TABS.indexOf(pathname);
      if (!a.ok || i < 0) return;
      const to = TABS[i + (dx < 0 ? 1 : -1)];
      if (to) { haptic(8); blip('swish'); navigate(to); }
    };
    addEventListener('touchstart', start, { passive: true }); addEventListener('touchend', end, { passive: true });
    return () => { removeEventListener('touchstart', start); removeEventListener('touchend', end); };
  }, [navigate, pathname]);

  // Shake the phone to undo the last delete or archive while its toast is showing.
  useEffect(() => {
    let last = 0;
    const h = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity; if (!a) return;
      const g = Math.abs(a.x ?? 0) + Math.abs(a.y ?? 0) + Math.abs(a.z ?? 0);
      if (g < 42 || Date.now() - last < 1500) return;
      last = Date.now();
      const { toast, hideToast } = useUI.getState();
      if (!toast?.undo) return;
      toast.undo(); hideToast(); haptic([20, 40, 20]); blip('sparkle');
      void import('../lib/burst').then((m) => m.burst(innerWidth / 2, innerHeight / 2));
    };
    addEventListener('devicemotion', h);
    return () => removeEventListener('devicemotion', h);
  }, []);

  // Tilt the phone and tape and pins shift a little, like they sit above the paper.
  useEffect(() => {
    if (calm() || !('DeviceOrientationEvent' in window) || !matchMedia('(pointer: coarse)').matches) return;
    let raf = 0;
    const h = (e: DeviceOrientationEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const gx = Math.max(-1, Math.min(1, (e.gamma ?? 0) / 30)), gy = Math.max(-1, Math.min(1, ((e.beta ?? 45) - 45) / 30));
        document.documentElement.style.setProperty('--gx', gx.toFixed(2)); document.documentElement.style.setProperty('--gy', gy.toFixed(2));
      });
    };
    addEventListener('deviceorientation', h);
    return () => { removeEventListener('deviceorientation', h); cancelAnimationFrame(raf); };
  }, []);

  // A little ink dot flicks off the caret while typing in the editor.
  useEffect(() => {
    let last = 0;
    const h = (e: KeyboardEvent) => {
      if (calm() || e.key.length !== 1 || Date.now() - last < 90 || !(e.target as Element)?.closest?.('.ProseMirror')) return;
      last = Date.now();
      const r = getSelection()?.rangeCount ? getSelection()!.getRangeAt(0).getClientRects()[0] : undefined;
      if (r) speck(r.right + 2, r.top + r.height * 0.7, 'var(--accent)', 4, 120);
    };
    addEventListener('keyup', h);
    return () => removeEventListener('keyup', h);
  }, []);

  // Optional sparkle that follows the mouse on desktop.
  useEffect(() => {
    if (!trail || calm() || !matchMedia('(hover: hover)').matches) return;
    let last = 0;
    const hues = ['#f5b83d', '#ec6c9a', '#5aa9f0', '#34c38f'];
    const h = (e: MouseEvent) => {
      if (Date.now() - last < 40) return; last = Date.now();
      speck(e.clientX + (Math.random() - 0.5) * 8, e.clientY + (Math.random() - 0.5) * 8, hues[Math.floor(Math.random() * hues.length)], 5 + Math.random() * 4, 60);
    };
    addEventListener('mousemove', h, { passive: true });
    return () => removeEventListener('mousemove', h);
  }, [trail]);

  return null;
}
