// Runs the Whisper speech model off the main thread. The model downloads once (from Hugging Face) and is kept in the browser cache.
import { env, pipeline } from '@huggingface/transformers';

env.allowLocalModels = false;
const wasm = env.backends.onnx.wasm;
if (wasm) { wasm.wasmPaths = '/ocr/ort/'; wasm.numThreads = 1; }

const MODEL = 'Xenova/whisper-base';
interface Asr { (audio: Float32Array, opts: Record<string, unknown>): Promise<{ text: string } | { text: string }[]> }
let asr: Promise<Asr> | undefined;

const post = (m: unknown) => (self as unknown as { postMessage: (m: unknown) => void }).postMessage(m);

function load(): Promise<Asr> {
  if (!asr) {
    const files = new Map<string, { loaded: number; total: number }>();
    asr = pipeline('automatic-speech-recognition', MODEL, {
      dtype: 'q8', device: 'wasm',
      progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
        if (p.status !== 'progress' || !p.file || !p.total) return;
        files.set(p.file, { loaded: p.loaded ?? 0, total: p.total });
        let l = 0, t = 0;
        files.forEach((f) => { l += f.loaded; t += f.total; });
        post({ type: 'progress', pct: Math.min(99, Math.round((l / t) * 100)) });
      },
    }) as unknown as Promise<Asr>;
    asr.catch(() => { asr = undefined; });
  }
  return asr;
}

(self as unknown as { onmessage: (e: MessageEvent) => void }).onmessage = async (e) => {
  const m = e.data as { type: 'load' } | { type: 'run'; id: number; audio: Float32Array };
  try {
    const run = await load();
    if (m.type === 'load') { post({ type: 'ready' }); return; }
    const out = await run(m.audio, { task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 });
    post({ type: 'text', id: m.id, text: (Array.isArray(out) ? out.map((o) => o.text).join(' ') : out.text).trim() });
  } catch (err) {
    post({ type: 'error', id: m.type === 'run' ? m.id : undefined, message: String(err) });
  }
};
