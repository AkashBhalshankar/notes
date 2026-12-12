import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { speechSupported, startSpeech, type Session } from '../features/media/speech';
import { useUI } from '../app/store';
import { haptic } from '../lib/haptics';
import { askConfirm } from './Alert';

/** Tap, speak, and the words land in the field. Same speech service and first-use notice as the editor. Hidden where the browser has no speech support. */
export function MicButton({ onText, label = 'Speak', text, className = '' }: { onText: (text: string) => void; label?: string; text?: string; className?: string }) {
  const [on, setOn] = useState(false);
  const session = useRef<Session | null>(null);
  const showToast = useUI((s) => s.showToast);
  useEffect(() => () => session.current?.stop(), []);
  if (!speechSupported()) return null;

  const begin = () => {
    session.current = startSpeech({
      continuous: false,
      onText: (t) => { if (t) onText(t); },
      onEnd: (err) => {
        setOn(false); session.current = null;
        if (err === 'not-allowed' || err === 'service-not-allowed') showToast('Microphone is blocked. Allow it in the browser settings.');
        else if (err && err !== 'no-speech' && err !== 'aborted') showToast('Voice typing stopped. Check your connection.');
      },
    });
    if (session.current) { setOn(true); haptic(10); }
  };
  const toggle = async () => {
    if (on) { session.current?.stop(); return; }
    if (!useUI.getState().voiceIntroSeen) {
      const ok = await askConfirm("Your browser will ask to use the microphone. Speech is turned into text by your browser's speech service, so it may be sent to that service. The app itself never uploads anything.", { ok: 'Continue' });
      if (!ok) return;
      useUI.getState().setPref('voiceIntroSeen', true);
    }
    begin();
  };
  return (
    <button type="button" aria-label={on ? 'Stop listening' : label} aria-pressed={on} title={on ? 'Stop listening' : label}
      onMouseDown={(e) => e.preventDefault()} onClick={() => void toggle()}
      className={`press mic-btn shrink-0 rounded-full ${text ? 'flex items-center gap-1 px-2.5 py-1 text-xs font-medium' : 'grid h-9 w-9 place-items-center'} ${on ? 'is-live bg-[#e0306f] text-white' : text ? 'tint text-accent' : 'text-accent'} ${className}`}>
      {on ? <Square size={text ? 12 : 14} fill="currentColor" aria-hidden /> : <Mic size={text ? 14 : 18} aria-hidden />}{text}
    </button>
  );
}
