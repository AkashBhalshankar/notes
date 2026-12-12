import { useEffect } from 'react';
import { Cake, CalendarPlus, LayoutTemplate, ListChecks, Mic, PenLine, Plus, type LucideIcon } from 'lucide-react';
import { createNote } from '../db/queries';
import { startNote } from '../features/notes/NotesScreen';
import { haptic } from '../lib/haptics';
import { useUI } from './store';
import { fabIntent } from './fabState';

const R = 176; // arc radius in px
// Each quick start has its own colour so the fan reads at a glance: [light, dark] gradient stops.
const ITEMS: { key: string; label: string; Icon: LucideIcon; c: [string, string] }[] = [
  { key: 'note', label: 'Note', Icon: PenLine, c: ['#5db8ff', '#1f7be0'] },
  { key: 'list', label: 'List', Icon: ListChecks, c: ['#5fdc9a', '#17a35f'] },
  { key: 'voice', label: 'Voice', Icon: Mic, c: ['#ff8fb8', '#e0306f'] },
  { key: 'plan', label: 'Plan', Icon: CalendarPlus, c: ['#b79cff', '#6d4fd6'] },
  { key: 'bday', label: 'Birthday', Icon: Cake, c: ['#ff9bd0', '#d6338f'] },
  { key: 'pads', label: 'Pads', Icon: LayoutTemplate, c: ['#ffd25e', '#f29a0c'] },
];

/** The + button: fans six quick starts out in a quarter circle. Pads opens the full template gallery. */
export function FabMenu({ open, setOpen, onPads, onPlan, onBirthday }: { open: boolean; setOpen: (o: boolean) => void; onPads: () => void; onPlan: () => void; onBirthday: () => void }) {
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
    else if (key === 'bday') onBirthday();
    else onPads();
  };

  return (
    <>
      {open && <div aria-hidden className="fixed inset-0 z-[39] bg-[#10182c]/45 backdrop-blur-[2px] backdrop-in" onClick={() => setOpen(false)} />}
      <div className="fixed bottom-24 right-4 z-40 sm:right-[max(1rem,calc(50%-434px))] lg:hidden">
        <div className="relative h-14 w-14">
          {open && <p aria-hidden className="hand-text absolute -top-64 right-0 w-56 text-right text-sm font-semibold text-white">what are we writing?</p>}
          {ITEMS.map(({ key, label, Icon, c }, i) => {
            const a = (Math.PI * (180 - i * (90 / (ITEMS.length - 1)))) / 180;
            const x = Math.cos(a) * R, y = -Math.sin(a) * R;
            return (
              <button key={key} type="button" aria-label={label} tabIndex={open ? 0 : -1} onClick={() => pick(key)}
                className="fab-item absolute bottom-1 right-1 grid h-[46px] w-[46px] place-items-center rounded-full text-white"
                style={{ background: `linear-gradient(${c[0]}, ${c[1]})`, boxShadow: `0 8px 16px -4px ${c[1]}99, inset 0 2px 0 rgba(255,255,255,.4), 0 0 0 2.5px rgba(255,255,255,.9)`, transform: open ? `translate(${x}px, ${y}px)` : 'translate(0, 0) scale(0.4)', opacity: open ? 1 : 0, pointerEvents: open ? 'auto' : 'none', transitionDelay: open ? `${i * 40}ms` : '0ms' }}>
                <Icon size={22} strokeWidth={2.1} aria-hidden className="fab-ico" style={{ animationDelay: `${i * 40 + 120}ms` }} />
                <span aria-hidden className="fab-lbl hand-text pointer-events-none absolute left-1/2 top-1/2 whitespace-nowrap rounded-md bg-card px-2 text-[13px] font-bold leading-6 text-ink shadow-md ring-1 ring-line" style={{ transform: `translate(calc(-50% + ${Math.cos(a) * 36}px), calc(-50% + ${-Math.sin(a) * 34}px))` }}>{label}</span>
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
