import { useEffect, useRef, useState } from 'react';
import { IconButton } from '../../components/ui';

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };
type DetectorCtor = new (o: { formats: string[] }) => Detector;

/** Decode a QR from an image source: the browser's BarcodeDetector if present, otherwise jsQR (loaded on demand). */
async function decode(src: HTMLVideoElement | ImageBitmap, canvas: HTMLCanvasElement): Promise<string | null> {
  const BD = (window as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
  if (BD) {
    try { return (await new BD({ formats: ['qr_code'] }).detect(src))[0]?.rawValue ?? null; } catch { /* fall through to jsQR */ }
  }
  const w = src instanceof HTMLVideoElement ? src.videoWidth : src.width;
  const h = src instanceof HTMLVideoElement ? src.videoHeight : src.height;
  if (!w || !h) return null;
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, w, h);
  const { default: jsQR } = await import('jsqr');
  return jsQR(ctx.getImageData(0, 0, w, h).data, w, h)?.data ?? null;
}

export default function QrScanner({ onText, onClose }: { onText: (text: string) => void; onClose: () => void }) {
  const [phase, setPhase] = useState<'intro' | 'scanning' | 'denied'>('intro');
  const [msg, setMsg] = useState('');
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef(document.createElement('canvas'));
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number>();
  const done = useRef(false);

  const stop = () => { clearInterval(timer.current); stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; };
  useEffect(() => stop, []);

  const finish = (text: string) => { if (done.current) return; done.current = true; stop(); onText(text); };

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setPhase('denied'); setMsg('This browser cannot open the camera.'); return; }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      stream.current = s;
      setPhase('scanning');
      requestAnimationFrame(() => {
        const v = video.current;
        if (!v) return;
        v.srcObject = s;
        void v.play();
        timer.current = window.setInterval(async () => {
          if (v.readyState < 2 || done.current) return;
          const text = await decode(v, canvas.current);
          if (text) finish(text);
        }, 250);
      });
    } catch {
      setPhase('denied');
      setMsg('Camera access was blocked. You can allow it in your browser settings, or pick a photo of the QR code instead.');
    }
  };

  const fromFile = async (f?: File) => {
    if (!f) return;
    setMsg('Reading…');
    try {
      const bmp = await createImageBitmap(f);
      const text = await decode(bmp, canvas.current);
      bmp.close();
      if (text) finish(text); else setMsg('No QR code found in that image. Try a sharper, closer photo.');
    } catch { setMsg('Could not read that image.'); }
  };

  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-black text-white" role="dialog" aria-label="Scan QR code">
      <div className="flex items-center justify-between px-2 pt-[env(safe-area-inset-top)]">
        <IconButton label="Close scanner" onClick={() => { stop(); onClose(); }}>✕</IconButton>
        <span className="text-sm">Scan a QR code</span><span className="w-11" />
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        {phase === 'intro' && (
          <>
            <p className="max-w-xs text-sm">The camera is used only to read the QR code on this device. Nothing is recorded or uploaded.</p>
            <button className="rounded-lg bg-accent px-5 py-3 text-onaccent" onClick={() => void start()}>Allow camera and scan</button>
          </>
        )}
        {phase === 'scanning' && <video ref={video} playsInline muted className="max-h-[70dvh] w-full max-w-sm rounded-xl bg-black object-cover" />}
        {msg && <p role="status" className="max-w-xs text-sm text-amber-200">{msg}</p>}
        <label className="cursor-pointer rounded-lg border border-white/40 px-4 py-2 text-sm">
          Choose a photo of a QR code
          <input type="file" accept="image/*" hidden onChange={(e) => { void fromFile(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
      </div>
    </div>
  );
}
