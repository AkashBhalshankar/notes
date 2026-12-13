interface Rec extends EventTarget {
  lang: string; continuous: boolean; interimResults: boolean;
  start(): void; stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
}
type RecCtor = new () => Rec;
const Ctor = (): RecCtor | undefined =>
  (window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor }).SpeechRecognition ??
  (window as unknown as { webkitSpeechRecognition?: RecCtor }).webkitSpeechRecognition;

import { useUI } from '../../app/store';
import { startWhisper, whisperSupported } from './whisper';

const accurate = () => useUI.getState().accurateVoice && whisperSupported();
export const speechSupported = () => !!Ctor() || accurate();

/** "milk, eggs and bread" -> ["Milk", "Eggs", "Bread"] */
export function splitSpoken(text: string): string[] {
  return text
    .split(/,|\band\b/i)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => s[0].toUpperCase() + s.slice(1));
}

export interface Session { stop: () => void }

/**
 * Starts dictation. Calls onText for each finished phrase and onEnd when it stops. onInterim gets the words still being heard.
 * With Accurate voice on, the phone's own Whisper model is used (language found automatically); otherwise the browser's speech service in en-IN.
 */
export function startSpeech(opts: { continuous: boolean; onText: (t: string) => void; onInterim?: (t: string) => void; onStatus?: (s: 'listening' | 'working') => void; onEnd: (error?: string) => void }): Session | null {
  if (accurate()) return startWhisper(opts);
  const C = Ctor();
  if (!C) return null;
  const r = new C();
  r.lang = 'en-IN'; r.continuous = opts.continuous; r.interimResults = !!opts.onInterim;
  let err: string | undefined;
  r.onresult = (e) => {
    let heard = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) opts.onText(e.results[i][0].transcript.trim());
      else heard += e.results[i][0].transcript;
    }
    opts.onInterim?.(heard.trim());
  };
  r.onerror = (e) => { err = e.error; };
  r.onend = () => opts.onEnd(err);
  r.start();
  return { stop: () => r.stop() };
}
