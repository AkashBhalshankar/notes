import { Link } from 'react-router-dom';
import { APP_NAME, PRIVACY_CONTACT, PRIVACY_UPDATED } from '../config';

const H = 'mt-5 text-base font-semibold';
const P = 'mt-1.5 text-sm text-muted';

/** Public privacy policy. Reachable without any account at /privacy, for the Play Store listing. */
export default function PrivacyScreen() {
  return (
    <div className="mx-auto max-w-xl px-4 pb-32 pt-4">
      <h1 className="text-2xl font-black">Privacy policy</h1>
      <p className="mt-1 text-xs text-muted">{APP_NAME} · last updated {PRIVACY_UPDATED}</p>

      <h2 className={H}>The short version</h2>
      <p className={P}>{APP_NAME} has no account, no server, no analytics and no ads. Your notes, photos, sketches and settings are saved only on your own device. We cannot see them.</p>

      <h2 className={H}>What is stored, and where</h2>
      <p className={P}>Notes, attachments, reminders, templates and preferences are kept in your browser or app storage on this device (IndexedDB). Nothing is uploaded. If you clear the app&apos;s data or uninstall it, the notes are gone, so use Settings &gt; Backup to save a file you control. You can protect a backup with a passphrase; we cannot recover a forgotten one.</p>

      <h2 className={H}>What we collect</h2>
      <p className={P}>Nothing. We do not collect, receive, sell or share personal data, device identifiers, location or usage statistics.</p>

      <h2 className={H}>Permissions</h2>
      <ul className={`${P} list-disc space-y-1 pl-5`}>
        <li><b>Camera</b>: only when you add a photo or scan a QR code. Images stay on the device.</li>
        <li><b>Microphone</b>: only when you start voice typing or a voice note.</li>
        <li><b>Notifications</b>: only to show reminders you set.</li>
        <li><b>Files</b>: only when you choose a backup or attachment to import or export.</li>
      </ul>

      <h2 className={H}>Voice typing</h2>
      <p className={P}>Voice typing uses your browser&apos;s built-in speech recognition. In Chrome and Android, your device may send the audio to Google&apos;s speech service to turn it into text. This is the one place audio can leave your device, it happens only while you use voice typing, and it is governed by Google&apos;s privacy policy. {APP_NAME} does not receive or store that audio. If you turn on Accurate voice in Settings, the app instead downloads a speech model (about 80 MB, from Hugging Face) once, and then turns speech into text on your device, so no audio is sent anywhere. Only the model download leaves your device.</p>

      <h2 className={H}>Children</h2>
      <p className={P}>{APP_NAME} collects no information from anyone, including children.</p>

      <h2 className={H}>Changes</h2>
      <p className={P}>If this policy changes, the new version and its date will appear on this page.</p>

      <h2 className={H}>Contact</h2>
      <p className={P}>{PRIVACY_CONTACT ? <a className="text-accent underline" href={`mailto:${PRIVACY_CONTACT}`}>{PRIVACY_CONTACT}</a> : 'Use the contact details on the store listing.'}</p>

      <p className="mt-8"><Link to="/settings" className="text-sm text-accent underline">Back to Settings</Link></p>
    </div>
  );
}
