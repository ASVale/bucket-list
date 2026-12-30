// Enter the app as a guest in headless Chrome, then screenshot a list of paths.
// Usage: node scripts/browser/guest.mjs <outDir> <WxH> <path> [<path> ...]
import { chromium } from 'playwright-core';
const [outDir, size, ...paths] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
page.on('pageerror', (e) => errors.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.goto('http://localhost:8081/', { waitUntil: 'networkidle', timeout: 120000 });
await page.waitForTimeout(2500);
const guest = page.getByText('Have a look round first');
if (await guest.count()) { await guest.first().click(); await page.waitForTimeout(3500); }
console.log('after guest:', page.url());
for (const p of paths) {
  const name = (p.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home') + `_${width}.png`;
  if (p !== '/') {
    // Client-side navigation keeps the in-memory session (a reload would too, via storage).
    await page.goto('http://localhost:8081' + p, { waitUntil: 'networkidle', timeout: 120000 });
  }
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${outDir}/${name}` });
  console.log(p, '->', page.url(), name);
}
if (errors.length) console.log('console errors:\n' + [...new Set(errors)].join('\n'));
await browser.close();
