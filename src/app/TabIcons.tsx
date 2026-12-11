import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { CountUp } from '../components/Anim';

/** How many notes sit in Archive and Trash, for the tab bar. */
export function useShelfCounts() {
  return useLiveQuery(async () => {
    const all = await db.notes.toArray();
    return { archive: all.filter((n) => n.archived && n.deletedAt === undefined).length, trash: all.filter((n) => n.deletedAt !== undefined).length };
  }, []) ?? { archive: 0, trash: 0 };
}

/** Trash can that fills with paper as the count grows and tilts its lid open when it has something in it. */
export function TrashTabIcon({ count, active }: { count: number; active: boolean }) {
  const fill = Math.min(1, count / 12);
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <defs><clipPath id="trash-fill"><rect x="0" y={19 - fill * 12} width="24" height="24" /></clipPath></defs>
      <path d="M6 8l1 12h10l1-12" fill="currentColor" fillOpacity={0.14} />
      {count > 0 && <path d="M6.6 8l.4 12h10l.4-12z" fill="currentColor" fillOpacity={0.35} clipPath="url(#trash-fill)" stroke="none" />}
      <path d="M6 8l1 12h10l1-12" />
      <g className={count > 0 ? 'trash-lid-open' : ''} style={{ transformOrigin: '5px 6px', transformBox: 'view-box' }}><path d="M4 6h16" /><path d="M9.5 6V4h5v2" /></g>
    </svg>
  );
}

/** Small count on a tab. Rolls up and down when the number changes. */
export function TabBadge({ n }: { n: number }) {
  if (n <= 0) return null;
  return <span aria-label={`${n} notes`} className="tab-badge"><CountUp value={n} ms={450} /></span>;
}
