import { nanoid } from 'nanoid';
import { db } from '../../db/db';
import type { Attachment } from '../../db/types';

const MAX = 1200;

/** Scale to at most 1200 px on the long side and re-encode as JPEG 0.75. */
export async function compressImage(file: Blob): Promise<{ blob: Blob; w: number; h: number }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff'; // JPEG has no transparency
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.75));
  if (!blob) throw new Error('Could not process the image');
  return { blob, w, h };
}

export async function addAttachment(noteId: string, blob: Blob, kind: Attachment['kind'], w?: number, h?: number) {
  const att: Attachment = { id: nanoid(), noteId, kind, blob, w, h, createdAt: Date.now() };
  await db.attachments.add(att);
  return att.id;
}

export const removeAttachment = (id: string) => db.attachments.delete(id);
