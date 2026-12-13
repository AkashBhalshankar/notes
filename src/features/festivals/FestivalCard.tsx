import { useState } from 'react';
import { format } from 'date-fns';
import { useUI } from '../../app/store';
import { activeFestival } from './festivals';

const GRADIENT: Record<string, string> = {
  diwali: 'linear-gradient(135deg,#fb923c,#f43f5e)', holi: 'linear-gradient(135deg,#a855f7,#ec4899)', christmas: 'linear-gradient(135deg,#16a34a,#dc2626)',
  newyear: 'linear-gradient(135deg,#6366f1,#ec4899)', valentine: 'linear-gradient(135deg,#f43f5e,#fb7185)', ganesh: 'linear-gradient(135deg,#f59e0b,#ef4444)',
  republic: 'linear-gradient(135deg,#f97316,#16a34a)', independence: 'linear-gradient(135deg,#f97316,#16a34a)',
};

/** A greeting card at the top of Today on the days around a festival. Can be closed for the day, and turned off in Settings. */
export function FestivalCard() {
  const on = useUI((s) => s.festivalSkins);
  const name = useUI((s) => s.userName);
  const [now] = useState(() => new Date());
  const f = on ? activeFestival(now) : undefined;
  const key = f ? `a1-fest-${f.id}-${format(now, 'yyyy-MM-dd')}` : '';
  const [closed, setClosed] = useState(() => { try { return !!key && localStorage.getItem(key) === 'x'; } catch { return false; } });
  if (!f || closed) return null;
  const hi = f.greeting.replace(/\s*\S*$/u, '') || f.greeting;
  return (
    <div className="relative mb-4 rounded-2xl px-4 py-4 text-center text-white shadow-md" style={{ background: GRADIENT[f.id] ?? GRADIENT.diwali }}>
      <button aria-label="Close" className="press absolute right-2 top-2 h-7 w-7 rounded-full text-lg leading-none text-white/80" onClick={() => { try { localStorage.setItem(key, 'x'); } catch { /* shows again next time */ } setClosed(true); }}>×</button>
      <div className="text-4xl" aria-hidden>{f.emoji}</div>
      <p className="mt-1 text-base font-semibold">{hi}{name ? `, ${name}` : ''}!</p>
    </div>
  );
}
