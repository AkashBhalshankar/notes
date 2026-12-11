import { Link } from 'react-router-dom';
import { History, PanelsTopLeft, BookOpen, CalendarDays, Briefcase, Building2, CalendarHeart, Home, Mic, ShoppingBag, Sprout, Stethoscope, Wallet, type LucideIcon } from 'lucide-react';

const AREAS: { to: string; icon: LucideIcon; name: string; hint: string }[] = [
  { to: '/calendar', icon: CalendarDays, name: 'Calendar', hint: 'Month view of reminders, bills, birthdays, exams' },
  { to: '/timeline', icon: History, name: 'Timeline', hint: 'All your notes along a date line' },
  { to: '/whiteboard', icon: PanelsTopLeft, name: 'Whiteboard', hint: 'Drag notes anywhere, string joins linked notes' },
  { to: '/money', icon: Wallet, name: 'Money', hint: 'Expenses, bills, owed, splits, goals, milk and maid' },
  { to: '/jobs', icon: Briefcase, name: 'Jobs', hint: 'Application board, daily goal, prep, offers, messages' },
  { to: '/work', icon: Building2, name: 'Work', hint: 'Stand-ups, meetings, weekly report, brag doc, balance' },
  { to: '/health', icon: Stethoscope, name: 'Health', hint: 'Habits, workout and PRs, meals, medicine, records' },
  { to: '/trips', icon: CalendarHeart, name: 'Trips', hint: 'Plans, packing, budget, itinerary, memories' },
  { to: '/home', icon: Home, name: 'Home', hint: 'Renewals, family dates, household lists' },
  { to: '/growth', icon: Sprout, name: 'Growth', hint: 'Journal, goals, library, learning, reviews' },
  { to: '/shop', icon: ShoppingBag, name: 'Shopping', hint: 'Wishlist, grocery list, EMI check' },
  { to: '/events', icon: Mic, name: 'Events', hint: 'Talks, people you met, LinkedIn posts' },
  { to: '/study', icon: BookOpen, name: 'Study', hint: 'Revision cards, exams, focus timer' },
];

export function AreasScreen() {
  return (
    <div className="px-3 pb-32 pt-3">
      <h1 className="mb-3 text-xl font-semibold">Areas</h1>
      <ul className="grid grid-cols-2 gap-2.5 xl:grid-cols-3">
        {AREAS.map((a) => (
          <li key={a.to}>
            <Link to={a.to} title={a.hint} className="lift flex h-full flex-col items-start gap-2 rounded-2xl border border-line bg-card px-4 py-3.5">
              <a.icon size={22} strokeWidth={1.5} className="shrink-0 text-accent" aria-hidden />
              <span className="font-semibold">{a.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}


