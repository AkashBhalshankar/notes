# A1Notes

Offline-first notes app (React + TypeScript + Vite + Dexie + TipTap), shipped as a website and installable PWA. Data stays in the browser (IndexedDB).

## Scripts
- `npm run dev` start dev server (service worker is off in dev)
- `npm run build` type-check and build to `dist/`
- `npm run preview` serve the build locally (test install and offline here)
- `npm run lint` / `npm run test` / `npm run format`
- `node scripts/render-icons.mjs` regenerate the app icons from `scripts/logo.svg` (dev tool, needs playwright-core and a Chromium path in `CHROME`)

## Deploy (Cloudflare Pages)
1. Push the repo to GitHub.
2. Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git.
3. Framework preset **Vite**, build command `npm run build`, output `dist`, Node 20.
4. `public/_redirects` (SPA fallback) and `public/_headers` (security headers, CSP, cache rules) are copied to `dist/` automatically.
5. Optional: add a custom domain. HTTPS is automatic and required for install, camera and mic.
Other hosts: Vercel needs a `vercel.json` rewrite of `/(.*)` to `/index.html`.

## Backup and restore
Settings > Backup > **Back up now** downloads `notes-backup-YYYY-MM-DD.json` (notes, notebooks, settings, attachments). **Restore from file** merges by id: nothing is duplicated and the newer edit wins. A weekly reminder appears when the last backup is over 7 days old (can be turned off).

## Export a single note
Editor > ⋯ > Export as TXT, Markdown or PDF.

## Known limitations
- Reminders in a closed web app are unreliable; this is a browser limit (see spec section 10).
- iOS Safari: no background reminders, and storage can be evicted. Back up often.
- Link and tag entry use simple browser prompts.
- Vibration works on Android Chrome only.
- QR scanning needs a camera and HTTPS; where the camera is blocked you can pick a photo of the code. Ticket-only QR codes cannot be turned into contacts.
- The study timer only counts while the app is open; a finished session is logged when you return.
- Health, workout and meal logs are plain numbers you enter; the app gives no medical advice.
- The daily spending alert, eye-rest and stretch nudges only show while the app is open. Restore overwrites whole settings entries (milk and maid marks, work logs) with the backup's copy.
- Voice typing works in Chrome and Edge. Chrome sends speech to its own service to transcribe it.
- PIN lock encrypts the note text and template fields. Title, tags and images are not encrypted. A lost PIN cannot be recovered.
