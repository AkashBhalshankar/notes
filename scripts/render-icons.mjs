// Renders scripts/logo.svg to the PNG icons. Dev tool: needs playwright-core and a Chromium path in CHROME.
// Usage: CHROME="C:/path/chrome.exe" node scripts/render-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const svg = readFileSync('scripts/logo.svg', 'utf8');
const inner = svg.replace(/^[\s\S]*?<rect width="100" height="100" rx="22" fill="url\(#g\)"\/>/, '').replace('</svg>', '');
const defs = svg.match(/<defs>[\s\S]*?<\/defs>/)[0];
const page = (size, { round, scale }) => `<body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${defs}
<rect width="100" height="100" ${round ? 'rx="22"' : ''} fill="url(#g)"/><g transform="translate(50 50) scale(${scale}) translate(-50 -50)">${inner}</g></svg></body>`;
const b = await chromium.launch({ executablePath: process.env.CHROME });
const p = await b.newPage();
for (const [file, size, opt] of [['icon-192', 192, { round: true, scale: 1 }], ['icon-512', 512, { round: true, scale: 1 }], ['maskable-512', 512, { round: false, scale: 0.78 }], ['apple-touch-icon', 180, { round: false, scale: 1 }]]) {
  await p.setViewportSize({ width: size, height: size });
  await p.setContent(page(size, opt));
  writeFileSync(`public/icons/${file}.png`, await p.screenshot({ omitBackground: true }));
}
await b.close();
writeFileSync('public/icons/favicon.svg', svg);
console.log('icons written');
