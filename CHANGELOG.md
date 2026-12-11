# Changelog

## Phase 1
Core notes: cards, search, tags, notebooks, colors, fonts, paper, pin, archive, trash, swipe, multi-select, drag reorder, Home board, TipTap editor.

## Phase 2
PWA (manifest, shortcuts, share target, icons, offline, install item, update and offline-ready toasts), backup and restore with weekly reminder, export TXT/MD/PDF, Settings page with storage usage, security headers and SPA redirect for Cloudflare Pages.

## Phase 3
Images (camera/gallery, compression, viewer), sketch pad, voice typing and voice-to-checklist, PIN lock with encryption, reminders (in-app, notification, repeat), Dexie v2.

## Phase 4
Today screen, quick-add parser, template gallery and editor, 20 starter templates, categories, "On this day", card of the day, ₹ formatter, Dexie v3.

## Phase 5
Events: event template with speaker cards and sessions, people met with follow-ups, QR scanner, photo album, LinkedIn post builder with custom styles, timeline. Study: card types, revision mode, flashcards from key points, subject PDF, exam countdown with progress and pace hint, syllabus starters, mock-test trend, PYQ tracker, timetable, doubts, Pomodoro with streaks and badges, spaced revision reminders, optional Hindi and Telugu fonts. Dexie v4.

## Phase 6
Money: spending by month with category chart, 6-month summary, budget bar, daily limit alert, CSV export; bills with repeat and mark-paid; lent and borrowed per person; splits with settle-up; savings, festival and SIP trackers; milk and maid calendar with monthly bill. Jobs: drag board, daily applications goal and streak, prep notes (interview prep, referrals, STAR, question bank, resume versions), offer comparison table, message templates with placeholders. Work: stand-up, meeting and 1:1 notes with dated action items on Today, decision log, weekly report builder, brag doc by year, work-life balance (shutdown reminder, late hours, leave planner, family time, weekly check-in) and health nudges. New extra displays: totals, savings progress, settle-up.

## Phase 7
Health: habit tracker with streaks and weekly summary (also on Today), workout log with PR tracker, celebration and rest timer, rest-day reminder, Indian meal log with editable calories, daily log (steps, km, water, sleep, Surya Namaskar, mood, energy, healthy win), medicine dose reminders, doctor, family health, vaccination, body measurement, progress photo, meal plan and fasting-day templates. Trips: trip planner with packing and document rings, day plan, bookings, places, budget with day-wise expenses and settle-up, departure reminder, saved packing lists, emergency card, itinerary as text or PDF, memories card image. Home: renewals with repeat and reminders, birthdays, school, pet, chores, house-shifting, festival prep, warranty and documents. Growth: today's journal button, goals with rings, library, learning log, skill hours, 100-day challenges, ideas, brain-dump, pros and cons, weekly and yearly reviews with look-back. Shopping: wishlist with monthly wants cap and 7-day wait, grocery list with sections, WhatsApp share and reuse, EMI vs full payment, price compare, return window, sale days, gift lists.

## Phase 8 - Polish
- First-run tour (3 screens, skippable, replay in Settings).
- Error boundaries for screens and the editor.
- Reduced-motion support for all animation; dialog pop-in.
- Skip link, main landmark, aria-modal dialogs, loading status.
- More lazy screens; initial JS 203 KB gzip.
- App smoke tests (143 tests total).

## Phase 9 - Android (config only)
- `android/` TWA config, assetlinks template and publish guide. No build artifact.

## Unslop polish
- Line icons, serif titles, darker accent with contrast fix, quieter labels and shadows, margin-rule signature.

## Performance
- Lighter animation runtime, idle editor prefetch, leaner service-worker precache.

## Colour and motion
- Text contrast fixed on all screens; new coral and violet look; micro-animations.

## Calendar, snooze, saved searches, history, image share
- Month calendar of all dated items.
- Snooze 10 min, 1 hr, tomorrow from the reminder toast.
- Saved searches as one-tap chips.
- Version history (last 10 per note) with restore.
- Share a note as a PNG card.

## Responsive
- Desktop sidebar, wider content and 5-column grid, landscape-phone bar, hover only where supported.

## Look: clean modern
- New light and dark palette with one blue accent, single font family, calmer motion.

## Polish batch
- Look picker (Calm paper, Clean modern, Dark and bold) and accent colour in Settings.
- Note cards: template badge, checklist progress bar, line icons for pin, lock and reminder.
- Today: hero with weekday, greeting and a reminders ring.
- Floating pill bottom nav, illustrated empty state, serif titles, checkbox pop and haptic tick.
- Editor options fade while typing. App icons regenerated in terracotta.

## UI batch 3
- Quick-add bar on Notes, search panel with recent searches and tags, toast countdown bar.
- Settings sections as icon cards; high-contrast option; Sounds toggle; look step in the welcome tour (now 4 steps).
- Desktop: the editor opens as a right-hand pane beside the list at 1280 px and wider.
- Hover peek on long notes (desktop). Peach accent darkened for contrast.

## UI batch 4
- Drag zones: Pin, Delete and Archive slide up while a card is dragged; pinned notes sit in a sideways strip.
- Trash: Empty trash makes cards crumple and fall in turn; the empty state has papers dropping into a bin with a popping lid.
- Header shows an icon and the screen name; word and reminder counts tween; one-time swipe tip on touch; hold ring before drag.

## iOS batch 2
- Right-click or long-press context menu on cards with a lifted card and blurred menu; share and export action sheet in the editor.
- Pull to refresh, Sunset theme, Dynamic Type (Auto text size), reduce motion and reduce transparency switches, install card, filled active tab icon.

## Sticky look (new default)
- New "Sticky wall" look: glossy sky desk with a dot grid, taped sticky notes tilted a little, handwriting on cards, glossy pink + button and pill tab bar, light and dark. iOS and the other looks stay in Settings.
- Motion kept small and only on action: a new note sticks on, a deleted note peels off, a pinned note gets a pushpin, a ticked task gets a pen stroke, ticks and tab icons spring once, buttons press down. Nothing hovers or loops. Reduce motion switches it all off.
- Last window confirm boxes (Jobs, Trips, Health, Money, Shop, Templates, image viewer, Settings, people) now use the in-app alert.
- Friendlier copy on empty states, quick add and search.

## Sticky look, notes feel
- Today widgets: tasks left, note streak, main quest sticky, and a mood row saved per day.
- Cards: page-curl corner, handwritten date stamp, up to 3 stickers, washi tape colours. Pick stickers and tape under Decorate in the editor.
- Editor: highlighter button cycles yellow, pink, off.
- Board layout (Settings, Layout): loose, overlapping notes with a bigger tilt.
- Notebook chips are taped labels; titles and section heads get a hand-drawn underline.
- PDF export: every page has the Notes logo header and a footer with export date and page number.
- PDF export keeps the note's colour, font, paper (ruled with red margin, grid, dotted), highlights and stickers.
- The app is now called A1Notes: browser title, install name, sidebar and header, tour, PDF header and footer, share cards, Android wrapper name.

## Branding
- New A1 logo: a yellow sticky note with tape on a sky tile (`scripts/logo.svg`, rendered by `scripts/render-icons.mjs`). Used for the app icon, favicon, install icon, splash, About card, PDF header and share cards.
- Wordmark with a tilted pink 1, tagline "Your brain, on sticky notes" (tour, PDF footer, share card, splash, About).
- Splash screen on startup. Desk backgrounds in Settings: dots, grid, cork board, plain.
- Template gallery as coloured sticky pads; sticky-note empty states; taped "private" label on locked notes and the PIN prompt.
- Today: daily prompt and a Sunday recap sticky. Store images in `store/` (phone screenshots and a 1024x500 feature graphic).
- The Done button is hidden in the Sticky look (the back arrow does the same), which frees room for the title.

## Fixed PDF format
- Every note PDF now has the same layout: logo header with a type badge (template name or note kind), large title, created/edited/notebook/tags line, a details table from the template fields, the note on its own paper in the chosen colour and font, then checklist and row tables, people met (event notes) and up to nine photos.
- PDF document properties carry the title and A1Notes as author. Other PDFs (itineraries, revision cards) use the same header with their own badge.
- Text and Markdown exports start with a short A1Notes header: type, dates, notebook and tags.

## Place and location
- Notes can carry a typed place and, if you allow it, coordinates ("Location" chip in the editor, or the Settings switch "Tag new notes with my location"). Nothing is looked up online.
- PDF export is back to the themed page: logo header, the note's own colour, font and paper, and the page-numbered footer. The place is stored on the note but is not printed in the PDF.

## Birthdays, plans and countdown stickies
- Calendar has an Add button for birthdays and plans, filter chips (All, Birthdays, Plans, Notes) and a People tab that lists every birthday by next date.
- A birthday is also a person profile: relation, gift ideas with tick boxes, notes, age being turned (when the year is known).
- Reminders at 9 am: on the day, a day before, both, or a week before. Each one fires once per year.
- Pin a date as a countdown sticky. It shows on the Notes wall and on Today.
- Today lists birthdays within 7 days and plans within 14 days. Backups include the new dates.

## Date add-ons
- Plans repeat weekly, monthly or yearly. They can have a checklist (packing, to-dos), a linked note, a place and a share button.
- Birthdays: a wish helper (sweet, funny, formal) with copy, share and a picture card. Gifts you tick are saved with the year, so you don't repeat one.
- "Add to phone calendar" saves an .ics file for one item, and the Calendar has "Export all to phone calendar". Birthdays repeat yearly in it, with the 9 am alerts.
- Today has a 7-day strip. Calendar shows a month summary and underlines busy days (4 or more items).
- Settings: optional fixed-date Indian holidays on the calendar, off by default. Moon-based festivals are not included.

## Stand-out notes
- Fonts: Neat print, Messy script and Marker pen (bundled Patrick Hand, Caveat, Permanent Marker, loaded only when a note uses one).
- Tape patterns (polka dots, stripes, checks, diamonds), doodle frames (dashed, frame, squiggle, corners), paper textures (crumpled, torn edge, graph).
- Stamps (DONE, URGENT, IDEA) that thud onto the card, a mood per note, cover gradients or the first photo, and a back side you flip by tapping the curl on the card.
- Sticker packs: Vibes, Study, Food, Travel, Memes.
- Note links: type [[ or tap "Link note". The linked note lists "Linked from".
- Whiteboard (Areas and sidebar): drag notes anywhere, red string joins linked notes. Moving a note does not change its edited time.
- Calendar has a Moods tab: a month of moods from the Today vibe check and note moods. Streak milestones (7, 14, 30, 50, 100) fire confetti once.

## Simpler editor and sheets
- Editor options are one row of round icon buttons (colour, font, paper, notebook, link, place, decorate). Place and location moved into their own small panel.
- Decorate is a row of icon tabs and shows one section at a time.
- Calendar: the Birthdays/Plans/Notes filter is one dropdown. The birthday and plan sheet keeps gifts, checklist, notes and wish collapsed, and its actions are icon buttons.

## Cleaner screens
- Areas is a two-column grid of icon tiles (the hint shows on hover).
- Today: the daily prompt moved into the Main quest sticky, and Vibe check is one short row.
- Settings: Notebooks, LinkedIn post templates and Expense and shopping categories start folded.

## Sticky header
- The A1Notes logo and the icon menu stay pinned at the top of every screen while you scroll. The bar is nearly solid, so content no longer shows through. Tapping the logo goes to Notes.
- On Notes, the search and filter row sticks under the top bar instead of covering it.

## Fan-arc + button
- The + button is sunset orange and fans five quick starts out in a quarter circle: Note, List, Voice (new note that starts voice typing), Plan (opens the plan sheet) and Pads (the full template gallery). Tap the scrim, press Escape or tap the × to close.

## Motion, sound and delete
- Hold a note and drag it well below where it started (mostly straight down) to delete it. The bin lights up with "Release to delete". Dropping on the bin still works, and Undo stays in the toast.
- New delete animation in every look: the note scrunches into a ball, shakes, and is tossed to the bottom of the screen in a puff of paper bits, with a paper-crunch sound and a vibration pattern.
- New synthesized sounds (no audio files): crunch for delete, swish for archive, thunk for pin, sparkle when a checklist is fully ticked. Sounds are now on by default for new installs; existing installs keep their Settings choice.
- Ticking the last box of a checklist plays a sparkle and a small confetti burst.
- A held note sways gently. The streak flame flickers.
- The desk light follows the time of day: warm morning, neutral daytime, dusky evening, cool night. Off in dark themes.
- The sticker picker gets a seasonal pack (Diwali, Holi, Winter, Monsoon or Summer).


## More motion
- Archive: the note folds in half and slides toward the tab bar before it is archived, with a swish.
- Restore (from Trash, from Archive, or Undo): the note unfolds and floats back up.
- Empty trash: a thunk and a puff of paper bits as the bin empties.
- Reminders: the alert rings like an alarm (shake, buzz pattern and chime). A birthday today also throws confetti.
- Voice typing: the Listening pill pulses and shows a live sound wave.
- Locked notes: the padlock snaps shut when the card appears.
- Today: the greeting types itself out and the streak count rolls up. The streak flame flickers.
- Calendar: the month grid flips in when you change month.
- Search: matched words flash once.
- All of these are skipped when reduced motion is on.

## Cool and smooth
- Opening a note: the editor now grows out of the card you tapped instead of sliding up from the bottom.
- Notes glide to their new places when others are added, removed, pinned or filtered.
- Swipe left or right on empty space to move between Notes, Today, Archive and Trash. Swipe in from the left edge to go back.
- Shake the phone while the Undo toast is showing to undo the last delete or archive.
- Pull down a lot further than for refresh (the icon turns into +) to start a new note.
- Tap the logo five times for a surprise.
- Tilt the phone and pins and stickers drift slightly. Pins get a slow shine. Stickers drop on with a bounce.
- A small ink dot flicks off the caret while you type. Optional sparkle trail behind the mouse on desktop (Settings, Sparkle trail).
- Today: soft rain when your mood is low, a sun glow when it is high.
- Confetti when a focus session ends and when a habit reaches a 7-day streak.
- Buttons press down slightly when tapped.
- All of these are skipped when reduced motion is on.

## Trash and Archive motion
- Trash: notes drop into the bin one after another, slightly crooked. Older notes wash out, each shows a "N days left" bar, and the last 3 days pulse red.
- Delete forever shreds the note into strips that fall away, with a shredder sound. Empty trash ends with a slam and a sparkle.
- Restore and unarchive: the note shrinks and flies to the Notes tab, which bounces, with a whoosh.
- Archive: notes slide in from alternating sides, grouped under month tabs ("Archived in December 2026") with counts. Archiving folds the note into the tab, with a lid sound. The empty shelf has sleeping z's.
- Tab bar: the Trash icon fills with paper as notes pile up and its lid tilts open. Archive and Trash show a count badge that rolls to the new number.
- Select mode ticks pop on and selected notes lift. Several notes archived, deleted or restored together move in a short wave. The Undo button has a spinning rewind arrow.

## Fun and personality
- Today has a buddy: a small sticky note with a face. It sleeps late at night, looks sad if your streak broke, and cheers when your tasks are clear. Tap it for a new line.
- Levels and XP: points come from your notes, ticked tasks, streak, pins, decorated notes and links. A bar shows progress to the next level, with a level-up celebration. Nothing extra is stored.
- 12 badges (First note, Week warrior, Night owl, Connector and more). Trophies shelf is in Settings.
- Quote of the day card flips in each morning. One-tap Journal, Gratitude and Weekly review notes, and a Surprise me button that opens a random old note.
- Slash menu now has emoji: type / then smile, fire, idea, rocket and so on.
- Tags get their own steady colour dot.
- Timeline screen (Areas and the sidebar): every note along a date line.
- Sound style in Settings: Paper, Soft or Retro arcade.
- Panic cover (Settings, off by default): three fingers on the screen, or Shift+Esc, shows a working calculator over the app. Press and hold the number display to come back.
- Not built, on purpose: photo scan to text and cloud backup (the spec rules out AI services and external requests), a floating quick-capture bubble and an app icon picker (need a native app).
