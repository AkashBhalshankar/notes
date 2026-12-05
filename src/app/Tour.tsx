import { useEffect, useRef, useState } from 'react';
import { Lock, NotebookPen, Sunrise, type LucideIcon } from 'lucide-react';
import { useUI } from './store';

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: NotebookPen, title: 'Write anything', body: 'Tap + for a note, checklist, voice note, photo or a ready-made template. Everything saves as you type.' },
  { icon: Sunrise, title: 'Today shows what matters', body: 'Bills, birthdays, exams and reminders you set appear on Today. The 🧭 Areas page holds money, health, trips and more.' },
  { icon: Lock, title: 'Your notes stay with you', body: 'Notes live only on this device and work offline. Use Settings > Backup now and then so you never lose them.' },
];

/** First-run intro: 3 screens, skippable. Shown once, can be replayed from Settings. */
export function Tour({ onClose }: { onClose: () => void }) {
  const [i, setI] = useState(0);
  const next = useRef<HTMLButtonElement>(null);
  const last = i === STEPS.length - 1;
  const s = STEPS[i];
  useEffect(() => {
    next.current?.focus();
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [i, onClose]);
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/50 p-4">
      <div role="dialog" aria-modal="true" aria-label="Welcome" className="w-full max-w-sm rounded-2xl bg-card p-6 text-center shadow-md">
        <s.icon size={48} strokeWidth={1.5} className="mx-auto text-accent" aria-hidden />
        <h2 className="mt-3 text-xl font-semibold">{s.title}</h2>
        <p className="mt-2 text-sm text-muted">{s.body}</p>
        <div className="mt-4 flex justify-center gap-1.5" aria-hidden>
          {STEPS.map((_, k) => <span key={k} className={`h-2 w-2 rounded-full ${k === i ? 'bg-accent' : 'bg-line'}`} />)}
        </div>
        <p className="sr-only" role="status">Step {i + 1} of {STEPS.length}</p>
        <div className="mt-5 flex items-center justify-between">
          <button className="px-3 py-2 text-sm text-muted" onClick={onClose}>Skip</button>
          <button ref={next} className="rounded-xl bg-accent px-5 py-2 text-onaccent" onClick={() => (last ? onClose() : setI(i + 1))}>{last ? 'Get started' : 'Next'}</button>
        </div>
      </div>
    </div>
  );
}

export function useTour() {
  const tourSeen = useUI((s) => s.tourSeen);
  const ready = useUI((s) => s.firstRunAt > 0);
  const setPref = useUI((s) => s.setPref);
  return { show: ready && !tourSeen, close: () => setPref('tourSeen', true) };
}
