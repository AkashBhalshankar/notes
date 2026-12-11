import { TAGLINE } from '../../config';
import { download } from '../backup/backup';
import { wrapLines } from '../notes/shareCard';

/** A birthday sticky as a picture: yellow note, pink tape, big handwriting, wish below. */
async function draw(name: string, line: string, wishText: string): Promise<Blob> {
  const W = 1080, H = 1080, PAD = 110;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (!g) throw new Error('canvas unavailable');
  g.fillStyle = '#fff4b8'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(120,90,10,0.12)'; for (let x = 30; x < W; x += 40) for (let y = 30; y < H; y += 40) g.fillRect(x, y, 3, 3);
  g.save(); g.translate(W / 2, H / 2); g.rotate(-0.025);
  g.shadowColor = 'rgba(120,90,10,0.35)'; g.shadowBlur = 40; g.shadowOffsetY = 18;
  g.fillStyle = '#ffe86a'; g.fillRect(-440, -400, 880, 800); g.shadowColor = 'transparent';
  g.fillStyle = 'rgba(255,140,205,0.85)'; g.fillRect(-90, -430, 180, 56);
  g.fillStyle = '#16335a'; g.textBaseline = 'top'; g.textAlign = 'center';
  g.font = '600 46px "Segoe Print","Comic Sans MS",cursive'; g.fillText('happy birthday', 0, -300);
  g.font = '700 96px "Segoe Print","Comic Sans MS",cursive';
  const nl = wrapLines(name, (s) => g.measureText(s).width, 760, 2);
  nl.forEach((l, i) => g.fillText(l, 0, -220 + i * 112));
  let y = -220 + nl.length * 112 + 10;
  if (line) { g.font = '600 44px "Segoe Print","Comic Sans MS",cursive'; g.fillText(line, 0, y); y += 76; }
  g.font = '500 34px system-ui, sans-serif';
  wrapLines(wishText, (s) => g.measureText(s).width, 740, 5).forEach((l, i) => g.fillText(l, 0, y + 20 + i * 48));
  g.restore();
  g.textAlign = 'left'; g.fillStyle = '#16335a'; g.font = '800 34px system-ui, sans-serif'; g.fillText('A1Notes', PAD - 50, H - 90);
  g.font = '500 22px system-ui, sans-serif'; g.fillStyle = '#66584a'; g.fillText(TAGLINE, PAD - 50, H - 50);
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'));
  if (!blob) throw new Error('could not make image');
  return blob;
}

/** Share the birthday card (share sheet where files work), otherwise download the PNG. */
export async function shareBirthdayCard(name: string, line: string, wishText: string): Promise<'shared' | 'downloaded'> {
  const blob = await draw(name, line, wishText);
  const file = new File([blob], `${name.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 30) || 'birthday'}-birthday.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared'; } catch (e) { if ((e as Error).name === 'AbortError') return 'shared'; }
  }
  download(file.name, blob, 'image/png');
  return 'downloaded';
}
