// Renders the iPhone/iPad startup images (public/splash/*.png) from the splash markup in index.html, with animation off.
// Dev tool: needs playwright-core and a Chromium path in CHROME.
// Usage: CHROME="C:/path/chrome.exe" node scripts/render-splash.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const html = readFileSync('index.html', 'utf8');
const style = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const splash = html.match(/<div id="splash"[\s\S]*?\n    <\/div>\n/)[0];
const sizes = JSON.parse(readFileSync('scripts/splash-sizes.json', 'utf8'));
mkdirSync('public/splash', { recursive: true });

const b = await chromium.launch({ executablePath: process.env.CHROME });
for (const { w, h, r } of sizes) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: r });
  const p = await ctx.newPage();
  await p.setContent(`<!doctype html><meta name="color-scheme" content="light"><style>html,body{margin:0}${style}#splash,#splash *{animation:none!important;transition:none!important}</style><body>${splash}`);
  writeFileSync(`public/splash/${w * r}x${h * r}.png`, await p.screenshot());
  await ctx.close();
}
await b.close();
console.log(`${sizes.length} startup images written`);
