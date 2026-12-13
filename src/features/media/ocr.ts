/** Tidy raw OCR output: join broken lines inside a paragraph, keep blank lines between paragraphs. */
export function cleanOcrText(raw: string): string {
  return raw
    .replace(/\r/g, '')
    .split(/\n{2,}/)
    .map((p) => p.split('\n').map((l) => l.trim()).filter(Boolean).join(' ').replace(/\s{2,}/g, ' '))
    .filter(Boolean)
    .join('\n\n')
    .trim();
}

/**
 * Read the text in a photo, on the phone. The OCR engine (about 4 MB, plus 3 MB of English data) is fetched from this app's own
 * address the first time and cached for offline use. Nothing is uploaded.
 */
export async function scanText(image: Blob, onProgress?: (percent: number, status: string) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    workerPath: '/ocr/worker.min.js', corePath: '/ocr', langPath: '/ocr/lang', workerBlobURL: false, gzip: true,
    logger: (m) => onProgress?.(Math.round((m.progress ?? 0) * 100), m.status),
  });
  try {
    const { data } = await worker.recognize(image);
    return cleanOcrText(data.text);
  } finally {
    await worker.terminate();
  }
}
