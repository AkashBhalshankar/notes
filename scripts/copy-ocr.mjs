// Copies the OCR engine (tesseract.js worker, WASM cores and English data) and the onnxruntime WASM used by voice typing from node_modules into public/ocr,
// so the app serves it from its own address: no CDN, works offline, and the Content-Security-Policy stays tight.
// Runs before dev and build. The files are not committed (see .gitignore) and are not precached by the service worker.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';

const jobs = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'public/ocr/worker.min.js'],
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'public/ocr/tesseract-core-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'public/ocr/tesseract-core-simd-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'public/ocr/tesseract-core-relaxedsimd-lstm.wasm.js'],
  ['node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs', 'public/ocr/ort/ort-wasm-simd-threaded.mjs'],
  ['node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm', 'public/ocr/ort/ort-wasm-simd-threaded.wasm'],
  ['node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'public/ocr/lang/eng.traineddata.gz'],
];
mkdirSync('public/ocr/lang', { recursive: true });
mkdirSync('public/ocr/ort', { recursive: true });
for (const [from, to] of jobs) {
  if (!existsSync(from)) { console.error(`OCR file missing: ${from}. Run npm install.`); process.exit(1); }
  copyFileSync(from, to);
}
console.log(`OCR engine copied (${jobs.length} files)`);
