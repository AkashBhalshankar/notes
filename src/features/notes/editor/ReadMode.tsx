import { useEffect } from 'react';
import { X } from 'lucide-react';
import { sanitizeHtml } from '../../../lib/text';

/** Quiet full-screen reading view: large text, no toolbar. The page turns in when it opens. */
export function ReadMode({ title, html, font, emoji, onClose }: { title: string; html: string; font: string; emoji?: string; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [onClose]);
  return (
    <div role="dialog" aria-label="Reading mode" className="month-flip fixed inset-0 z-[75] overflow-y-auto bg-paper text-ink">
      <button type="button" aria-label="Close reading mode" onClick={onClose} className="press fixed right-3 top-[max(0.75rem,env(safe-area-inset-top))] grid h-10 w-10 place-items-center rounded-full border border-line bg-card"><X size={18} aria-hidden /></button>
      <article className={`mx-auto max-w-[34rem] px-6 pb-24 pt-[max(4rem,calc(env(safe-area-inset-top)+3rem))] f-${font}`}>
        {title && <h1 className="mb-5 text-3xl font-semibold leading-tight">{emoji && <span aria-hidden className="mr-2">{emoji}</span>}{title}</h1>}
        <div className="read-body text-xl leading-relaxed" dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />
      </article>
    </div>
  );
}
