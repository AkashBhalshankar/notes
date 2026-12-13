import type { Session } from './speech';

/** Speech to text that runs on the phone (Whisper). It works out the language by itself and does not send audio anywhere. */
let worker: Worker | undefined;
let loaded = false;
let nextId = 1;
const waiting = new Map<number, { ok: (t: string) => void; fail: (e: Error) => void }>();
let loading: { ok: () => void; fail: (e: Error) => void; progress?: (pct: number) => void }[] = [];

function getWorker(): Worker {
  if (worker) return worker;
  const w = new Worker(new URL('./whisper.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (e: MessageEvent) => {
    const m = e.data as { type: string; pct?: number; id?: number; text?: string; message?: string };
    if (m.type === 'progress') loading.forEach((l) => l.progress?.(m.pct ?? 0));
    else if (m.type === 'ready') { loaded = true; const l = loading; loading = []; l.forEach((x) => x.ok()); }
    else if (m.type === 'text' && m.id !== undefined) { waiting.get(m.id)?.ok(m.text ?? ''); waiting.delete(m.id); }
    else if (m.type === 'error') {
      const err = new Error(m.message ?? 'voice model failed');
      if (m.id !== undefined) { waiting.get(m.id)?.fail(err); waiting.delete(m.id); }
      else { const l = loading; loading = []; l.forEach((x) => x.fail(err)); }
    }
  };
  worker = w;
  return w;
}

export const whisperSupported = () =>
  typeof Worker !== 'undefined' && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof AudioContext !== 'undefined';

/** Downloads (first time only) and starts the model. Progress is 0 to 100. */
export function loadWhisper(progress?: (pct: number) => void): Promise<void> {
  if (loaded) return Promise.resolve();
  const w = getWorker();
  return new Promise((ok, fail) => {
    const first = loading.length === 0;
    loading.push({ ok, fail, progress });
    if (first) w.postMessage({ type: 'load' });
  });
}

async function transcribe(blob: Blob): Promise<string> {
  const ctx = new AudioContext({ sampleRate: 16000 });
  let audio: Float32Array;
  try { audio = (await ctx.decodeAudioData(await blob.arrayBuffer())).getChannelData(0); } finally { void ctx.close(); }
  await loadWhisper();
  const id = nextId++;
  return new Promise((ok, fail) => {
    waiting.set(id, { ok, fail });
    getWorker().postMessage({ type: 'run', id, audio }, [audio.buffer]);
  });
}

interface Opts { continuous: boolean; onText: (t: string) => void; onStatus?: (s: 'listening' | 'working') => void; onEnd: (error?: string) => void }
interface Seg { rec: MediaRecorder; chunks: Blob[]; had: boolean }

/** Records, cuts at each pause, and turns every phrase into text. Tapping stop ends it. */
export function startWhisper(o: Opts): Session | null {
  if (!whisperSupported()) return null;
  let stopped = false, spoke = false, err: string | undefined;
  let stream: MediaStream | undefined, ctx: AudioContext | undefined, timer: ReturnType<typeof setInterval> | undefined;
  let cur: Seg | undefined, pending = 0, ended = false;
  const t0 = Date.now();
  let segStart = t0, lastLoud = t0;

  const settle = () => {
    if (!stopped || pending > 0 || cur || ended) return;
    ended = true;
    stream?.getTracks().forEach((t) => t.stop());
    void ctx?.close();
    o.onEnd(err);
  };
  const newSeg = () => {
    if (!stream) return;
    const rec = new MediaRecorder(stream);
    const seg: Seg = { rec, chunks: [], had: false };
    rec.ondataavailable = (e) => { if (e.data.size) seg.chunks.push(e.data); };
    rec.onstop = () => {
      if (cur === seg) cur = undefined;
      if (seg.had && seg.chunks.length) {
        pending++; o.onStatus?.('working');
        void transcribe(new Blob(seg.chunks, { type: rec.mimeType })).then((t) => { if (t) o.onText(t); })
          .catch(() => { err = 'model'; })
          .finally(() => { pending--; if (!stopped) o.onStatus?.('listening'); settle(); });
      } else settle();
    };
    rec.start();
    cur = seg; segStart = Date.now();
  };
  const cut = () => {
    const seg = cur;
    if (!seg || seg.rec.state === 'inactive') return;
    seg.had = spoke; spoke = false;
    if (o.continuous && !stopped) newSeg();
    else { stopped = true; if (timer) clearInterval(timer); }
    seg.rec.stop();
  };
  const stop = () => {
    if (stopped) return;
    stopped = true; if (timer) clearInterval(timer);
    if (cur && cur.rec.state !== 'inactive') { cur.had = spoke; cur.rec.stop(); } else settle();
  };

  void (async () => {
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { err = 'not-allowed'; stopped = true; settle(); return; }
    if (stopped) { settle(); return; }
    ctx = new AudioContext();
    const an = ctx.createAnalyser(); an.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Uint8Array(an.fftSize);
    newSeg(); o.onStatus?.('listening');
    timer = setInterval(() => {
      an.getByteTimeDomainData(buf);
      let s = 0;
      for (const v of buf) { const x = (v - 128) / 128; s += x * x; }
      const now = Date.now();
      if (Math.sqrt(s / buf.length) > 0.02) { spoke = true; lastLoud = now; }
      if (!spoke && now - t0 > (o.continuous ? 30000 : 8000)) { err = 'no-speech'; stop(); }
      else if (spoke && (now - lastLoud > 1300 || now - segStart > 25000)) cut();
    }, 100);
  })();
  return { stop };
}
