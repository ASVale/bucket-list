// Sign up in headless Chrome, then screenshot a list of paths while signed in.
// Usage (Git Bash): MSYS_NO_PATHCONV=1 node scripts/browser/signedin.mjs <outDir> <WxH> [--steps] <path> [<path> ...]
import { chromium } from 'playwright-core';
import { onDevice } from './onDevice.mjs';
import { signUp } from './signup.mjs';
const args = process.argv.slice(2);
const steps = args.includes('--steps');
const [outDir, size, ...paths] = args.filter((a) => a !== '--steps');
const [width, height] = size.split('x').map(Number);
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
await onDevice(page);
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
page.on('pageerror', (e) => errors.push('PAGEERROR ' + String(e).slice(0, 300)));
await page.goto('http://localhost:8081/', { waitUntil: 'networkidle', timeout: 120000 });
await page.waitForTimeout(2500);
const shot = steps ? (n) => page.screenshot({ path: `${outDir}/ob_${n}_${width}.png` }) : undefined;
console.log('signed up, at', await signUp(page, { shot }));
for (const p of paths) {
  const name = 'in_' + (p.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home') + `_${width}.png`;
  if (p !== '/') await page.goto('http://localhost:8081' + p, { waitUntil: 'networkidle', timeout: 120000 });
  await page.waitForTimeout(3500);
  // Put away any unlock ceremony so the page itself is what gets photographed.
  for (let i = 0; i < 6; i++) {
    const away = page.getByRole("button", { name: /Skip the rest|^Done$/ }).first();
    if (!(await away.count()) || !(await away.isVisible().catch(() => false))) break;
    await away.click().catch(() => {});
    await page.waitForTimeout(1200);
  }
  await page.screenshot({ path: `${outDir}/${name}` });
  console.log(p, '->', new URL(page.url()).pathname, name);
}
if (errors.length) console.log('console errors:\n' + [...new Set(errors)].join('\n'));
await browser.close();
