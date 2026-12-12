import { useRef, type PointerEvent as RPE } from 'react';

/** Drag a bottom sheet down to close it. Spread the returned props on the sheet; it only reacts to a drag that starts at the top. */
export function useSwipeClose(onClose: () => void) {
  const st = useRef<{ y: number; el: HTMLElement; dy: number } | null>(null);
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.reduceMotion === 'true';
  return {
    onPointerDown(e: RPE<HTMLElement>) {
      const el = e.currentTarget;
      if (e.pointerType === 'mouse' || still() || el.scrollTop > 0 || (e.target as HTMLElement).closest('input,textarea,select,[contenteditable=true]')) return;
      st.current = { y: e.clientY, el, dy: 0 };
    },
    onPointerMove(e: RPE<HTMLElement>) {
      const s = st.current; if (!s) return;
      const dy = Math.max(0, e.clientY - s.y);
      if (dy > 6 && !s.el.hasPointerCapture(e.pointerId)) s.el.setPointerCapture(e.pointerId);
      s.dy = dy;
      s.el.style.transition = 'none';
      s.el.style.transform = `translateY(${dy}px)`;
    },
    onPointerUp() {
      const s = st.current; st.current = null; if (!s) return;
      s.el.style.transition = 'transform .25s cubic-bezier(.22,1,.36,1)';
      if (s.dy > 110) { s.el.style.transform = 'translateY(110%)'; window.setTimeout(onClose, 180); } else s.el.style.transform = '';
    },
    onPointerCancel() { const s = st.current; st.current = null; if (s) { s.el.style.transition = 'transform .25s'; s.el.style.transform = ''; } },
  };
}
