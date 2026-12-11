import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Link, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, LazyMotion, MotionConfig, domAnimation } from 'framer-motion';
import { Archive, CalendarDays, Compass, RefreshCw, LayoutGrid, List, Moon, NotebookText, Plus, Settings, Sun, SunMoon, Sunrise, Trash2 } from 'lucide-react';
import { APP_NAME } from '../config';
import { db, seedDefaults } from '../db/db';
import { purgeTrash } from '../db/queries';
import { Toast, IconButton, PageSkeleton, Wordmark } from '../components/ui';
import { NotesScreen, startNote } from '../features/notes/NotesScreen';
const loadEditor = () => import('../features/notes/editor/EditorSheet').then((m) => ({ default: m.EditorSheet }));
const EditorSheet = lazy(loadEditor);
import { applyPrefs, loadPrefs, useUI } from './store';
const SettingsScreen = lazy(() => import('./SettingsScreen').then((m) => ({ default: m.SettingsScreen })));
import { ErrorBoundary } from '../components/ErrorBoundary';
import { Tour, useTour } from './Tour';
import { initPWA } from '../features/pwa/pwa';
import { createNote } from '../db/queries';
import { SNOOZES, fireDue, fireDueDates, fireDuePeople, snoozeReminder } from '../features/reminders/reminders';
import { loadIndicFonts } from '../lib/fonts';
import { useTimer, loadTimerPrefs } from '../features/study/timer';
import { AreasScreen } from './AreasScreen';
const EventsScreen = lazy(() => import('../features/events/EventsScreen').then((m) => ({ default: m.EventsScreen })));
const StudyScreen = lazy(() => import('../features/study/StudyScreen').then((m) => ({ default: m.StudyScreen })));
const CalendarScreen = lazy(() => import('../features/calendar/CalendarScreen').then((m) => ({ default: m.CalendarScreen })));
const MoneyScreen = lazy(() => import('../features/money/MoneyScreen').then((m) => ({ default: m.MoneyScreen })));
const JobsScreen = lazy(() => import('../features/jobs/JobsScreen').then((m) => ({ default: m.JobsScreen })));
const HealthScreen = lazy(() => import('../features/health/HealthScreen').then((m) => ({ default: m.HealthScreen })));
const TripsScreen = lazy(() => import('../features/trips/TripsScreen').then((m) => ({ default: m.TripsScreen })));
const HomeScreen = lazy(() => import('../features/home/HomeScreen').then((m) => ({ default: m.HomeScreen })));
const GrowthScreen = lazy(() => import('../features/growth/GrowthScreen').then((m) => ({ default: m.GrowthScreen })));
const ShopScreen = lazy(() => import('../features/shop/ShopScreen').then((m) => ({ default: m.ShopScreen })));
const WorkScreen = lazy(() => import('../features/work/WorkScreen').then((m) => ({ default: m.WorkScreen })));
import { useSpendAlert } from '../features/money/alert';
import { useNudges } from '../features/work/data';
import { haptic } from '../lib/haptics';
import { reveal } from '../lib/viewTransition';
import { AlertHost } from '../components/Alert';
import { SidebarFolders } from './SidebarFolders';
import { blip } from '../lib/sound';
import { TodayScreen } from '../features/today/TodayScreen';
const TemplatesScreen = lazy(() => import('../features/templates/TemplatesScreen').then((m) => ({ default: m.TemplatesScreen })));
import { Gallery } from '../features/templates/Gallery';
import { startTemplate } from '../features/templates/create';
import { useTemplateSync } from '../features/templates/store';

const SIDE = [['/', 'Notes', NotebookText], ['/today', 'Today', Sunrise], ['/calendar', 'Calendar', CalendarDays], ['/areas', 'Areas', Compass], ['/archive', 'Archive', Archive], ['/trash', 'Trash', Trash2], ['/settings', 'Settings', Settings]] as const;
function titleFor(path: string) {
  const hit = SIDE.find(([to]) => to === path);
  if (hit) return { label: path === '/' ? APP_NAME : hit[1], Icon: hit[2] };
  const seg = path.split('/')[1] ?? '';
  return seg ? { label: seg[0].toUpperCase() + seg.slice(1), Icon: Compass } : { label: APP_NAME, Icon: NotebookText };
}
const ICON = { size: 20, strokeWidth: 1.5, 'aria-hidden': true } as const;
const NAV = [['/', 'Notes', NotebookText], ['/today', 'Today', Sunrise], ['/archive', 'Archive', Archive], ['/trash', 'Trash', Trash2]] as const;

function Shell() {
  const { theme, look, desk, accent, sounds, contrast, reduceMotion, reduceTransparency, textSize, haptics, layout, setPref, editingId, openEditor, indic } = useUI();
  const navigate = useNavigate();
  const tour = useTour();
  const { pathname } = useLocation();
  const title = titleFor(pathname);
  const navIdx = NAV.findIndex(([to]) => to === pathname);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 6);
    h(); window.addEventListener('scroll', h, { passive: true });
    return () => window.removeEventListener('scroll', h);
  }, []);
  const showToast = useUI((s) => s.showToast);
  const launched = useRef(false);
  const [fab, setFab] = useState(false);
  useTemplateSync();
  // Warm the editor chunk once the app is idle so the first note opens instantly.
  useEffect(() => {
    const idle = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 2000));
    idle(() => void loadEditor());
  }, []);
  useSpendAlert(showToast);
  useNudges(showToast);

  useEffect(() => { applyPrefs({ theme, look, desk, accent, sounds, contrast, reduceMotion, reduceTransparency, textSize, haptics }); }, [theme, look, desk, accent, sounds, contrast, reduceMotion, reduceTransparency, textSize, haptics]);
  useEffect(() => { document.documentElement.dataset.layout = layout; }, [layout]);
  useEffect(() => { if (indic) void loadIndicFonts(); }, [indic]);
  useEffect(() => {
    void loadTimerPrefs();
    const t = setInterval(() => useTimer.getState().tick(), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (theme !== 'sunset') return;
    const t = setInterval(() => applyPrefs({ theme, look, desk, accent, sounds, contrast, reduceMotion, reduceTransparency, textSize, haptics }), 300_000);
    return () => clearInterval(t);
  }, [theme, look, desk, accent, sounds, contrast, reduceMotion, reduceTransparency, textSize, haptics]);
  useEffect(() => {
    if (theme !== 'auto') return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const h = () => applyPrefs({ theme, look, desk, accent, sounds, contrast, reduceMotion, reduceTransparency, textSize, haptics });
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [theme, look, desk, accent, sounds, contrast, reduceMotion, reduceTransparency, textSize, haptics]);

  // Pull down from the top of a screen to refresh it.
  const [pull, setPull] = useState(0);
  const [spin, setSpin] = useState(false);
  useEffect(() => {
    let y0 = -1;
    const start = (e: TouchEvent) => { y0 = window.scrollY <= 0 && !document.querySelector('[role="dialog"]') ? e.touches[0].clientY : -1; };
    const move = (e: TouchEvent) => { if (y0 < 0) return; const d = e.touches[0].clientY - y0; setPull(d > 0 ? Math.min(90, d * 0.45) : 0); };
    const end = () => {
      setPull((p) => {
        if (p > 38) { haptic(10); setSpin(true); window.dispatchEvent(new Event('app-refresh')); setTimeout(() => setSpin(false), 700); }
        return 0;
      });
      y0 = -1;
    };
    window.addEventListener('touchstart', start, { passive: true });
    window.addEventListener('touchmove', move, { passive: true });
    window.addEventListener('touchend', end);
    return () => { window.removeEventListener('touchstart', start); window.removeEventListener('touchmove', move); window.removeEventListener('touchend', end); };
  }, []);

  // Tick feedback for every checkbox in the app.
  useEffect(() => {
    const h = (e: Event) => { if ((e.target as HTMLInputElement)?.type === 'checkbox') { haptic(8); blip('tick'); } };
    document.addEventListener('change', h);
    return () => document.removeEventListener('change', h);
  }, []);

  // PWA: service worker toasts, launch shortcuts (?new=), share target, weekly backup nudge. Runs once.
  useEffect(() => {
    if (launched.current) return;
    launched.current = true;
    initPWA(showToast);
    const q = new URLSearchParams(location.search);
    const kind = q.get('new');
    const shared = q.get('title') || q.get('text') || q.get('url');
    void (async () => {
      if (kind) {
        if (kind === 'journal' || kind === 'expense') await startTemplate(kind);
        else openEditor((await createNote({})).id);
      } else if (shared) {
        const parts = [q.get('text'), q.get('url')].filter(Boolean) as string[];
        const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
        const n = await createNote({ title: q.get('title') ?? '', html: parts.map((p) => `<p>${esc(p)}</p>`).join(''), text: parts.join('\n') });
        openEditor(n.id);
      }
      if (kind || shared) history.replaceState(null, '', location.pathname);
      const s = useUI.getState();
      const week = 7 * 86_400_000;
      const since = Math.max(s.lastBackupAt, s.firstRunAt);
      if (s.backupReminder && !kind && !shared && Date.now() - since > week && Date.now() - s.lastNudgeAt > 86_400_000 && (await db.notes.count()) > 0) {
        s.setPref('lastNudgeAt', Date.now());
        showToast('Back up your notes', () => navigate('/settings'), { label: 'Open backup', sticky: true });
      }
    })();
  }, [showToast, openEditor, navigate]);

  // Reminders: check every 15 s while open, and again whenever the tab becomes visible.
  useEffect(() => {
    const run = () => void fireDue((n) => {
      haptic(100);
      showToast(`🔔 ${n.title || n.text.slice(0, 60) || 'Reminder'}`, () => openEditor(n.id), {
        label: 'Open', sticky: true,
        extra: SNOOZES.map((s) => ({ label: `Snooze ${s.label}`, run: () => void snoozeReminder(n, s.ms()) })),
      });
    });
    const runPeople = () => void fireDuePeople((p) => {
      haptic(100);
      showToast(`Follow up with ${p.name}`, () => p.eventNoteId && openEditor(p.eventNoteId), { label: 'Open', sticky: true });
    });
    const runDates = () => void fireDueDates((d, lead) => {
      haptic(100);
      const when = lead === 0 ? 'today' : lead === 1 ? 'tomorrow' : `in ${lead} days`;
      showToast(d.type === 'birthday' ? `🎂 ${d.title}'s birthday is ${when}` : `📅 ${d.title} is ${when}`, () => navigate('/calendar'), { label: 'Open', sticky: true });
    });
    run(); runPeople(); runDates();
    const t = setInterval(() => { run(); runPeople(); runDates(); }, 15_000);
    const v = () => document.visibilityState === 'visible' && (run(), runPeople(), runDates());
    document.addEventListener('visibilitychange', v);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); };
  }, [showToast, openEditor, navigate]);

  // Keyboard shortcuts: N new note, / search. Esc is handled by the editor and dialogs.
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.matches('input, textarea, select, [contenteditable=true]') || e.ctrlKey || e.metaKey || editingId) return;
      if (e.key === 'n') { e.preventDefault(); void startNote('text'); }
      if (e.key === '/') { e.preventDefault(); document.getElementById('search')?.focus(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [editingId]);

  return (
    <div className="mx-auto min-h-[100dvh] max-w-[900px] lg:flex lg:max-w-[1320px]">
      <a href="#main" className="sr-only z-[100] rounded bg-accent px-3 py-2 text-onaccent focus:not-sr-only focus:fixed focus:left-2 focus:top-2">Skip to content</a>
      <aside aria-label="Sidebar" className="sticky top-0 hidden h-[100dvh] w-56 shrink-0 flex-col gap-1 border-r border-line px-3 py-5 lg:flex">
        <p className="mb-4 px-3 text-2xl font-black"><Wordmark /></p>
        {SIDE.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${isActive ? 'is-on font-semibold' : 'text-muted hover:text-ink'}`}>
            <Icon {...ICON} />{label}
          </NavLink>
        ))}
        <SidebarFolders />
        <button onClick={() => setFab(true)} className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-sm font-medium text-onaccent"><Plus size={18} strokeWidth={1.5} aria-hidden />New note</button>
      </aside>
      <div className="min-w-0 flex-1">
      <div className={`sticky top-0 z-20 flex items-center justify-between px-3 pt-[env(safe-area-inset-top)] transition-[background-color,box-shadow,backdrop-filter] duration-200 ${scrolled ? 'hdr-scrolled' : ''}`}>
        <h1 className={`app-title ${scrolled ? 'small' : ''} flex items-center gap-2 font-semibold transition-[font-size] duration-200 lg:invisible ${scrolled ? '!text-lg' : 'text-xl'}`}><span key={pathname} className="title-icon pop grid h-8 w-8 place-items-center rounded-xl text-accent" style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)' }}><title.Icon size={18} aria-hidden /></span>{title.label === APP_NAME ? <Wordmark /> : title.label}</h1>
        <div className="ml-auto flex">
          <IconButton label={layout === 'grid' ? 'Switch to list' : 'Switch to grid'} onClick={() => setPref('layout', layout === 'grid' ? 'list' : 'grid')}>{layout === 'grid' ? <List {...ICON} /> : <LayoutGrid {...ICON} />}</IconButton>
          <IconButton label={`Theme: ${theme}`} onClick={() => reveal(() => setPref('theme', theme === 'light' ? 'dark' : theme === 'dark' ? 'auto' : 'light'), window.innerWidth - 100, 28)}>{theme === 'dark' ? <Moon {...ICON} /> : theme === 'light' ? <Sun {...ICON} /> : <SunMoon {...ICON} />}</IconButton>
          <Link to="/areas" aria-label="Areas" className="tap text-muted lg:hidden"><Compass {...ICON} /></Link>
          <Link to="/settings" aria-label="Settings" className="tap text-muted lg:hidden"><Settings {...ICON} /></Link>
        </div>
      </div>

      <main id="main" tabIndex={-1} className="outline-none"><ErrorBoundary key={pathname} onReset={() => navigate('/')}><Suspense fallback={<PageSkeleton />}><div key={pathname} className="page-in"><Routes>
        <Route path="/" element={<NotesScreen view="notes" />} />
        <Route path="/archive" element={<NotesScreen view="archive" />} />
        <Route path="/today" element={<TodayScreen />} />
        <Route path="/areas" element={<AreasScreen />} />
        <Route path="/events" element={<EventsScreen />} />
        <Route path="/study" element={<StudyScreen />} />
        <Route path="/calendar" element={<CalendarScreen />} />
        <Route path="/money" element={<MoneyScreen />} />
        <Route path="/jobs" element={<JobsScreen />} />
        <Route path="/work" element={<WorkScreen />} />
        <Route path="/health" element={<HealthScreen />} />
        <Route path="/trips" element={<TripsScreen />} />
        <Route path="/home" element={<HomeScreen />} />
        <Route path="/growth" element={<GrowthScreen />} />
        <Route path="/shop" element={<ShopScreen />} />
        <Route path="/templates" element={<TemplatesScreen />} />
        <Route path="/settings" element={<SettingsScreen />} />
        <Route path="/trash" element={<NotesScreen view="trash" />} />
        <Route path="*" element={<NotesScreen view="notes" />} />
      </Routes></div></Suspense></ErrorBoundary></main>
      </div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">
        <div className="pill-nav relative mx-auto flex max-w-[460px] justify-around rounded-full px-1.5 py-1">
          {navIdx >= 0 && <div aria-hidden className="pointer-events-none absolute inset-y-1 left-1.5 right-1.5"><div className="nav-slider" style={{ width: `${100 / NAV.length}%`, transform: `translateX(${navIdx * 100}%)` }} /></div>}
          {NAV.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end className={({ isActive }) => `tap flex-1 flex-col py-1 text-[11px] ${isActive ? 'font-semibold text-accent' : 'text-muted'}`}>
              <><Icon {...ICON} strokeWidth={navIdx >= 0 && NAV[navIdx][0] === to ? 2.2 : 1.5} fill={navIdx >= 0 && NAV[navIdx][0] === to ? 'currentColor' : 'none'} fillOpacity={0.18} />{label}</>
            </NavLink>
          ))}
        </div>
      </nav>

      {!editingId && (
        <div className="fixed bottom-24 right-4 z-40 flex flex-col items-end gap-2 sm:right-[max(1rem,calc(50%-434px))] lg:hidden">
          <button aria-label="New note" aria-haspopup="dialog" onClick={() => setFab(true)}
            className="fab press flex h-14 w-14 items-center justify-center rounded-full bg-accent text-onaccent"><Plus size={28} strokeWidth={2} aria-hidden className={`transition-transform duration-200 ${fab ? 'rotate-45' : ''}`} /></button>
        </div>
      )}

      <ErrorBoundary label="The editor hit a problem." onReset={() => openEditor(undefined)}><Suspense fallback={null}><AnimatePresence>{editingId && <EditorSheet key={editingId} id={editingId} onClose={() => openEditor(undefined)} />}</AnimatePresence></Suspense></ErrorBoundary>
      {fab && <Gallery onClose={() => setFab(false)} />}
      <Toast />
      <AlertHost />
      {(pull > 4 || spin) && <div aria-hidden className="pull-dot" style={{ transform: `translate(-50%, ${spin ? 28 : pull - 18}px)`, opacity: spin ? 1 : Math.min(1, pull / 40) }}><RefreshCw size={18} className={spin ? 'animate-spin' : ''} style={spin ? undefined : { transform: `rotate(${pull * 4}deg)` }} /></div>}
      {tour.show && <Tour onClose={tour.close} />}
    </div>
  );
}

export default function App() {
  const reduceMotionPref = useUI((s) => s.reduceMotion);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    (async () => {
      await seedDefaults();
      await loadPrefs();
      await purgeTrash();
      void navigator.storage?.persist?.();
      setReady(true);
    })().catch(() => setReady(true));
  }, []);
  return ready ? <LazyMotion features={domAnimation} strict><MotionConfig reducedMotion={reduceMotionPref ? 'always' : 'user'}><BrowserRouter><Shell /></BrowserRouter></MotionConfig></LazyMotion> : null;
}
