# Notes App: Build Spec for Claude Code

> Hand this file to Claude Code as the single source of truth.
> Goal: build a smooth, offline-first notes app for everyday Indian life, shipped first as a **website + installable PWA**. A Play Store app is optional and comes last.

---

## 0. How Claude Code should work on this

1. Read this whole file first, then **ask nothing unless blocked**. Make sensible choices and note them in `DECISIONS.md`.
2. Build in the **phases in section 12**. Finish, test and commit each phase before starting the next. Never start phase N+1 with phase N broken.
3. Keep every phase **deployable**. After each phase, `npm run build` must pass and the app must work offline.
4. Keep the UI **simple and smooth**. If a feature clutters the main screen, move it into a menu or a template.
5. **Do not add** anything listed in section 14 (Declined / Parked).
6. Add short, human-readable comments only where logic is non-obvious. No placeholder code, no TODO stubs left in a finished phase.
7. If a feature cannot work in a browser (see section 10), implement the best web fallback and list the limitation in `README.md`.
8. Commit message style: `phase-N: short description`.

Reference: a working single-file prototype (`index.html`) exists with the card grid, ruled paper, fonts, colors, checklists, search, swipe-to-archive, trash, dark mode, PIN lock, reminders, images, voice typing and backup. **Match its look and feel**, but rebuild it cleanly in the stack below.

---

## 1. Product summary

**Name (working):** Notes (rename later; keep it a single constant in `src/config.ts`).

**What it is:** A notes app that feels like paper, is fast, works fully offline, and has ready-made templates for real life: events, studying, job hunting, work, money, health, trips, home, personal growth and shopping.

**Who it is for:** Students, working professionals and families in India. English UI, with optional Hindi and Telugu typing support. Currency is ₹ with Indian number formatting (lakh/crore). Timezone defaults to IST.

**Principles**
- Easy to write, easy to find, easy to organize.
- Everything the user sees is **customizable by the user** (templates, tags, notebooks, theme, fonts, toolbar, post templates).
- Local-first. No account needed. Data never leaves the device unless the user exports or turns on sync later.
- Free core. Monetization is a later option (section 13).

---

## 2. Tech stack

| Layer | Choice |
|---|---|
| Framework | React 18 + TypeScript + Vite |
| Routing | React Router (hash or browser router with SPA fallback) |
| Styling | Tailwind CSS + CSS variables for themes |
| Animation | Framer Motion (page transitions, card enter, sheet slide, reorder) |
| Storage | IndexedDB via **Dexie** (notes, attachments as Blobs, settings) |
| State | Zustand (UI state) + Dexie `liveQuery` / `dexie-react-hooks` (data) |
| Rich text | **TipTap** (headings, bold, italic, underline, bullets, numbers, quote, divider, task list) |
| Drag and drop | `@dnd-kit/core` + `@dnd-kit/sortable` (touch friendly) |
| PWA | `vite-plugin-pwa` (Workbox, `generateSW`, autoUpdate) |
| QR scan | Native `BarcodeDetector` when available, fallback to `@zxing/browser` or `jsqr` |
| Charts | Lightweight: `recharts` or hand-rolled SVG (keep bundle small) |
| PDF export | `jspdf` + `html2canvas` (lazy loaded) |
| IDs | `nanoid` |
| Dates | `date-fns` (en-IN locale) |
| Lint/format | ESLint + Prettier |
| Tests | Vitest + React Testing Library (unit), Playwright (a few e2e smoke tests) |

Bundle budget: initial JS under ~250 KB gzip. Lazy load: PDF export, QR scanner, charts, sketch pad.

---

## 3. Project structure

```
notes-app/
├─ public/
│  ├─ icons/ (192, 512, maskable, apple-touch)
│  ├─ _redirects            # Cloudflare Pages SPA fallback: /* /index.html 200
│  └─ robots.txt
├─ src/
│  ├─ app/                  # App shell, router, providers, theme
│  ├─ db/                   # Dexie schema, migrations, queries, backup/restore
│  ├─ features/
│  │  ├─ notes/             # list, card, editor, trash, archive, search
│  │  ├─ templates/         # template engine + built-in templates + user templates
│  │  ├─ today/             # Today screen + quick-add parser
│  │  ├─ reminders/         # scheduling + in-app alerts
│  │  ├─ events/            # people met, QR scan, album, LinkedIn post builder
│  │  ├─ study/             # formula cards, countdown, timer, exam checklists
│  │  ├─ jobs/              # application board, STAR bank, message templates
│  │  ├─ work/              # standup, meetings, decision log, brag doc
│  │  ├─ money/             # expenses, bills, lent/borrowed, savings goals
│  │  ├─ health/            # habits, workouts, desk-health nudges, meds
│  │  ├─ trips/             # packing, itinerary, bookings, recap card
│  │  ├─ home/              # bills calendar, birthdays, documents, chores
│  │  ├─ growth/            # journal, goals, books/movies, reviews
│  │  └─ shopping/          # wishlist, return windows, kirana list
│  ├─ components/           # Button, Sheet, Popover, Toast, Chip, EmptyState...
│  ├─ lib/                  # utils: format (₹, dates), vibrate, share, pin, csv
│  ├─ styles/
│  └─ main.tsx
├─ DECISIONS.md
├─ README.md
├─ index.html
├─ vite.config.ts
├─ tailwind.config.ts
└─ package.json
```

---

## 4. Design system (match the prototype)

**Feel:** warm paper, soft cards, calm, smooth. Earthy colors with gentle micro animations.

**Light theme tokens**
- `--bg: #f6f1e9`, `--card: #fffaf0`, `--paper: #fffdf6`
- `--ink: #3b3026`, `--muted: #8a7b6b`
- `--accent: #c9864a` (terracotta), `--line: rgba(120,90,60,.2)`
- Card colors (pastel): rose `#fde2e4`, sand `#fff1c9`, sage `#dff3e3`, sky `#d9ecf7`, lilac `#e8dff5`, clay `#f3e3d3`

**Dark theme tokens**
- `--bg: #1f1b17`, `--card: #2a2520`, `--paper: #25201c`
- `--ink: #efe6d8`, `--muted: #a8998a`, `--accent: #d99a5e`
- Dark card colors: `#5a2b32`, `#57481f`, `#2a4a33`, `#25435a`, `#41335a`, `#4f3b2a`
- Theme options: Light, Dark, Auto (follows system). Add a warm "Night study" filter option.

**Fonts (offline safe, no network fonts in v1):** Clean (system-ui), Serif (Georgia), Handwriting (`'Segoe Print','Bradley Hand','Comic Sans MS',cursive`), Typewriter (ui-monospace), Rounded (ui-rounded, Nunito, Trebuchet MS). Optionally self-host 2 handwriting fonts (WOFF2, subset) later. For Hindi/Telugu, include Noto Sans Devanagari and Noto Sans Telugu as **lazy, self-hosted subsets**, loaded only if the user enables Indic typing.

**Paper styles per note:** Plain (default), Ruled, Grid, Dotted. Ruled shows a faint red margin line.

**Motion**
- Card enter: fade + 12px rise, 35 ms stagger (max 10 items).
- Editor opens as a bottom sheet sliding up (350 ms, `cubic-bezier(.2,.8,.2,1)`).
- Buttons scale to 0.9 on press.
- Reorder drag lifts the card with a soft shadow.
- Respect `prefers-reduced-motion`: disable stagger and slides.
- Haptics via `navigator.vibrate(10)` on key actions (Android Chrome only, silently ignored elsewhere). User can turn haptics off.

**Layout**
- Mobile first. Header (title, layout toggle, theme, menu), search bar, tag chips, masonry card grid (2 columns, 1 in list mode), floating **+** button, bottom nav (Notes, Today, Archive, Trash).
- Desktop: same app centered with max width ~900 px, 3 to 4 columns; keyboard shortcuts (N new note, / search, Esc close editor, Ctrl+S no-op since autosave).
- Adjustable text size (Small, Medium, Large).
- Accessibility: 44 px touch targets, visible focus rings, ARIA labels on icon buttons, color contrast AA.

---

## 5. Data model (Dexie)

```ts
type PaperStyle = 'plain' | 'ruled' | 'grid' | 'dotted';
type NoteKind =
  | 'text' | 'checklist' | 'event' | 'study' | 'formula' | 'exam' | 'jobapp'
  | 'meeting' | 'standup' | 'expense' | 'bill' | 'habit' | 'workout'
  | 'trip' | 'journal' | 'goal' | 'wish' | 'custom';

interface Note {
  id: string;
  kind: NoteKind;
  title: string;
  html: string;            // TipTap HTML (sanitized)
  text: string;            // plain text for search and previews
  items?: ChecklistItem[]; // for checklist-style notes
  fields?: Record<string, unknown>; // template-specific structured data
  color: 0|1|2|3|4|5|6;
  font: 'sans'|'serif'|'hand'|'mono'|'round';
  paper: PaperStyle;
  tags: string[];
  notebookId?: string;     // Work, Personal, or user-made
  pinned: boolean;         // pinned to top
  home: boolean;           // shown on the Home board
  order: number;           // manual drag order
  archived: boolean;
  deletedAt?: number;      // trash, auto-purge after 30 days
  locked: boolean;
  remindAt?: number;
  repeat?: 'none'|'daily'|'weekly'|'monthly'|'yearly';
  remindFired?: boolean;
  attachmentIds: string[];
  createdAt: number;
  updatedAt: number;
}

interface ChecklistItem { id: string; text: string; done: boolean; qty?: string; price?: number; category?: string; due?: number; }
interface Attachment { id: string; noteId: string; kind: 'image'|'sketch'|'audio'; blob: Blob; w?: number; h?: number; createdAt: number; }
interface Notebook { id: string; name: string; emoji?: string; order: number; }
interface Template { id: string; name: string; emoji: string; builtIn: boolean; kind: NoteKind; schema: FieldSchema[]; body?: string; order: number; }
interface Person { id: string; name: string; linkedin?: string; phone?: string; email?: string; company?: string; note?: string; eventNoteId?: string; followUpAt?: number; followedUp?: boolean; }
interface Setting { key: string; value: unknown; }   // theme, font, text size, PIN hash, haptics, indic typing, post templates...
```

- Never block the UI on DB writes. Autosave on a 400 ms debounce and on close.
- Schema versioning with Dexie `version().upgrade()`. Write a migration test.
- Trash purge runs on app start.
- Attachments are Blobs in a separate table, not base64 inside notes. Compress images to max 1200 px, JPEG quality 0.75.

---

## 6. Core features (Phase 1)

### 6.1 Notes list
- Masonry grid with pastel cards, list/grid toggle, pinned section ("Pinned" then "Others").
- **Drag to reorder** cards (long-press to pick up on touch). Order is saved in `order`. Sort options: Manual (default), Last edited, Created, Color, A to Z.
- **Home board:** a horizontal strip at the top of the Notes screen showing notes where `home = true`. Long-press or card menu gives "Add to Home". Reorderable.
- Swipe left or right to archive (with Undo toast). Long-press for multi-select with bulk actions: archive, delete, pin, color, tag, add to notebook.
- Search across title, text, tags, checklist items, template fields. Highlight matches. Filter chips for tags and notebooks.
- Notebooks: Work and Personal by default; user can add, rename, reorder, delete.
- Empty states with friendly text.

### 6.2 Editor
- Opens as a full-screen sheet. Title input, body, tags, notebook picker, color dots, font select, paper-style select, word count.
- **TipTap rich text** with a formatting bar above the keyboard: H1, H2, normal, Bold, Italic, Underline, Bullets, Numbers, Quote, Divider, Undo, Redo. Toggle behavior (tapping H1 again returns to normal). Paste as plain text by default.
- **Heading popup:** after pressing Enter on a short plain line (under about 60 characters), show a small floating chip bar for 4 seconds: Heading, Sub-heading, Bullet, Quote, Dismiss. Never steal focus. Setting to turn it off.
- **Selection popup:** selecting text shows a mini bar: Bold, Italic, Heading, Link.
- **Slash commands:** typing `/` opens a menu: Heading, Sub-heading, Bullets, Numbers, Checklist, Quote, Divider, Date, Time, Image, Table-lite (optional later).
- **Auto-continue lists:** Enter continues bullets/numbers/tasks; Enter on an empty item exits the list.
- Checklist mode (task list) with Enter to add, Backspace on empty to remove, completed items sink to the bottom with a "Clear done" action.
- Autosave. Word count. "Copy note" (rich and plain) and Share (Web Share API, fallback to clipboard).
- Toolbar stays clean: colors, font, paper, checklist toggle, archive, delete, **More (...)**. More holds: voice typing, add image, sketch, reminder, lock, add to Home, export PDF/TXT, version history (optional).
- Voice typing via Web Speech API (`en-IN`), append to body or add as checklist items. **Voice-to-checklist:** dictated "milk, eggs, bread" becomes three items (split on commas and "and").
- Image attach from camera or gallery. Image viewer with pinch zoom.
- Sketch pad (canvas, 3 pen sizes, 6 colors, eraser, undo) saved as an image attachment. Lazy loaded.
- PIN lock per note (4 to 6 digits). Store a **PBKDF2 hash with salt** via Web Crypto, never the raw PIN. Locked notes show a lock placeholder on cards. Optional: encrypt locked note body with a key derived from the PIN (AES-GCM). Be honest in the UI: "Protects from casual viewing on this device."

### 6.3 Archive, trash, backup
- Archive and Trash screens. Trash keeps 30 days, with Restore, Delete forever, Empty trash.
- Backup: export everything to a `.json` file (notes, settings, templates, notebooks, people; attachments as base64 inside the zip or as a `.zip` with files). Restore merges by id without duplicating. Weekly "back up your notes" reminder (setting, default on).
- Export a single note as TXT, Markdown or PDF.

### 6.4 Today screen
A single place showing: reminders due today and overdue, bills due this week, birthdays and anniversaries, exam countdowns, job follow-ups, habits for today, "On this day" memories (notes from past years), and a "Card of the day" (a random formula or definition card). Includes a **quick-add bar** (section 7).

### 6.5 Template gallery
Tapping **+** opens a gallery: Blank, Checklist, then grouped templates (Events, Study, Jobs, Work, Money, Health, Trips, Home, Growth, Shopping). Each template creates a note with pre-filled structure and the right editor widgets. Users can **create, edit, duplicate, reorder and delete templates** (section 8).

---

## 7. Quick-add bar (rule-based, no AI)

A text field on Today that parses plain English into the right note or entry using simple rules and regex. Show a preview chip ("Expense ₹250, Food") that the user confirms with one tap. Examples:

| Input | Result |
|---|---|
| `spent 250 on lunch` | Expense ₹250, category Food |
| `remind me call mom 6pm` | Reminder today 18:00 |
| `milk, eggs, bread` | Shopping checklist with 3 items |
| `bill electricity 1200 on 10th` | Bill, due on the 10th, ₹1200 |
| `lent 500 to Ravi` | Lent/borrowed entry |

Parser lives in `src/features/today/parse.ts` with unit tests for each rule. If nothing matches, create a normal note.

Auto-category from item names (keyword map, user-editable): groceries (veggies, dairy, grains, snacks), transport (auto, cab, bus, metro, petrol), food (lunch, dinner, chai), bills, health, shopping.

---

## 8. Customization (user has full control)

Everything below is editable in **Settings > Customize**:
- **Templates:** add fields (text, number, date, checkbox list, dropdown, tags, rating, link), reorder sections, rename, set default color/font/paper, duplicate built-in templates to edit them. Reset built-ins to defaults.
- **LinkedIn post templates:** create and edit post styles (Short, Story, Professional, plus custom). Use placeholders like `{event}`, `{date}`, `{takeaways}`, `{people}`, `{hashtags}`, `{signature}`. Toggle which sections are included, set default hashtags and a signature line.
- **Message templates** (job follow-up, referral ask, thank you): editable with placeholders.
- **Categories** for expenses and shopping (names, icons, keyword rules).
- **Tags and notebooks:** rename, merge, delete.
- **Theme:** mode, accent color (6 earthy choices plus custom picker), card colors, default font, default paper style, text size.
- **Editor toolbar:** show or hide formatting buttons; turn the heading popup and haptics on or off.
- **Home board:** choose what shows (pinned notes, today strip, counters).
- **Reminder defaults, backup reminder day, currency format, week start day.**
- **Habit list, desk-health nudges and intervals, work-life settings (log-off time).**

Store all of this in the `settings` and `templates` tables so it is included in backups.

---

## 9. Feature areas (templates and screens)

Each area is a set of templates plus light screens. Build them as **data-driven templates** wherever possible so users can edit them.

### 9.1 Tech events
- **Event note:** name, date, venue, speakers, tags (#AI, #React), session-wise notes (add many sessions with title and key takeaways), links and resources, action items checklist.
- **People I met:** list of `Person` entries linked to the event, each with name, LinkedIn URL, phone, email, company, note, **follow-up date** (reminder), followed-up checkbox. Add manually or by **QR scan**.
- **QR scanner:** use the camera, read **vCard / MECARD** (fill name, phone, email, company), **LinkedIn profile URLs** (store the link and guess the name from the URL slug, user can edit; do not try to scrape LinkedIn), and plain URLs (store as link). Show a clear message for QR codes that only contain a ticket ID. Handle camera permission denial with an upload-image fallback.
- **Photo album per event:** multiple images (slides, group photos), grid view, full-screen viewer, add from camera or gallery.
- **Speaker cards:** speaker name, talk topic, LinkedIn, key quote. Shown inside the event note.
- **Event recap and LinkedIn post builder:** a "Draft LinkedIn post" button that fills a post template from the event's takeaways, people (as a "tag these people" list), and hashtags. Offer style choices, show an editable preview, then **Copy** and **Open LinkedIn** (`https://www.linkedin.com/feed/`). Template-based only, no AI.
- **Timeline:** list of attended events by date with simple stats (events this year, people met).
- Topic tags filter events.

### 9.2 Studying (English first, Indian exams)
- **Study note:** subject, topic, key points, doubts to ask, revision checklist, book and page reference ("see Laxmikanth p.120"), **revise-on date**.
- **Spaced revision reminders:** after saving, offer reminders at +1, +3, +7 days.
- **Formula cards** (and **definition cards**, **dates and facts cards**, **mistake cards** with wrong answer and the fix): one card per topic or chapter, grouped by subject, quick subject filter, **flip-to-reveal revision mode**, pin cards to Home, export a subject's cards as PDF to share. "Card of the day" on Today.
- **Flashcards** generated from key points (front: point heading, back: detail), simple known/unknown review.
- **Exam countdown:** exam name and date, days left, chapter and topic checklist with progress bar, and a **pace hint** ("8 topics left, 3 per day for 12 days"). Built-in exam syllabus checklists users can copy and edit: UPSC, GATE, SSC, Banking, JEE, NEET (keep lists short and clearly editable; the user maintains accuracy).
- **Mock-test log:** date, test name, score, weak topics. Small trend chart.
- **Daily current-affairs note** template. **Previous-year-questions tracker** (topic, year, solved checkbox).
- **Study timer:** Pomodoro (25/5 default, editable), per-subject hours logged, daily goal, **streak** and weekly summary, streak badges.
- **Weekly timetable planner.**
- **Doubts list** (to ask teacher or friend) with a solved tick.
- Optional Indic typing: Hindi and Telugu input via the device keyboard; make sure fonts render. No custom IME needed.

### 9.3 Job hunting
- **Application tracker board:** columns Applied, Interview, Offer, Rejected. Each card: company, role, link, applied date, **follow-up date** (reminder), resume version used, notes. Drag between columns.
- **Referral contacts** with follow-up reminders.
- **Per-company interview prep note** (company facts, questions to ask, rounds, my answers).
- **Salary and offer comparison** table (CTC components, location, notice period, pros and cons).
- **STAR story bank** (situation, task, action, result) and **interview question bank** by topic with the user's own answers.
- **Resume versions tracker** (name, date, where used).
- **Daily applications goal** with streak.
- **Message templates** (follow-up, referral ask, thank-you) with placeholders and Copy buttons (editable, section 8).
- **Smart templates** only (fill placeholders from the note). No AI calls in v1.

### 9.4 Work and corporate (India)
- **Daily stand-up note:** yesterday, today, blockers.
- **Meeting note:** date, attendees, agenda, notes, **action items with owner and due date**. Items with due dates feed Today.
- **1:1 note**, **decision log** (decision, why, who, date).
- **Weekly status report builder:** pulls this week's stand-ups and completed action items into an editable summary. Copy button.
- **Brag doc:** dated achievements for appraisals, with a yearly view.
- **Work-life balance:** log-off time with a **shutdown reminder** and an "Done for today" note, late-hours tracker (log time you stopped) with weekly summary, **leave planner** (balance and planned days), weekly **family / me-time goal**, weekly **energy and stress check-in** with a gentle suggestion to rest if it stays low for 2 weeks. Keep wording supportive, not medical.
- **Corporate health nudges** (in-app while open, and as scheduled reminders): 20-20-20 eye-rest, hourly stretch/posture, walk-break tracker with daily steps goal (manual entry), desk-exercise list (neck, shoulder, back), water and lunch-walk checklist.

### 9.5 Money (India)
- **Expense log:** amount (₹, Indian digit grouping), category, payment tag (UPI, Cash, Card, plus GPay, PhonePe, Paytm as UPI sub-tags), note, date, receipt photo. Daily and monthly totals, category chart, **monthly budget bar**, **daily spending limit alert**.
- **Split with friends:** per-trip or per-event splits with a **who owes whom** settle-up summary.
- **Lent and borrowed tracker:** person, amount, date, reminder, settled toggle.
- **Recurring bills:** rent, EMI, subscriptions, electricity, mobile recharge, with due dates and reminders (monthly, yearly).
- **Savings goals** with progress.
- **Festival budget** (Diwali, weddings, gifts).
- **SIP and chit-fund tracker** (manual entries, no live market data).
- **Milk and maid attendance calendar** with monthly bill calculation (rate editable).
- Export expenses to **CSV**. Monthly summary chart.
- Indian format helper: `formatINR(1234567) -> "₹12,34,567"`.

### 9.6 Health and habits
- **Habit tracker:** user-defined habits (water, 10-minute walk, stretch, sleep by a time, yoga), daily check-ins, streaks, weekly summary.
- **Workout log:** exercise, sets, reps, weight, notes. **Personal records (PR) tracker** with a "New PR" celebration animation. **Rest timer** between sets. Progress photos with dates. Rest-day reminders.
- **Indian meal log:** quick picks for common foods (roti, dal, rice, idli, dosa, sabzi) with editable rough calories. Weekly meal plan. **Vrat/fasting day reminders** the user sets.
- **Walking log** (steps and km, manual), **yoga / Surya Namaskar counter**, water and sleep tracking, body measurement history, daily "healthy win" note, one-line mood and energy check-in.
- **Medicine reminders** with dose times, **doctor-visit note** (symptoms, advice, next date), **family health records** and **vaccination tracker**. Health notes default to **locked** (PIN) and are excluded from "On this day".
- All values are user-entered. Show no medical advice. Add a one-line disclaimer in the health section footer.

### 9.7 Trips
- **Trip note:** destination, dates, **countdown to departure**.
- **Packing checklist** with progress ring; **save as reusable template**.
- **Day-by-day itinerary** and **day-wise travel journal** with photos.
- **Bookings list:** train, flight, bus, stay with PNR/booking number, time, link. Departure reminders.
- **Documents checklist** (ID, tickets, insurance).
- **Trip budget** with a **day-wise expense log** that rolls into the total; group **settle-up** summary.
- **Places to visit** list with Google Maps links (just URLs), **must-eat list** per place, local transport and food notes.
- **Emergency card** (emergency contacts, hotel address, insurance, blood group) available offline and lockable.
- **Photo collage** per trip and an **end-of-trip memories recap card** (days, places, total spend, best photos) exportable as an image (canvas) to share.
- **Shareable itinerary** as text or an offline **PDF**.

### 9.8 Home and family (India)
- **Bills calendar:** electricity, water, gas, society maintenance, property tax, mobile recharge, rent, with monthly reminders.
- **LPG cylinder booking reminder**, **RO / water can tracking**, **vehicle service, insurance and PUC due dates**, **LIC and policy premium reminders**.
- **Family birthdays and anniversaries** with reminders and **gift ideas** per person.
- **Chores list**, **house-shifting checklist**, **warranty and bills tracker** (photo of bill, expiry date, reminder).
- **Important documents note** (document name, where kept, policy numbers). Locked by default. The app does not need Aadhaar images; keep the text-only guidance: "Store references, not originals, if unsure."
- **Monthly kirana list** that reuses last month's items; **festival prep checklist**; weekly meal plan with a festival calendar the user can edit.
- **Kids' school notes** with fee and exam dates. **Parents' medicine and checkup reminders.** **Pet care log.**
- **Rent and maid/milk records** (shares data with Money section).

### 9.9 Personal growth
- **Daily journal** with a gratitude line and mood. A one-tap "Today's journal" button.
- **Goals tracker** with monthly milestones and progress.
- **Books and movies list** (to read/watch, in progress, done, rating).
- **Learn something new** log. **Skills tracker** with weekly practice hours. **"100 days of X"** challenge counter.
- **Quote and idea collector**. **Brain-dump inbox** to sort later. **Pros-and-cons decision template.**
- **Weekly review** (wins, lessons, next week's focus). **Yearly review** note with a December look-back. **Someday/maybe** list.

### 9.10 Shopping and wishlist
- **Wishlist:** item, price, link, store, "bought" tick, needs-vs-wants tag, monthly "wants" total, budget cap, **7-day wait nudge** for big purchases.
- **Price-compare note** (same item across Amazon, Flipkart, local shop).
- **Warranty and bill photo storage**, **return-window tracker** with return-by reminder.
- **Sale-day reminders** (user-set dates), **gift-for list** per person, **shareable wishlist** (generates a text list or a shareable image).
- **Quick EMI vs full-payment comparison** (principal, interest rate, months).
- **Grocery checklist mode:** quick-add, quantities, category grouping (veggies, dairy, grains, snacks, household), checked items move to the bottom, Clear done, reusable lists, one-tap **share to WhatsApp** (`https://wa.me/?text=...`), optional per-item price with an automatic total.

---

## 10. Reminders, notifications and browser limits

Be explicit about what a browser can and cannot do:

- **In-app reminders:** while the app is open, check due reminders every 15 seconds and show a toast plus a system notification if permission is granted.
- **Background reminders on the web are limited.** Plain PWAs cannot reliably fire local notifications when closed. Implementation plan:
  1. v1: in-app reminders + `Notification` via service worker when the app/service worker is alive. Show the user an honest note: "For reliable alerts when the app is closed, install the Android app" (once it exists).
  2. Use the **Notification Triggers API** only as progressive enhancement if available (currently limited). Do not depend on it.
  3. Optional later: Web Push through a tiny backend (Cloudflare Worker + VAPID) for opted-in users.
  4. In the Capacitor / TWA Android app, use `@capacitor/local-notifications` for reliable scheduling (Phase 9).
- **Haptics:** `navigator.vibrate` works on Android Chrome only.
- **Voice typing:** Web Speech API works in Chrome and Edge. Show a friendly message if unsupported.
- **QR scanning:** `BarcodeDetector` is available in Chrome Android; fallback library covers others.
- **Camera / mic permissions:** always explain why before asking; handle denial.
- **Storage:** call `navigator.storage.persist()` to reduce eviction risk. Show approximate usage in Settings. Warn if close to quota.
- **iOS Safari:** the PWA works but with limits (no background reminders, storage eviction). Add a small note in Settings. iOS app store release is **out of scope** for now.

---

## 11. PWA and deployment

### 11.1 PWA requirements
- `vite-plugin-pwa` with `registerType: 'autoUpdate'`, precache all build assets, runtime cache for fonts and images.
- Manifest: name, short_name, `start_url: "/"`, `scope: "/"`, `display: "standalone"`, `background_color: "#f6f1e9"`, `theme_color: "#f6f1e9"`, icons 192 and 512 (any) plus **maskable** 512, `lang: "en-IN"`, categories `["productivity","utilities"]`.
- **Manifest shortcuts:** "New note" (`/?new=1`), "Today" (`/today`), "Expense" (`/?new=expense`), "Journal" (`/?new=journal`). The app must handle these query params on launch.
- **Share target (optional):** accept shared text from other apps into a new note (`share_target` in the manifest, GET with `title`, `text`, `url`).
- Offline fallback page; the app shell loads with no network. Show a small "Offline ready" toast once the cache is complete, and an "Update available, tap to refresh" toast when a new version is ready.
- Install prompt: capture `beforeinstallprompt`, show a polite "Install app" item in the menu (not a popup). iOS gets a short "Add to Home Screen" hint.
- Lighthouse targets: PWA installable, Performance 90+, Accessibility 95+, Best Practices 95+.

### 11.2 Deploy (website)
Recommended: **Cloudflare Pages** (free, fast in India).

1. Push the repo to GitHub.
2. Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git.
3. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`. Node version: 20.
4. `public/_redirects` contains `/* /index.html 200` for SPA routing.
5. Add security headers via `public/_headers`:
   ```
   /*
     X-Content-Type-Options: nosniff
     Referrer-Policy: strict-origin-when-cross-origin
     Permissions-Policy: camera=(self), microphone=(self), geolocation=()
     Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; font-src 'self'
   /assets/*
     Cache-Control: public, max-age=31536000, immutable
   /index.html
     Cache-Control: no-cache
   /sw.js
     Cache-Control: no-cache
   ```
   Adjust the CSP if a dependency needs it, and document the change in `DECISIONS.md`.
6. Optional: add a custom domain; HTTPS is automatic (required for PWA install, camera and mic).
7. Alternatives: Vercel (same settings, add `vercel.json` rewrite to `/index.html`) or GitHub Pages (set `base` in `vite.config.ts` and use hash routing).

### 11.3 Release checklist
- [ ] `npm run build` passes, `npm run test` passes, `npm run lint` passes.
- [ ] Lighthouse PWA audit passes on the deployed URL.
- [ ] Install works on Android Chrome; app opens offline in airplane mode.
- [ ] Backup then restore on a fresh browser profile works, including images.
- [ ] No console errors; no external network calls (privacy: nothing leaves the device).
- [ ] README has run, build, deploy and backup instructions.

---

## 12. Phases and acceptance criteria

**Phase 1: Foundation and core notes**
Vite + React + TS + Tailwind setup, theme system, Dexie schema, notes CRUD, masonry cards, search, tags, notebooks, colors, fonts, paper styles, pin, archive, trash, swipe actions, multi-select, drag reorder, Home board, TipTap editor with formatting bar, heading and selection popups, slash commands, auto-continue lists, checklist mode, word count, copy and share.
*Done when:* all of the above work offline in the browser, data survives refresh, 200 notes scroll smoothly, no layout jump when the keyboard opens on Android.

**Phase 2: PWA, backup and deploy**
`vite-plugin-pwa`, manifest, icons, shortcuts, install prompt, update toast, backup/restore, export TXT/MD/PDF, settings screen, **deploy to Cloudflare Pages**.
*Done when:* installable on Android, works offline, live URL works, Lighthouse PWA passes.

**Phase 3: Media and input**
Images (camera/gallery, compress, viewer), sketch pad, voice typing and voice-to-checklist, PIN lock, reminders (in-app + notification), repeat reminders, haptics.

**Phase 4: Today screen, quick-add and template engine**
Today screen, quick-add parser with tests, template gallery, user-editable templates, "On this day", card of the day, auto-categories.

**Phase 5: Events and study**
Event notes, people met, QR scanner, album, speaker cards, LinkedIn post builder with custom post templates, event timeline. Study notes, formula/definition/dates/mistake cards with flip mode, flashcards, exam countdown and checklists, mock-test log, Pomodoro timer, streaks, timetable.

**Phase 6: Money, jobs and work**
Expenses, bills, lent/borrowed, splits, goals, milk/maid calendar, CSV export. Job board, STAR bank, message templates. Stand-up, meeting notes, decision log, brag doc, weekly report, work-life features.

**Phase 7: Health, trips, home, growth, shopping**
All remaining area templates and screens from section 9.

**Phase 8: Polish**
Animations pass, reduced-motion support, accessibility audit, performance pass (code splitting, image lazy-load), empty states, first-run tour (3 screens, skippable), text-size setting, error boundaries, e2e smoke tests.

**Phase 9 (optional, last): Android app**
Easiest first: package the PWA as a **Trusted Web Activity** (PWABuilder or Bubblewrap), which needs a Digital Asset Links file at `/.well-known/assetlinks.json`. If native reminders, widgets or better camera control are needed, wrap with **Capacitor** (`@capacitor/android`, `@capacitor/local-notifications`, `@capacitor/haptics`, `@capacitor/share`, `@capacitor/filesystem`). Google Play developer account is a one-time $25 fee. Prepare store listing, screenshots, privacy policy ("no data leaves the device"), and a signed AAB. iOS is not planned.

---

## 13. After launch (optional ideas, not for the build)

- Pro plan: cloud sync and backup, premium themes, extra template packs (exam packs, Indian household packs). Payments via Razorpay (web) and Play Billing (app).
- Sync options when ready: Google Drive `appDataFolder` (costs nothing to run, uses the user's own storage) or a free-tier backend (Firebase or Supabase). Keep the Dexie data model sync-friendly: every record has `id`, `updatedAt`, and a soft-delete flag.
- Optional AI helper using the user's own API key, or Chrome built-in AI where supported. Not part of v1.

---

## 14. Declined / Parked (do NOT build)

- **Priority levels** (High / Medium / Low). The user removed this. Reordering is manual by drag.
- Hackathon mode, pre-event checklist, event rating, "ask the speaker" list, swag and certificate tracker, upcoming-events list, business-card photo scan.
- Recipes.
- Small-business khata, freelancer tracker (parked for later).
- Any feature that needs an AI service, account login or server in v1.
- iOS App Store release.

---

## 15. Quality bar

- **Never lose data.** Write failures show a visible error and keep the draft in memory. Autosave must survive closing the tab (use `visibilitychange` + `pagehide` flush).
- **Privacy:** no analytics, no trackers, no external requests. All data stays in IndexedDB.
- **Performance:** first load under 2 s on a mid-range Android on 4G; editor opens in under 150 ms; typing never lags.
- **Security:** sanitize pasted and stored HTML (DOMPurify or TipTap schema), strict CSP, never `dangerouslySetInnerHTML` with unsanitized content, PIN stored as hash only.
- **Testing:** unit tests for the quick-add parser, ₹ formatter, spaced-revision scheduler, expense totals, split/settle-up math, pace-hint math, template field validation, backup/restore round trip, Dexie migrations. A few Playwright smoke tests: create note, edit, reorder, archive, trash, restore, backup/restore, offline load.
- **Docs:** `README.md` (setup, scripts, deploy), `DECISIONS.md` (choices and limitations), `CHANGELOG.md` per phase.

---

## 16. Starter prompt to paste into Claude Code

```
Read Notes-App-Build-Spec.md fully. Create the project in the current folder following sections 2 and 3.
Start with Phase 1 only. After finishing it, run build, lint and tests, fix anything failing, commit
with "phase-1: ...", then tell me what works and what to check on my phone. Do not start Phase 2
until I say "next". Respect section 14 (do not build declined features). If the prototype index.html
is in the folder, match its look and feel.
```
