import { useEffect } from 'react';
import { CalendarPlus, LayoutGrid, ListChecks, Mic, Plus, StickyNote, type LucideIcon } from 'lucide-react';
import { createNote } from '../db/queries';
import { startNote } from '../features/notes/NotesScreen';
import { haptic } from '../lib/haptics';
import { useUI } from './store';
import { fabIntent } from './fabState';

const R = 132; // arc radius in px
const ITEMS: { key: string; label: string; Icon: LucideIcon }[] = [
  { key: 'note', label: 'Note', Icon: StickyNote },
  { key: 'list', label: 'List', Icon: ListChecks },
  { key: 'voice', label: 'Voice', Icon: Mic },
  { key: 'plan', label: 'Plan', Icon: CalendarPlus },
  { key: 'pads', label: 'Pads', Icon: LayoutGrid },
];

/** The + button: fans five quick starts out in a quarter circle. Pads opens the full template gallery. */
export function FabMenu({ open, setOpen, onPads, onPlan }: { open: boolean; setOpen: (o: boolean) => void; onPads: () => void; onPlan: () => void }) {
  const openEditor = useUI((s) => s.openEditor);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, setOpen]);

  const pick = (key: string) => {
    setOpen(false); haptic(10);
    if (key === 'note') void startNote('text');
    else if (key === 'list') void startNote('checklist');
    else if (key === 'voice') { void createNote({}).then((n) => { fabIntent.voice = true; openEditor(n.id); }); }
    else if (key === 'plan') onPlan();
    else onPads();
  };

  return (
    <>
      {open && <div aria-hidden className="fixed inset-0 z-[39] bg-[#7a2e0a]/35 backdrop-in" onClick={() => setOpen(false)} />}
      <div className="fixed bottom-24 right-4 z-40 sm:right-[max(1rem,calc(50%-434px))] lg:hidden">
        <div className="relative h-14 w-14">
          {open && <p aria-hidden className="hand-text absolute -top-44 right-0 w-56 text-right text-sm font-semibold text-white">what are we writing?</p>}
          {ITEMS.map(({ key, label, Icon }, i) => {
            const a = (Math.PI * (180 - i * (90 / (ITEMS.length - 1)))) / 180;
            const x = Math.cos(a) * R, y = -Math.sin(a) * R;
            return (
              <button key={key} type="button" aria-label={label} tabIndex={open ? 0 : -1} onClick={() => pick(key)}
                className="fab-item absolute bottom-1.5 right-1.5 grid h-11 w-11 place-items-center rounded-full bg-card text-[#d9500a] shadow-lg"
                style={{ transform: open ? `translate(${x}px, ${y}px)` : 'translate(0, 0) scale(0.4)', opacity: open ? 1 : 0, pointerEvents: open ? 'auto' : 'none', transitionDelay: open ? `${i * 40}ms` : '0ms' }}>
                <Icon size={20} strokeWidth={1.8} aria-hidden />
                <span aria-hidden className="fab-lbl hand-text pointer-events-none absolute left-1/2 top-1/2 whitespace-nowrap rounded-md bg-card px-1.5 text-xs font-semibold leading-5 shadow" style={{ transform: `translate(calc(-50% + ${Math.cos(a) * 36}px), calc(-50% + ${-Math.sin(a) * 34}px))` }}>{label}</span>
              </button>
            );
          })}
          <button aria-label={open ? 'Close menu' : 'New note'} aria-haspopup="menu" aria-expanded={open} onClick={() => { setOpen(!open); haptic(8); }}
            className="fab press relative z-10 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-onaccent">
            <Plus size={28} strokeWidth={2} aria-hidden className={`transition-transform duration-300 ${open ? 'rotate-45' : ''}`} />
          </button>
        </div>
      </div>
    </>
  );
}
