// Generates simple app icons (terracotta tile with a paper note) as PNGs with no dependencies.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
function png(size, draw) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = draw(x / size, y / size);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const ACCENT = [201, 134, 74, 255], PAPER = [255, 253, 246, 255], LINE = [201, 134, 74, 255], CLEAR = [0, 0, 0, 0];
const inRound = (x, y, x0, y0, x1, y1, r) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
};
// scale < 1 shrinks the glyph into the maskable safe zone; full=true fills the whole tile.
const icon = (scale, full) => (x, y) => {
  if (!full && !inRound(x, y, 0, 0, 1, 1, 0.22)) return CLEAR;
  const u = (x - 0.5) / scale + 0.5, v = (y - 0.5) / scale + 0.5;
  if (inRound(u, v, 0.27, 0.2, 0.73, 0.8, 0.05)) {
    for (const ly of [0.36, 0.5, 0.64]) if (u > 0.35 && u < 0.65 && Math.abs(v - ly) < 0.017) return LINE;
    return PAPER;
  }
  return ACCENT;
};
writeFileSync('public/icons/icon-192.png', png(192, icon(1, false)));
writeFileSync('public/icons/icon-512.png', png(512, icon(1, false)));
writeFileSync('public/icons/maskable-512.png', png(512, icon(0.78, true)));
writeFileSync('public/icons/apple-touch-icon.png', png(180, icon(1, true)));
writeFileSync('public/icons/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#c9864a"/><rect x="27" y="20" width="46" height="60" rx="5" fill="#fffdf6"/><path d="M35 36h30M35 50h30M35 64h30" stroke="#c9864a" stroke-width="3.4"/></svg>`);
console.log('icons written');
