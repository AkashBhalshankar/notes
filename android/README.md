# Android app (Trusted Web Activity)

The Play Store app is the same website in a full-screen Chrome shell. No second codebase. Data stays in the browser's IndexedDB, same as the PWA.

## Why TWA, not Capacitor
- No native code to maintain; every web deploy updates the app.
- Capacitor is only worth it for reliable closed-app reminders (`@capacitor/local-notifications`). Not built: it needs a second build pipeline. Revisit if closed-app reminders matter.

## Prerequisites
1. Site live on HTTPS (Cloudflare Pages) and installable (Lighthouse PWA check passes).
2. Node 20, JDK 17, Android SDK (Bubblewrap offers to download them).
3. Google Play developer account (one-time fee).

## Steps
1. Edit `twa-manifest.json`: set `host`, `iconUrl`, `maskableIconUrl`, and a real `packageId` (permanent once published).
2. `npm i -g @bubblewrap/cli`
3. In this folder: `bubblewrap init --manifest=https://YOUR-DOMAIN/manifest.webmanifest` (or reuse `twa-manifest.json`), then `bubblewrap build`. Creates `app-release-bundle.aab` and a signing keystore.
4. Back up `android.keystore` and its passwords somewhere safe. Never commit it (see `.gitignore`).
5. Upload the `.aab` in Play Console, turn on Play App Signing, copy the **SHA-256 certificate fingerprint** from App integrity.
6. Copy `assetlinks.template.json` to `public/.well-known/assetlinks.json`, set the package name and the fingerprint, deploy. Without this the app shows a Chrome address bar.
7. Store listing: icon 512, feature graphic 1024x500, 2+ phone screenshots, short and long description, privacy policy URL (state: all data stays on device, no accounts, no analytics), data-safety form (collects nothing).
8. Test on a real phone through an internal testing track before production. New personal accounts must run a closed test with 12+ testers for 14 days before production access.

## Checks after install
- No address bar (assetlinks verified).
- Share to Notes, shortcuts, camera, mic and notifications work.
- Backup file download and restore work.
