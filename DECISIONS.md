# Decisions

- **Tailwind v3** (stable config), TipTap v2.
- **Checklists** are TipTap task lists. `items` is derived from the doc on save for cards and search. Ticked items sink to the bottom on tick; "Clear done" appears when the cursor is in a list.
- **New notes** are created on open and deleted if closed empty.
- **Long-press**: with Manual sort it picks a card up for dragging; select via the card's ⋯ menu. With other sorts, long-press enters multi-select.
- **Swipe to archive** is touch only; desktop uses the ⋯ menu.
- **Masonry**: cards deal into columns in reading order so drag reorder stays predictable.
- **Home board reorder** re-deals the existing `order` values among Home notes.
- **Bottom nav** has Notes, Archive, Trash. Today is added in Phase 4 with its screen.
- **Editor** is lazy loaded to keep the first load small.
- Heading popup and haptics are toggles in Settings; prefs are stored in the `settings` table.

## Phase 2
- **PWA register type is `prompt`, not `autoUpdate`.** The spec also asks for an "Update available, tap to refresh" toast, which autoUpdate never shows. Prompt mode also avoids reloading mid-edit.
- **Settings is a page** (`/settings`), replacing the Phase 1 modal.
- **Backup is a single JSON file** with attachments as base64 (no zip dependency). Restore replaces a note only if the backup copy is newer.
- **Backup device state** (`lastBackupAt`, `lastNudgeAt`, `firstRunAt`) is not exported.
- **PDF export** renders the note HTML to a canvas (html2canvas) then pages it with jsPDF, so Hindi and Telugu print correctly. Text is not selectable in the PDF. Both libraries load only on use.
- **Launch shortcuts**: `/?new=1` new note; `/?new=journal` note titled with today's date; `/?new=expense` note titled "Expense" (real templates arrive in Phase 4). `/today` falls back to Notes until Phase 4. Share target creates a note from title, text and url.
- **CSP** is as in the spec; no changes were needed so far.
- Icons are rendered from `scripts/logo.svg` by `scripts/render-icons.mjs` (a yellow sticky note with A1 on a sky tile).

## Phase 3
- **Attachments** are Blobs in their own table; images are resized to 1200 px and saved as JPEG 0.75. Sketches are saved as PNG on a paper-colored background. Cards show the first image.
- **Viewer** does pinch, wheel zoom, drag-pan and double-tap reset with plain pointer events (no library).
- **PIN lock**: PBKDF2-SHA256 (150k rounds) hash with salt, plus AES-GCM encryption of the note body using a key from a second salt. The lock data lives in `fields._lock`. A locked note stores no plain text, items or search text. **The title, tags and image attachments are not encrypted** (the UI says so). A forgotten PIN cannot be recovered. Five wrong PINs pause input for 30 s (in memory only).
- **Reminders**: Dexie schema v2 adds a `remindAt` index (with a migration test). The app checks every 15 s and when the tab becomes visible. Notifications go through the service worker when permitted, else a toast only. Missed reminders fire on next open. Repeats step from the original time so a 31st-of-month reminder keeps landing on month end. The Notification Triggers API is not used.
- **Editor only writes reminder fields the user changed**, so the scheduler and the open editor cannot overwrite each other.
- **Voice typing** uses the browser's Web Speech API (`en-IN`). Chrome sends the audio to Google's speech service; this is the one place data may leave the device, and a first-use dialog says so. Voice-to-checklist splits on commas and "and".
- Autosave no longer loses edits typed while a save is in flight.

## Phase 4
- **Today** is in the bottom nav (Notes, Today, Archive, Trash). Sections: reminders, bills this week, birthdays and anniversaries, job follow-ups, revise, exam countdown, coming up, card of the day, on this day. **"Habits for today" waits for the Phase 7 habit tracker.** Empty sections are hidden.
- **Template engine is data-driven.** A template is a field schema (text, number, date, checklist, dropdown, tags, rating, link). Values live in `note.fields`; `note.templateId` links back. A date field with a `feed` (bill, birthday, exam, followup, revise, due) shows on Today. A field `status` set to Paid, Done, Settled, Bought, Rejected or Offer hides the note from Today.
- **Built-in templates live in code and are read-only.** To change one, duplicate it. So "reset built-ins" is not needed. About 20 starter templates cover every group; later phases add their special screens on top.
- **User templates** are in the new Dexie `templates` table (schema v3, migration test added) and are included in backup.
- **Locking now encrypts template fields with the body** (payload `{h, f}`), so amounts and dates of a locked note are hidden and it drops off Today. Notes locked in Phase 3 still open (bare-HTML payload is read as before).
- **Quick-add** is rule-based (`today/parse.ts`). A list needs 3+ short items, or 2 single words, so ordinary sentences with commas stay notes. A reminder with no time defaults to one hour from now. Times and dates use the device time zone (IST on an Indian phone).
- **Categories** (keyword to category) are stored in the `settings` table, editable in Settings, and used by quick-add and the Expense template.
- `?new=expense` and `?new=journal` now open the real templates.
- "On this day" skips locked notes and templates marked private (Doctor visit).

## Phase 5
- **New field types**: `rows` (a list of small records, with its own columns) and `checkbox`. Speaker cards, sessions, resources, key points, mock tests, previous-year questions and timetable slots are all `rows`, so users can edit them in the template editor. Rows keep a stable `id` per row.
- **Extra displays** (`widget`): score trend chart, weekly timetable grid, and progress bar with pace hint. All hand-drawn SVG/HTML, no chart library.
- **Event extras** (people met, photo album, LinkedIn post builder) are template `widgets`, shown inside the editor. People are stored in a new `people` table (Dexie v4) and follow-ups appear on Today and as reminders (each person is announced once).
- **QR scanner** uses `BarcodeDetector` when present, else `jsQR` (loaded only then). It reads vCard, MECARD, LinkedIn links and plain URLs, and says clearly when a code holds only a ticket ID. LinkedIn names are guessed from the profile slug and can be edited. Nothing is fetched or scraped. Camera denial and unsupported browsers fall back to picking a photo.
- **LinkedIn post builder** is template based. Styles, section switches, default hashtags and signature are in Settings and in backup. A line is dropped when its placeholder is empty or off. Output is editable, then Copy or Open LinkedIn.
- **Study**: card notes (formula, definition, facts, mistake) and study-note key points form one revision deck, grouped by subject. Known/unknown marks live in the settings table (`cardKnown`) so reviewing does not change a note's edit date. Cards export to PDF per subject.
- **Spaced revision**: a study note asks on close, or via the menu, for reminders at +1, +3 and +7 days (9 am). Each fired reminder queues the next gap (`note.spaced`).
- **Pomodoro** state is global so it survives leaving the Study screen. Only completed focus sessions are logged (`studySessions`). Streak counts days with at least one session; today may still be empty without breaking it.
- **Syllabus lists** are short starting points only; the screen says to check them against the official syllabus.
- **Indic typing**: Noto Sans Devanagari and Telugu (self-hosted via Fontsource) load only after the Settings toggle is on, and are cached on first use rather than precached. The font stacks already list them as fallbacks.
- **Areas page** (🧭 in the header) is the home for area screens (Events, Study). Later phases add theirs.

## Phase 6
- **Three new area screens** (Money, Jobs, Work), reached from the Areas page and loaded on demand so the first load stays small (initial JS 211 KB gzip). Notes stay the source of truth: expenses, bills, applications, meetings and so on are ordinary template notes, so search, backup, lock and trash all work on them.
- **Screens only read and summarise notes.** Totals, charts, owed per person, settle-up, the job board and the weekly report are pure functions (`money/calc.ts`, `jobs/jobs.ts`, `work/work.ts`) with tests.
- **Settings-table data** (included in backup, last write wins on restore): `money` (budget, daily limit), `attendance` (milk and maid items and day marks), `jobs` (daily goal, your name), `jobMessages` (message templates), `work` (log-off time, late hours, leave, family time, check-ins, nudges, steps, water). These are small personal logs that do not need a note each.
- **Rows can feed Today.** A `rows` field whose column is a date with a `feed` puts each row on Today until its `done` checkbox is ticked. Meeting and 1:1 action items use this. Old meeting notes keep working: their old checklist items (`text`, `done`) fit the new columns.
- **New extra displays** for `rows`: `totals` (column sums, and budget left when a `spent` column and a `budget` field exist), `fund` (savings progress against a `target` field) and `settle` (who owes whom from a `members` tags field). Offered in the template editor too.
- **Splits are equal shares** among members. A payer who is not a listed member is added. Money is rounded to the paisa and the settle-up uses a greedy match (few transfers, not guaranteed minimal).
- **Recurring bills**: "Mark paid" moves the due date forward by a month or year (month-end clamps, so 31 Jan becomes 28 Feb and stays on the 28th). A one-off bill becomes Paid. The bell button sets a 9 am reminder on the due date that repeats with the bill.
- **Daily limit alert** is in-app only: a banner on the Money screen and one toast per day while the app is open. A browser cannot watch spending in the background.
- **CSV export** puts a byte order mark first so Excel reads ₹ and Indian names correctly, and prefixes cells starting with `= + - @` so a note title cannot run as a formula.
- **Milk and maid** is a month calendar per item. Tap cycles 0/1 for days and 0, 0.5, 1, 1.5, 2 for litres. The bill is quantity times the current rate, so editing the rate changes the bill for every month. Rate history is not kept.
- **Job board** drags cards between Applied, Interview, Offer and Rejected, and each card has a menu for touch and keyboard users. A missing status counts as Applied. Moving a card to Offer or Rejected hides its follow-up from Today (existing rule).
- **Daily applications goal** counts notes by "Applied on" date, so it needs no separate log. Streak ignores a short today, like the study streak.
- **Offer comparison** is a table across offers with total per year (fixed + variable + bonus), best marked. It does not estimate take-home pay or tax.
- **Message templates** use `{name}`-style placeholders. Company, role and date fill from a chosen application, `{me}` is remembered. Empty placeholders stay visible in the text so you notice them. No AI.
- **Weekly report** is Monday to Sunday. Done = stand-up "Yesterday" lines plus ticked meeting actions from meetings dated this week. Blockers skips "None". Next = latest stand-up "Today" plus open actions. It reads stand-up sections by their headings, so keep the headings.
- **Shutdown reminder** is a normal daily-repeat reminder note (template id `shutdown`, tag `work`), so it fires with the existing reminder engine and notifications. "Done for today" logs the stop time and writes one note per day.
- **Check-in suggestion**: shown only when the two newest check-ins are in consecutive recent weeks and both are low (energy 2 or less, or stress 4 or more). The wording is supportive and says it is not medical advice.
- **Health nudges** (20-20-20 every 20 min, stretch every hour) are in-app toasts while the app is open and visible. Scheduled background nudges are not possible in a browser without push, which is out of scope. Steps are typed in by hand. The 8-glass water goal is fixed.
- **Not built (kept in Phase 7):** habits on Today, workout and health templates.

## Phase 7
- **Five more area screens** (Health, Trips, Home, Growth, Shopping), lazy-loaded like Phase 6 (initial JS 214 KB gzip). Habits for Today are the only part that loads on the first screen, and only after the user has set habits up.
- **Habits on Today** (deferred from Phase 4) appear once the user has habits. The suggested five are added by a button, not forced on new users. Streak lets today stay open.
- **Workout log** is in the settings table (`workouts`, last 500 sets), not notes: a set is too small for a note. A PR must beat every earlier set of that exercise (heavier, or same weight with more reps). The first set of an exercise is a starting point, not a PR, so there is no false celebration. Rest timer uses wall-clock time so it stays right if the tab sleeps.
- **Rest-day reminder** is a weekly-repeat reminder note at 8:00. **Medicine reminders** are one daily-repeat reminder note per dose time. Both kinds of helper note are created archived so they do not clutter Notes, and still fire and show on Today. "Update" replaces them, "Clear" deletes them.
- **Meals**: quick-pick foods with rough, editable calories; 30 days kept. Weekly meal plan and fasting days are templates (the fasting date shows on Today).
- **Health notes are private, not locked by default.** Locking needs a PIN the user has chosen, which the app cannot invent. They are excluded from "On this day" and the year look-back, and the Records tab says how to lock them. A medical disclaimer is in the Health footer.
- **Trips**: one trip note holds dates, travellers, packing and documents (progress rings), day plan, bookings, places with map links, budget and day-wise expenses. Expenses reuse the equal-split settle-up widget and show budget left. Itinerary shares as text or PDF. The memories card is drawn on a canvas and downloaded as a PNG. Departure reminder is 6 pm the day before (or 5 am on the day if that has passed). Saved packing lists live in settings (`packLists`). A trip photo album uses the existing album widget.
- **Home**: renewals (LPG, RO can, vehicle, PUC, LIC, property tax) reuse the bill logic: repeat plus Mark done moves the due date. Electricity, rent and recharge stay in Money bills, milk and maid in Money, and links point there rather than copying data.
- **Growth**: "Today's journal" opens the existing entry for today, else makes one. "100 days of…" counts once per day and stops at the target. Skill hours count Monday to Sunday. The look-back counts only non-private, unlocked notes created or dated in that year.
- **Shopping**: the new Grocery list is a template with rows (item, qty, price, section, got it) so the editor and the Shopping screen edit the same data. Sections are guessed from the item name (editable). Ticked items sink to the bottom of their section. WhatsApp share sends only what is left to buy. "New list from this one" copies last month's items unticked. The old plain Kirana checklist stays, renamed, so existing notes keep working.
- **Wishlist**: "monthly wants" is the total price of Want items added this month, against a cap the user sets. Items at or above the big-purchase amount (default ₹5,000, editable) show a 7-day wait nudge from the day they were added. Marking bought early asks for confirmation.
- **EMI check** is the standard EMI formula with a plain note that banks may add fees and GST. Zero interest is allowed for no-cost EMI.
- **New extra display**: `ring` (progress ring for a checklist), used for packing, chores and goals. The `settle` display also shows budget left when the note has a `budget` field.
- **Backup**: new data is in settings (`habits`, `workouts`, `meals`, `healthDaily`, `packLists`, `shop`), so it is included. Restore replaces whole entries with the backup's copy.

## Phase 8 (polish)
- Reduced motion: `MotionConfig reducedMotion="user"` for framer-motion plus the existing CSS media query. New dialog/toast fade uses CSS so it is covered too.
- Error boundaries wrap the routed screen (reset on navigation, "Try again" goes home) and the editor sheet. Data is never touched by a crash.
- First-run tour: 3 screens, skippable (Skip, Esc), flag `tourSeen` in settings, replay from Settings > Appearance.
- Text size already existed (Small, Medium, Large via `--scale`); kept as is.
- Performance: Today stays eager; Settings, Events, Study and Templates are now lazy. Initial JS is 203 KB gzip (was 214). Editor thumbnails get `loading="lazy"`.
- Accessibility pass: skip link, `<main>` landmark, `aria-modal` on dialogs, focus moves into the tour, loading fallback announced with role=status. Not done: full screen-reader pass and a Lighthouse audit (need a real browser).
- E2E: Playwright was not added (browser download, no CI yet). Smoke tests use Vitest and Testing Library against the real `App` with fake IndexedDB: tour, navigation, error boundary.

## Phase 9 (Android, optional)
- Chose a Trusted Web Activity (Bubblewrap) over Capacitor: no native code, every web deploy updates the app, same IndexedDB data.
- Capacitor deferred: it would only add reliable closed-app reminders and needs a second build pipeline.
- Only config and a guide are in `android/`. The `.aab` is NOT built: it needs the live domain, JDK and Android SDK, a signing key and a Play account.
- `public/.well-known/assetlinks.json` is an empty placeholder (`[]`); replace it with the real fingerprint after the first Play upload. A made-up fingerprint would be wrong.

## Unslop polish pass
- Direction: warm, quiet, tactile; world is paper and ink; signature is the red margin rule beside each screen title.
- Polish mode: kept the paper palette, layout and pastel note colours.
- Icons: `lucide-react` (1.5 stroke) for nav, header, FAB, Areas, tour, empty state. `Chip` strips a leading emoji from string labels, so tab labels lose emoji without editing every screen.
- Type: Bricolage Grotesque (700, latin, bundled) for h1-h3; system-ui for body. Uppercase and wide tracking labels removed; `font-bold` became `font-semibold`.
- Colour: accent darkened to `#9f5f27` (about 4.9:1 with `--on-accent`); dark theme uses dark text on its lighter accent.
- Shadows reduced to `shadow-md`. The Listening pulse stays (it is a live state).
- Left alone on purpose: emoji that are content (template icons, mood and food pickers), close glyphs, and screen-level spacing (not moved to a strict 4px grid).

## Performance pass
- `LazyMotion` (`domAnimation`, strict) with `m.*` instead of `motion.*`: initial JS 207 to 191 KB gzip. No drag or layout animation is used, so `domAnimation` is enough.
- The editor chunk is prefetched on idle (fallback timer 2 s), so the first note opens without a download wait.
- PDF (jspdf, html2canvas) and QR (jsQR) chunks are not precached at install. They are cached on first use (`heavy-chunks`, CacheFirst). Install download drops from 2.0 MB to 1.2 MB. Offline PDF export or QR scan works only after it was used once online.
- Not done: template catalog lazy-load, list virtualization, thumbnails. Revisit if measured need.
- Smoke tests import `App` lazily with long timeouts; a static import was flaky under load.

## Colour fix and Gen Z pass
- Cause of washed-out text: light `--muted` was `#8a7b6b` (3.6:1 on the page, many labels failed 4.5:1). Now `#66584a`; ink `#2f261d`. Dark muted raised to `#b3a595`, dark ink softened to `#e8dfd1` so it is less glaring.
- Checked with a script (Chromium, 390 px, light and dark, 17 routes plus the new-note gallery): every text node's contrast against its real background. Zero failures left except one disabled button (exempt).
- Look: coral accent `#c53d24` (dark `#ff8a65`) with a violet partner `--pop`, soft corner aura on the page, Bricolage Grotesque 700 titles with a gradient underline.
- Micro-animations (all CSS or framer, off under reduced motion): springy button press and hover, FAB pop-in and plus rotate, nav icon bounce on the active tab, staggered list entrance, note card hover tilt, checkbox pop, toast spring, title underline draw.
- Chips no longer wrap (`whitespace-nowrap`).
- This replaces the earlier serif and margin-rule signature; the signature is now the gradient title underline.

## Five features from the competitor review
- Calendar (`/calendar`, lazy): month grid of reminders plus template date fields with a feed (bills, birthdays yearly, exams, follow-ups, due dates, dated rows). Paid or done items stay listed but struck through and without a dot. Linked from Areas and Today.
- Snooze on the reminder toast: 10 min, 1 hr, tomorrow 9 am. Snoozing sets a new `remindAt`; on a repeating note the repeat then continues from the snoozed time. The system notification itself has no snooze button (needs service-worker action handling).
- Saved searches: query, tag and notebook saved by name in settings (`savedSearches`), so backups keep them. Name entry uses a browser prompt like tags.
- Version history: Dexie v5 table `versions`. The previous state is saved before an edit is written, at most once per 5 minutes, last 10 per note. Locked notes are never snapshotted. Versions are NOT in backups and are deleted with the note. Restore saves the current state first, then closes the editor.
- Share as image: canvas card in the note's paper colour with the accent rule. Uses the share sheet with a file where supported, otherwise downloads the PNG. Long notes are cut at 16 lines with an ellipsis.
- Test note: tests must not `import ... from 'vitest'` except the app smoke test; the setup file's jest-dom matchers only attach to the imported `expect`, while a second import in plain tests crashes the runner.

## Responsive layout
- Checked 7 viewports (320x568, 390x844, 844x390 landscape, 768x1024, 1024x768, 1440x900, 1920x1080) across 16 routes: no horizontal overflow.
- Under 1024 px: bottom bar and floating + button as before. From 1024 px (`lg`): sticky left sidebar (Notes, Today, Calendar, Areas, Archive, Trash, Settings plus New note), bottom bar and floating button hidden, content area up to 1320 px wide in total.
- Note grid goes to 5 columns when the content is 1000 px or wider. Areas grid is 3 columns from `xl`.
- Short landscape screens (height 500 px or less): slim one-row bottom bar and a smaller + button.
- Hover lift and tilt only on devices that can hover, so touch screens do not get stuck hover states.
- Test note: jsdom has no CSS, so both nav bars exist there; smoke tests pick the first match.

## Look B, Clean modern (chosen from previews/looks.html)
- Palette: light page `#f4f5f7`, white cards, navy ink `#14213d`, muted `#5b6578`, one blue accent `#2563eb` (white text, 5.2:1). Dark: `#12151c` page, `#1b1f29` cards, `#e8ecf4` ink, `#6ea0ff` accent with dark text. Note colours are light pastels in light mode and deep tints in dark.
- Type: one family (Segoe UI, Roboto, system), headings 600. Bricolage Grotesque and Source Serif removed.
- Removed: gradient title underline, corner colour wash, springy bounce, spin and tilt, coloured FAB glow. Motion is 150 to 200 ms, press scale 0.96, list fade-in 6 px.
- Kept: red ruled-paper margin line, lucide icons, responsive sidebar.
- Not changed: app icons (`public/icons`) still use the old cream look; regenerate with `node scripts/make-icons.mjs` if wanted.

## Look A, Calm paper (replaces look B)
User picked it after trying B. Cream background, ink-brown text, terracotta accent `#a8431f` (white-ish text on it); dark theme is warm brown with `#e8895f` accent. Same tokens, no layout change. Share-image colours follow.

## iOS look (default)
New default look `ios`: system grouped greys, iOS blue (`#0062d6` light for 4.5:1, `#0a84ff` dark), SF font stack, large collapsing title, translucent full-width tab bar, grey search field, grouped rows with hairlines, switch toggles, sheet-up modals with a grabber, spring-style easing `cubic-bezier(.32,.72,0,1)` and a push-style page transition. Editor opens with a spring. Other looks stay selectable in Settings. Note badges and reminder text use ink, not accent, so they stay readable on every note colour.

## Sticky look (default)
Chosen from looks-preview2.html (variant A, Sticky Wall, Y2K Gloss colours). It reuses the iOS structural rules (large titles, tab bar, switches, sheets, grouped rows) through a shared selector, then overrides colour, cards and chrome. Tilt comes from the note id so it stays stable between renders. Tape, pushpin and tilt use CSS individual transform properties (`rotate`, `translate`, `scale`) so they do not fight Framer Motion's inline `transform`. Peel-off uses a `data-peel` attribute, not a class, because React rewrites `className` on re-render. No looping or hover animation by request. Skeleton loaders for data screens were not added: the route fallback skeleton exists and local data loads in milliseconds.
