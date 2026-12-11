import type { Note } from '../../db/types';
import { TAGLINE } from '../../config';
import { download } from '../backup/backup';

const PAPER = ['#ffffff', '#fde8ee', '#fff7d6', '#e3f6ea', '#e3eefe', '#ece6fb', '#ece9e4'];

/** Greedy word wrap. `width(s)` measures a string; words longer than a line are split. Stops at `maxLines` with an ellipsis. */
export function wrapLines(text: string, width: (s: string) => number, max: number, maxLines: number): string[] {
  const out: string[] = [];
  let truncated = false;
  outer: for (const para of text.split('\n')) {
    if (!para.trim()) { if (out.length && out[out.length - 1] !== '') out.push(''); continue; }
    let line = '';
    for (let word of para.split(/\s+/).filter(Boolean)) {
      while (width(word) > max) { // split a very long word
        let k = word.length;
        while (k > 1 && width(word.slice(0, k)) > max) k--;
        if (line) { out.push(line); line = ''; }
        out.push(word.slice(0, k)); word = word.slice(k);
        if (out.length >= maxLines) { truncated = true; break outer; }
      }
      const next = line ? `${line} ${word}` : word;
      if (width(next) <= max) line = next;
      else { out.push(line); line = word; if (out.length >= maxLines) { truncated = true; break outer; } }
    }
    if (line) out.push(line);
    if (out.length >= maxLines) { truncated = out.length > maxLines || truncated; break; }
  }
  const res = out.slice(0, maxLines);
  if (truncated && res.length) res[res.length - 1] = res[res.length - 1].replace(/\s*$/, '') + '…';
  return res;
}

async function draw(n: Pick<Note, 'title' | 'text' | 'color'>): Promise<Blob> {
  const W = 1080, PAD = 88;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  if (!g) throw new Error('canvas unavailable');
  const title = n.title.trim();
  const bodyFont = '400 40px system-ui, sans-serif', titleFont = '700 62px system-ui, sans-serif';
  g.font = titleFont;
  const tl = title ? wrapLines(title, (s) => g.measureText(s).width, W - PAD * 2, 3) : [];
  g.font = bodyFont;
  const bl = wrapLines(n.text.trim(), (s) => g.measureText(s).width, W - PAD * 2, 16);
  const H = Math.max(720, PAD + tl.length * 78 + (tl.length ? 36 : 0) + bl.length * 58 + PAD + 60);
  c.width = W; c.height = H;
  g.fillStyle = PAPER[n.color] ?? PAPER[0]; g.fillRect(0, 0, W, H);
  g.fillStyle = '#a8431f'; g.fillRect(PAD, PAD - 28, 72, 8); // the accent rule
  g.fillStyle = '#2f261d'; g.textBaseline = 'top';
  let y = PAD;
  g.font = titleFont; tl.forEach((l) => { g.fillText(l, PAD, y); y += 78; });
  if (tl.length) y += 36;
  g.font = bodyFont; bl.forEach((l) => { g.fillText(l, PAD, y); y += 58; });
  const logo = await new Promise<HTMLImageElement | null>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = '/icons/icon-192.png'; });
  if (logo) g.drawImage(logo, PAD, H - PAD - 14, 52, 52);
  g.font = '800 32px system-ui, sans-serif'; g.fillStyle = '#16335a';
  g.fillText('A1Notes', PAD + (logo ? 66 : 0), H - PAD - 12);
  g.font = '500 22px system-ui, sans-serif'; g.fillStyle = '#66584a';
  g.fillText(TAGLINE, PAD + (logo ? 66 : 0), H - PAD + 22);
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
  if (!blob) throw new Error('could not make image');
  return blob;
}

/** Share a note as a picture (share sheet where files are supported), otherwise download the PNG. */
export async function shareNoteImage(n: Pick<Note, 'title' | 'text' | 'color'>): Promise<'shared' | 'downloaded'> {
  const blob = await draw(n);
  const name = `${(n.title || 'note').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 40)}.png`;
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared'; } catch (e) { if ((e as Error).name === 'AbortError') return 'shared'; }
  }
  download(name, blob, 'image/png');
  return 'downloaded';
}
