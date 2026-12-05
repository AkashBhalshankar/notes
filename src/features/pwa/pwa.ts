import { registerSW } from 'virtual:pwa-register';
import { create } from 'zustand';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}
export const usePWA = create<{ install?: InstallEvent }>(() => ({}));

export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

/** Wires the install prompt and service worker toasts. Call once on start. */
export function initPWA(toast: (msg: string, action?: () => void, opts?: { label?: string; sticky?: boolean }) => void) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    usePWA.setState({ install: e as InstallEvent });
  });
  window.addEventListener('appinstalled', () => usePWA.setState({ install: undefined }));
  const update = registerSW({
    onNeedRefresh: () => toast('Update available', () => void update(true), { label: 'Tap to refresh', sticky: true }),
    onOfflineReady: () => toast('Offline ready'),
  });
}

export async function promptInstall() {
  const ev = usePWA.getState().install;
  if (!ev) return;
  await ev.prompt();
  await ev.userChoice;
  usePWA.setState({ install: undefined });
}
