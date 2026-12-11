import { useRef, useState } from 'react';
import { Modal } from '../../components/ui';
import { validPin } from '../../lib/pin';

const input = 'w-full rounded-lg border border-line bg-paper px-3 py-2 text-center text-xl tracking-[0.5em] outline-none focus:border-accent';

/** Ask for a PIN to open a locked note. Five wrong tries pause input for 30 seconds. */
export function PinPrompt({ onSubmit, onCancel }: { onSubmit: (pin: string) => Promise<boolean>; onCancel: () => void }) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const fails = useRef(0);
  const until = useRef(0);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Date.now() < until.current) { setErr(`Too many tries. Wait ${Math.ceil((until.current - Date.now()) / 1000)}s.`); return; }
    setBusy(true);
    const ok = await onSubmit(pin);
    setBusy(false);
    if (ok) return;
    setPin('');
    if (++fails.current >= 5) { until.current = Date.now() + 30_000; fails.current = 0; setErr('Too many tries. Wait 30 seconds.'); }
    else setErr('Wrong PIN');
  };
  return (
    <Modal title="Locked note" onClose={onCancel}>
      <form onSubmit={submit} className="space-y-3">
        <p className="pin-note hand-text" aria-hidden>private · enter your PIN to peel the tape</p>
        <input autoFocus inputMode="numeric" type="password" autoComplete="off" maxLength={6} aria-label="PIN" value={pin}
          onChange={(e) => { setPin(e.target.value.replace(/\D/g, '')); setErr(''); }} className={input} />
        {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
        <button disabled={!validPin(pin) || busy} className="w-full rounded-lg bg-accent py-2.5 text-onaccent disabled:opacity-40">Unlock</button>
      </form>
    </Modal>
  );
}

export function PinSetup({ onDone, onCancel }: { onDone: (pin: string) => void; onCancel: () => void }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const ok = validPin(a) && a === b;
  return (
    <Modal title="Lock this note" onClose={onCancel}>
      <form onSubmit={(e) => { e.preventDefault(); if (ok) onDone(a); }} className="space-y-3">
        <p className="text-sm text-muted">Choose a 4 to 6 digit PIN. If you forget it, the note cannot be recovered.</p>
        <input autoFocus inputMode="numeric" type="password" autoComplete="off" maxLength={6} aria-label="New PIN" placeholder="PIN" value={a} onChange={(e) => setA(e.target.value.replace(/\D/g, ''))} className={input} />
        <input inputMode="numeric" type="password" autoComplete="off" maxLength={6} aria-label="Confirm PIN" placeholder="Repeat PIN" value={b} onChange={(e) => setB(e.target.value.replace(/\D/g, ''))} className={input} />
        {b && a !== b && <p className="text-sm text-red-600">PINs do not match</p>}
        <p className="text-xs text-muted">Protects from casual viewing on this device. The text is encrypted; images and the title are not.</p>
        <button disabled={!ok} className="w-full rounded-lg bg-accent py-2.5 text-onaccent disabled:opacity-40">Lock note</button>
      </form>
    </Modal>
  );
}
