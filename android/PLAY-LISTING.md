# Play Store listing: copy and answers

## Before you submit (needs you)
- [ ] Deploy the site on HTTPS and note the domain.
- [ ] In `twa-manifest.json` set `packageId` (permanent) and replace both `YOUR-DOMAIN.pages.dev` entries.
- [ ] In `src/config.ts` set `PRIVACY_CONTACT` to a real contact email, rebuild, deploy.
- [ ] Privacy policy URL to paste in Play Console: `https://YOUR-DOMAIN/privacy`
- [ ] After the first upload, copy the Play App Signing SHA-256 into `public/.well-known/assetlinks.json` (template: `assetlinks.template.json`) and redeploy.
- [ ] Back up `android.keystore` and its passwords outside the repo.
- [ ] Run a closed test with 12+ testers for 14 days (new personal accounts).

## Store assets (in `store/`, not committed)
- Icon 512: `public/icons/icon-512.png`
- Feature graphic 1024x500: `store/feature-graphic-1024x500.png`
- Phone screenshots 1080x1920: `phone-1-notes`, `phone-2-today`, `phone-3-editor`, `phone-4-templates`, `phone-5-quick-add`
- Retake them if the look changes. Old set is in `store/old-design/`.

## Title (30 chars max)
A1Notes: Sticky Notes & Lists

## Short description (80 chars max)
Colourful sticky notes, checklists and reminders. Private, offline, no account.

## Full description
A1Notes is your brain, on sticky notes. Jot a thought, tick off a list, set a reminder, or keep a journal, all on a colourful wall that feels like paper.

PRIVATE BY DESIGN
- No account, no ads, no tracking. Your notes never leave your phone.
- Works fully offline.
- Lock any note with a PIN. Encrypt backups with your own passphrase.

MADE TO FEEL GOOD
- Pale sticky colours, tape, stickers, stamps and mood stickers.
- Drag to reorder, swipe to archive or pin, crush a note to throw it in the bin.
- Light and dark themes, many looks and desk backgrounds.

GET THINGS DONE
- Checklists, reminders with snooze, and a Today page for bills, birthdays and plans.
- Ready-made pads: journal, expenses, study, jobs, health, trips and more.
- Voice typing, photos, sketches, tags and notebooks.
- Search, links between notes, reading mode and a whiteboard.

YOURS TO KEEP
- Export to PDF, text or Markdown. Back up to a file and restore any time.

Tip: back up now and then in Settings. Notes live on your device, so clearing the app's data removes them.

## Data safety form
- Does the app collect or share user data? **No.**
- Data is processed only on the device and is not sent to the developer.
- Encryption in transit: not applicable (no data transmitted).
- Users can request deletion: data is local; uninstalling or clearing app data deletes it.
- Disclose in the form notes: voice typing uses the system speech service (Google), which may process audio. Mark it as not collected by the app. With Accurate voice on, a speech model is downloaded once from Hugging Face; audio stays on the device.

## Content rating and category
- Category: Productivity. Tags: notes, to-do, journal.
- Rating questionnaire: no violence, no user-generated sharing between users, no location, no purchases.

## Listing cautions
- Do not promise alarm-style reminders when the app is closed. Reminders fire while the app is open or running in the background service worker.
