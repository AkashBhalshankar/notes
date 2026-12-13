import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, Folder, HardDrive, Palette, PenLine, SlidersHorizontal, Trash2, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { addNotebook, deleteNotebook, moveNotebook, renameNotebook } from '../db/queries';
import { buildBackup, download, parseBackup, restoreBackup, stamp } from '../features/backup/backup';
import { decryptText, encryptText, isEncrypted } from '../features/backup/crypto';
import { OPEN_SHORTCUTS } from './ShortcutsSheet';
import { isIOS, isStandalone, promptInstall, usePWA } from '../features/pwa/pwa';
import { DEFAULT_CATEGORIES, loadCategories, saveCategories } from '../features/today/categories';
import type { Category } from '../db/types';
import { nanoid } from 'nanoid';
import { DEFAULT_STYLES, PLACEHOLDERS, type PostStyle } from '../features/events/post';
import { loadPostSettings, savePostHashtags, savePostSignature, savePostStyles } from '../features/events/postSettings';
import { Segmented, Wordmark } from '../components/ui';
import { askConfirm } from '../components/Alert';
import { reveal } from '../lib/viewTransition';
import { loadPrefs, useUI, type AppFont, type Desk, type Look } from './store';
import { APP_NAME, TAGLINE } from '../config';
import { Trophies } from '../features/xp/Trophies';
import { blip } from '../lib/sound';
import { loadWhisper, whisperSupported } from '../features/media/whisper';

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="row flex items-center justify-between gap-3 py-3">
      <span>{label}{hint && <span className="block text-xs text-muted">{hint}</span>}</span>{children}
    </label>
  );
}
const ICONS: Record<string, LucideIcon> = { Install: Download, Appearance: Palette, Editor: PenLine, Notebooks: Folder, Backup: HardDrive };
/** A settings group. With `fold` it starts closed, so long editors do not bury the rest. */
const Section = ({ title, children, fold }: { title: string; children: React.ReactNode; fold?: boolean }) => {
  const Icon = ICONS[title] ?? SlidersHorizontal;
  const [open, setOpen] = useState(!fold);
  const head = (
    <>
      <span className="grid h-7 w-7 place-items-center rounded-lg text-accent" style={{ background: 'color-mix(in srgb, var(--accent) 12%, transparent)' }}><Icon size={16} aria-hidden /></span>{title}
      {fold && <ChevronDown size={16} className={`ml-auto text-muted transition-transform ${open ? '' : '-rotate-90'}`} aria-hidden />}
    </>
  );
  return (
    <section className="mb-4">
      <h2 className="mb-2 text-sm font-semibold text-ink">
        {fold
          ? <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="press flex w-full items-center gap-2 text-left">{head}</button>
          : <span className="flex items-center gap-2">{head}</span>}
      </h2>
      {open && <div className="soft-card px-4">{children}</div>}
    </section>
  );
};
const select = 'rounded-lg border border-line bg-paper px-2 py-1.5';
const mb = (n: number) => `${(n / 1048576).toFixed(n > 1e8 ? 0 : 1)} MB`;

export function SettingsScreen() {
  const ui = useUI();
  const install = usePWA((s) => s.install);
  const notebooks = useLiveQuery(() => db.notebooks.orderBy('order').toArray(), []) ?? [];
  const [name, setName] = useState('');
  const post = useLiveQuery(loadPostSettings, []);
  const setStyle = (id: string, p: Partial<PostStyle>) => post && void savePostStyles(post.styles.map((s) => (s.id === id ? { ...s, ...p } : s)));
  const cats = useLiveQuery(loadCategories, []) ?? DEFAULT_CATEGORIES;
  const setCat = (id: string, p: Partial<Category>) => void saveCategories(cats.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const [busy, setBusy] = useState(false);
  const [voicePct, setVoicePct] = useState<number | null>(null);
  const [usage, setUsage] = useState<{ used: number; quota: number } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const [pass, setPass] = useState('');

  useEffect(() => {
    navigator.storage?.estimate?.().then((e) => e.quota && setUsage({ used: e.usage ?? 0, quota: e.quota })).catch(() => {});
  }, []);

  const doBackup = async () => {
    setBusy(true);
    try {
      const json = JSON.stringify(await buildBackup());
      if (pass && pass.length < 6) { ui.showToast('Use a passphrase of at least 6 characters'); setBusy(false); return; }
      download(`notes-backup-${stamp()}.json`, pass ? await encryptText(json, pass) : json, 'application/json');
      ui.setPref('lastBackupAt', Date.now());
      ui.showToast('Backup saved to your downloads');
    } catch { ui.showToast('Backup failed'); }
    setBusy(false);
  };
  const doRestore = async (f: File) => {
    setBusy(true);
    try {
      let text = await f.text();
      if (isEncrypted(text)) {
        if (!pass) { ui.showToast('This backup is encrypted. Type its passphrase first, then pick the file again.'); setBusy(false); if (file.current) file.current.value = ''; return; }
        text = await decryptText(text, pass);
      }
      const r = await restoreBackup(parseBackup(text));
      await loadPrefs();
      ui.showToast(`Restored: ${r.added} new, ${r.updated} updated, ${r.skipped} unchanged`);
    } catch (e) { ui.showToast((e as Error).message || 'Restore failed'); }
    setBusy(false);
    if (file.current) file.current.value = '';
  };

  const last = ui.lastBackupAt ? new Date(ui.lastBackupAt).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : 'never';
  const pct = usage ? usage.used / usage.quota : 0;

  return (
    <div className="px-3 pb-32">
      <div className="mb-3 flex items-center gap-1">
        <Link to="/" aria-label="Back to notes" className="tap">←</Link>
        <h1 className="text-xl font-semibold">Settings</h1>
      </div>

      {(install || (isIOS() && !isStandalone())) && (
        <Section title="Install">
          {install ? (
            <button className="w-full py-3 text-left font-medium text-accent" onClick={() => void promptInstall()}>Install app</button>
          ) : (
            <p className="py-3 text-sm">To install on iPhone or iPad: tap Share, then “Add to Home Screen”.</p>
          )}
        </Section>
      )}

      <Section title="Backup">
        <p className="pt-3 text-sm text-muted">Your notes live only on this device. Last backup: {last}.</p>
        <label className="block pt-3 text-sm">Passphrase (optional)
          <input type="password" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Encrypts the backup file" className="mt-1 w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm" />
        </label>
        <p className="pt-1 text-xs text-muted">Leave empty for a plain file. If you forget the passphrase, an encrypted backup cannot be opened.</p>
        <div className="flex gap-2 py-3">
          <button disabled={busy} onClick={() => void doBackup()} className="rounded-lg bg-accent px-4 py-2 text-sm text-onaccent disabled:opacity-50">Back up now</button>
          <button disabled={busy} onClick={() => file.current?.click()} className="rounded-lg border border-line px-4 py-2 text-sm disabled:opacity-50">Restore from file</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && void doRestore(e.target.files[0])} />
        </div>
        <Row label="Weekly backup reminder"><input type="checkbox" checked={ui.backupReminder} onChange={(e) => ui.setPref('backupReminder', e.target.checked)} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <p className="pb-3 text-xs text-muted">Restore merges with your current notes. Nothing is duplicated, and newer edits win.</p>
      </Section>

      <Section title="Appearance">
        <div className="py-3" aria-label="Preview">
          <div className="rounded-2xl border border-line p-3" style={{ background: 'var(--c2)' }}>
            <p className="font-semibold" style={{ fontFamily: 'Georgia, serif' }}>Weekend plan</p>
            <p className="mt-1 text-sm">Pick up books, call mom, book the 6 pm movie.</p>
            <div className="mt-2 flex items-center gap-2"><span className="badge">Personal</span><span className="badge">#todo</span>
              <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-medium text-onaccent">Accent</span></div>
          </div>
        </div>
        <div className="row flex items-center justify-between gap-3 py-3"><span>Theme</span>
          <Segmented label="Theme" value={ui.theme} options={[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark'], ['sunset', 'Sunset']]} onChange={(v) => reveal(() => ui.setPref('theme', v))} /></div>
        <div className="row flex items-center justify-between gap-3 py-3"><span>Layout</span>
          <Segmented label="Layout" value={ui.layout} options={[['grid', 'Grid'], ['list', 'List'], ['board', 'Board']]} onChange={(v) => ui.setPref('layout', v)} /></div>
        <Row label="Look"><select aria-label="Look" value={ui.look} onChange={(e) => { const v = e.target.value as Look; reveal(() => ui.setPref('look', v)); }} className={select}>
          <option value="sticky">Sticky wall</option><option value="ios">iOS</option><option value="paper">Calm paper</option><option value="modern">Clean modern</option><option value="bold">Dark and bold</option>
          <option value="lavender">Lavender</option><option value="peach">Peach</option><option value="midnight">Midnight</option></select></Row>
        <Row label="Your name" hint="Used in the greeting on the splash screen and in the daily brief"><input aria-label="Your name" value={ui.userName} maxLength={20} onChange={(e) => ui.setPref('userName', e.target.value)} placeholder="Optional" className={`${select} w-36`} /></Row>
        <Row label="Festival theme" hint="A greeting card on Today around Diwali, Holi, Christmas and other festivals. Moon-based dates can be a day off."><input type="checkbox" aria-label="Festival theme" checked={ui.festivalSkins} onChange={(e) => ui.setPref('festivalSkins', e.target.checked)} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <Row label="Accurate voice typing" hint={voicePct !== null ? `Downloading the voice model… ${voicePct}%` : 'Finds your language by itself (Hindi, Telugu, English and mixed) and works offline. Downloads about 80 MB once. Slower than the browser service on older phones.'}><input type="checkbox" aria-label="Accurate voice typing" disabled={voicePct !== null} checked={ui.accurateVoice} onChange={async (e) => {
          if (!e.target.checked) { ui.setPref('accurateVoice', false); return; }
          if (!whisperSupported()) { ui.showToast('This browser cannot run the voice model.'); return; }
          if (!(await askConfirm('Download the voice model (about 80 MB) from Hugging Face? It is saved on this phone. After that, speech is turned into text on the phone and the audio is never sent anywhere. Use Wi-Fi if you can.', { ok: 'Download' }))) return;
          setVoicePct(0);
          try { await loadWhisper(setVoicePct); ui.setPref('accurateVoice', true); ui.showToast('Accurate voice is on'); }
          catch { ui.showToast('Download failed. Check your connection and try again.'); }
          finally { setVoicePct(null); }
        }} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <Row label="Daily brief" hint="A morning notification when you open the app: reminders, open tasks, birthdays"><input type="checkbox" aria-label="Daily brief" checked={ui.dailyBrief} onChange={async (e) => {
          const on = e.target.checked;
          if (on && typeof Notification !== 'undefined' && Notification.permission === 'default') await Notification.requestPermission();
          if (on && typeof Notification !== 'undefined' && Notification.permission === 'denied') { ui.setPref('dailyBrief', false); return; }
          ui.setPref('dailyBrief', on); ui.setPref('lastBriefDay', '');
        }} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <Row label="App font" hint="Changes the text across the whole app. Each note can still have its own style."><select aria-label="App font" value={ui.appFont} onChange={(e) => ui.setPref('appFont', e.target.value as AppFont)} className={select}>
          <option value="neat">Neat print</option><option value="hand">System handwriting</option><option value="messy">Messy hand</option><option value="clean">Clean sans</option><option value="serif">Serif</option><option value="rounded">Rounded</option><option value="mono">Monospace</option></select></Row>
        <Row label="Desk background"><select aria-label="Desk background" value={ui.desk} onChange={(e) => ui.setPref('desk', e.target.value as Desk)} className={select}>
          <option value="dots">Dots</option><option value="grid">Grid</option><option value="cork">Cork board</option><option value="linen">Linen</option><option value="grain">Paper grain</option><option value="plain">Plain</option></select></Row>
        <Row label="Accent colour">
          <span className="flex items-center gap-1.5">
            {['#a8431f', '#2563eb', '#0f766e', '#7c3aed', '#be185d', '#b6f24a'].map((c) => (
              <button key={c} aria-label={`Accent ${c}`} aria-pressed={ui.accent === c} onClick={() => ui.setPref('accent', c)}
                className="press h-6 w-6 rounded-full border border-line" style={{ background: c, boxShadow: ui.accent === c ? '0 0 0 2px var(--card), 0 0 0 4px var(--accent)' : undefined }} />
            ))}
            <button className="press ml-1 text-xs text-accent" onClick={() => ui.setPref('accent', '')}>Reset</button>
          </span>
        </Row>
        <Row label="Reduce motion"><input type="checkbox" aria-label="Reduce motion" checked={ui.reduceMotion} onChange={(e) => ui.setPref('reduceMotion', e.target.checked)} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <Row label="Reduce transparency"><input type="checkbox" aria-label="Reduce transparency" checked={ui.reduceTransparency} onChange={(e) => ui.setPref('reduceTransparency', e.target.checked)} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <Row label="High contrast"><input type="checkbox" aria-label="High contrast" checked={ui.contrast} onChange={(e) => ui.setPref('contrast', e.target.checked)} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <Row label="Sounds"><input type="checkbox" aria-label="Sounds" checked={ui.sounds} onChange={(e) => ui.setPref('sounds', e.target.checked)} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <div className="row py-3">
          <p className="mb-2">Desk colour <span className="text-xs text-muted">(Sticky look)</span></p>
          <div role="radiogroup" aria-label="Desk colour" className="flex flex-wrap gap-2.5">
            {([['sky', 'Cream', '#fffbea'], ['mint', 'Mint', '#e8f5ee'], ['blush', 'Blush', '#fbeef0'], ['lilac', 'Lilac', '#f1ecfb'], ['sand', 'Sand', '#f3efe8'], ['slate', 'Slate', '#e9edf2'], ['graphite', 'Graphite', 'linear-gradient(135deg,#e6e8ec 50%,#16181d 50%)'], ['midnight', 'Midnight', 'linear-gradient(135deg,#e3e9f7 50%,#0f1424 50%)']] as const).map(([k, name, bg]) => (
              <button key={k} type="button" role="radio" aria-checked={ui.deskColor === k} aria-label={name} title={name} onClick={() => ui.setPref('deskColor', k)} className="palette-dot press" style={{ background: bg }} />
            ))}
          </div>
        </div>        <div className="row py-3">
          <p className="mb-2">Colour palette</p>
          <div role="radiogroup" aria-label="Colour palette" className="flex flex-wrap gap-2.5">
            {([['default', 'Original', 'conic-gradient(#ffe86a, #ffbfe3, #b9f3c8, #b8e0ff, #ffe86a)'], ['sunset', 'Sunset', 'linear-gradient(135deg,#ffd8a8,#ff9fb8)'], ['ocean', 'Ocean', 'linear-gradient(135deg,#cdeeff,#5fc0f0)'],
              ['forest', 'Forest', 'linear-gradient(135deg,#d8f0c8,#6fcf8f)'], ['lilac', 'Lilac', 'linear-gradient(135deg,#e6dcff,#b399ff)'], ['candy', 'Candy', 'linear-gradient(135deg,#ffc2e6,#c2f0ff)'], ['mono', 'Mono', 'linear-gradient(135deg,#f2f2f2,#9a9a9a)']] as const).map(([k, name, bg]) => (
              <button key={k} type="button" role="radio" aria-checked={ui.palette === k} aria-label={name} title={name} onClick={() => ui.setPref('palette', k)} className="palette-dot press" style={{ background: bg }} />
            ))}
          </div>
        </div>
        <Row label="Sound style" hint="Used for taps, delete and archive sounds">
          <select aria-label="Sound style" className={select} value={ui.soundPack} onChange={(e) => { ui.setPref('soundPack', e.target.value as 'paper' | 'soft' | 'retro'); setTimeout(() => blip('done'), 60); }}>
            <option value="paper">Paper</option><option value="soft">Soft</option><option value="retro">Retro arcade</option>
          </select>
        </Row>
        <div className="row flex items-center justify-between gap-3 py-3"><span>Text size</span>
          <Segmented label="Text size" value={ui.textSize} options={[['small', 'S'], ['medium', 'M'], ['large', 'L'], ['system', 'Auto']]} onChange={(v) => ui.setPref('textSize', v)} /></div>
        <Row label="Welcome tour"><button className={select} onClick={() => ui.setPref('tourSeen', false)}>Show again</button></Row>
      </Section>

      <Section title="Trophies" fold><Trophies /></Section>

      <Section title="Editor" fold>
        <Row label="Panic cover" hint="Touch the screen with three fingers and a plain calculator covers your notes. Press and hold the display to come back"><input type="checkbox" aria-label="Panic cover" checked={ui.panic} onChange={(e) => ui.setPref('panic', e.target.checked)} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <Row label="Heading suggestion after Enter"><input type="checkbox" checked={ui.headingPopup} onChange={(e) => ui.setPref('headingPopup', e.target.checked)} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <Row label="Hindi and Telugu typing" hint="Fonts download the first time you turn this on"><input type="checkbox" checked={ui.indic} onChange={(e) => ui.setPref('indic', e.target.checked)} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <Row label="Tag new notes with my location" hint="Asks your phone for permission. Stays on this device, shown in exports only if you agree"><input type="checkbox" aria-label="Tag new notes with my location" checked={ui.geoNew} onChange={(e) => ui.setPref('geoNew', e.target.checked)} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <Row label="Sparkle trail" hint="Desktop only. A little sparkle follows the mouse"><input type="checkbox" aria-label="Sparkle trail" checked={ui.trail} onChange={(e) => ui.setPref('trail', e.target.checked)} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <Row label="Show holidays on the calendar" hint="Fixed-date Indian days such as Republic Day. Festivals that follow the moon are not included"><input type="checkbox" aria-label="Show holidays on the calendar" checked={ui.festivals} onChange={(e) => ui.setPref('festivals', e.target.checked)} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
        <Row label="Vibration feedback" hint="Android Chrome only"><input type="checkbox" checked={ui.haptics} onChange={(e) => ui.setPref('haptics', e.target.checked)} className="switch h-5 w-5 accent-[var(--accent)]" /></Row>
      </Section>

      <Section title="Keyboard" fold>
        <div className="flex items-center justify-between py-3 text-sm"><span>Shortcuts cheat sheet (press ? anywhere)</span><button className="rounded-lg border border-line px-3 py-1.5" onClick={() => window.dispatchEvent(new Event(OPEN_SHORTCUTS))}>Show</button></div>
      </Section>

      <Section title="Notebooks" fold>
        <ul className="space-y-2 py-3">
          {notebooks.map((nb, i) => (
            <li key={nb.id} className="flex items-center gap-1">
              <span>{nb.emoji}</span>
              <input aria-label="Notebook name" defaultValue={nb.name} onBlur={(e) => e.target.value.trim() && void renameNotebook(nb.id, e.target.value.trim())} className={`${select} min-w-0 flex-1 text-sm`} />
              <button aria-label="Move up" disabled={i === 0} className="tap disabled:opacity-30" onClick={() => void moveNotebook(nb.id, -1)}>↑</button>
              <button aria-label="Move down" disabled={i === notebooks.length - 1} className="tap disabled:opacity-30" onClick={() => void moveNotebook(nb.id, 1)}>↓</button>
              <button aria-label="Delete notebook" className="tap" onClick={() => { void askConfirm(`Delete notebook "${nb.name}"? Its notes are kept.`, { ok: 'Delete' }).then((ok) => { if (ok) void deleteNotebook(nb.id); }); }}><Trash2 size={16} strokeWidth={1.5} aria-hidden /></button>
            </li>
          ))}
        </ul>
        <form className="flex gap-2 pb-3" onSubmit={(e) => { e.preventDefault(); if (name.trim()) { void addNotebook(name.trim()); setName(''); } }}>
          <input aria-label="New notebook" placeholder="New notebook" value={name} onChange={(e) => setName(e.target.value)} className={`${select} min-w-0 flex-1 text-sm`} />
          <button className="rounded-lg bg-accent px-3 text-sm text-onaccent">Add</button>
        </form>
      </Section>

      {post && (
        <Section title="LinkedIn post templates" fold>
          <p className="pt-3 text-xs text-muted">Placeholders: {PLACEHOLDERS.join(' ')}. A line is dropped when its section is switched off or empty.</p>
          <ul className="space-y-4 py-3">
            {post.styles.map((s) => (
              <li key={s.id} className="space-y-1.5">
                <div className="flex gap-1">
                  <input aria-label="Style name" defaultValue={s.name} onBlur={(e) => e.target.value.trim() && setStyle(s.id, { name: e.target.value.trim() })} className={`${select} min-w-0 flex-1 text-sm`} />
                  <button aria-label={`Delete ${s.name}`} disabled={post.styles.length < 2} className="tap disabled:opacity-30" onClick={() => void savePostStyles(post.styles.filter((x) => x.id !== s.id))}><Trash2 size={16} strokeWidth={1.5} aria-hidden /></button>
                </div>
                <textarea aria-label={`Text of ${s.name}`} rows={5} defaultValue={s.body} onBlur={(e) => setStyle(s.id, { body: e.target.value })} className={`${select} w-full text-sm`} />
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  {(['takeaways', 'people', 'hashtags', 'signature'] as const).map((k) => (
                    <label key={k} className="flex items-center gap-1"><input type="checkbox" checked={s.sections[k]} onChange={(e) => setStyle(s.id, { sections: { ...s.sections, [k]: e.target.checked } })} className="accent-[var(--accent)]" />{k}</label>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex gap-2 pb-3">
            <button className="rounded-lg border border-line px-3 py-1.5 text-sm" onClick={() => void savePostStyles([...post.styles, { id: nanoid(6), name: 'My style', body: 'Great time at {event}!\n\n{takeaways}\n\n{hashtags}\n\n{signature}', sections: { takeaways: true, people: true, hashtags: true, signature: true } }])}>Add style</button>
            <button className="rounded-lg border border-line px-3 py-1.5 text-sm" onClick={() => { void askConfirm('Reset post styles to the defaults?', { ok: 'Reset' }).then((ok) => { if (ok) void savePostStyles(DEFAULT_STYLES); }); }}>Reset to defaults</button>
          </div>
          <Row label="Default hashtags" hint="Separated by spaces"><input defaultValue={post.hashtags} onBlur={(e) => void savePostHashtags(e.target.value)} className={`${select} w-44`} /></Row>
          <Row label="Signature line"><input defaultValue={post.signature} onBlur={(e) => void savePostSignature(e.target.value)} className={`${select} w-44`} /></Row>
        </Section>
      )}

      <Section title="Templates">
        <Link to="/templates" className="flex items-center justify-between py-3">Create and edit templates<span aria-hidden>›</span></Link>
      </Section>

      <Section title="Expense and shopping categories" fold>
        <p className="pt-3 text-xs text-muted">Quick-add and the Expense template pick a category when a keyword matches. Keywords are separated by commas.</p>
        <ul className="space-y-3 py-3">
          {cats.map((c) => (
            <li key={c.id} className="space-y-1.5">
              <div className="flex items-center gap-1">
                <input aria-label="Icon" defaultValue={c.icon} maxLength={2} onBlur={(e) => setCat(c.id, { icon: e.target.value })} className={`${select} w-12 text-center`} />
                <input aria-label="Category name" defaultValue={c.name} onBlur={(e) => e.target.value.trim() && setCat(c.id, { name: e.target.value.trim() })} className={`${select} min-w-0 flex-1 text-sm`} />
                <button aria-label={`Delete ${c.name}`} className="tap" onClick={() => void saveCategories(cats.filter((x) => x.id !== c.id))}><Trash2 size={16} strokeWidth={1.5} aria-hidden /></button>
              </div>
              <input aria-label={`Keywords for ${c.name}`} defaultValue={c.keywords.join(', ')} onBlur={(e) => setCat(c.id, { keywords: e.target.value.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean) })} className={`${select} w-full text-sm`} />
            </li>
          ))}
        </ul>
        <div className="flex gap-2 pb-3">
          <button className="rounded-lg border border-line px-3 py-1.5 text-sm" onClick={() => void saveCategories([...cats, { id: nanoid(6), name: 'New category', icon: '📦', keywords: [] }])}>Add category</button>
          <button className="rounded-lg border border-line px-3 py-1.5 text-sm" onClick={() => { void askConfirm('Reset categories to the defaults?', { ok: 'Reset' }).then((ok) => { if (ok) void saveCategories(DEFAULT_CATEGORIES); }); }}>Reset to defaults</button>
        </div>
      </Section>

      <section className="soft-card mb-5 px-4 py-4 text-center" aria-label="About">
        <img src="/icons/icon-192.png" alt="" className="mx-auto h-16 w-16 rounded-2xl shadow-md" />
        <p className="mt-2 text-xl font-black"><Wordmark /></p>
        <p className="hand-text text-sm text-muted">{TAGLINE}</p>
        <p className="text-xs text-muted">{APP_NAME} · works offline · your notes stay on this device</p>
      </section>

      <Section title="Storage and privacy">
        {usage && (
          <div className="py-3 text-sm">
            <p>Using {mb(usage.used)} of about {mb(usage.quota)}.</p>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/10"><div className="h-full bg-accent" style={{ width: `${Math.max(1, pct * 100)}%` }} /></div>
            {pct > 0.8 && <p className="mt-1 text-accent">Storage is almost full. Back up and remove old attachments.</p>}
          </div>
        )}
        <p className="py-3 text-xs text-muted">No account, no tracking, no network calls. Everything stays in this browser. <Link to="/privacy" className="text-accent underline">Privacy policy</Link>.{isIOS() && ' On iPhone, Safari may clear data for sites you do not use; back up often, and reminders only work while the app is open.'}</p>
      </Section>
    </div>
  );
}

