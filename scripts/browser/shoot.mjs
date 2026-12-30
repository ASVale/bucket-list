#!/usr/bin/env node
// Opens a page of the running web build in the Chrome installed on this
// machine (headless, with real animation frames) and saves screenshots.
// Unlike a hidden preview pane, animations and timers run normally here, so
// this is the way to check motion, drags and anything time-based.
//
//   node scripts/browser/shoot.mjs <path-or-url> [--size 393x852] [--out file.png]
//        [--wait 1500] [--frames 6 --every 120] [--click "text or css"] [--full]
//
// --frames N --every MS  saves N screenshots MS apart after the click (out-1.png …)
// Paths are relative to http://localhost:8081. Output defaults to the OS temp dir.
import { chromium } from 'playwright-core';
import os from 'node:os';
import path from 'node:path';

const args = process.argv.slice(2);
const target = args.find((a) => !a.startsWith('--')) ?? '/';
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const has = (name) => args.includes(`--${name}`);
const [width, height] = opt('size', '393x852').split('x').map(Number);
const out = opt('out', path.join(os.tmpdir(), `shot-${Date.now()}.png`));
const url = target.startsWith('http') ? target : `http://localhost:8081${target}`;

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: width < 600,
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(Number(opt('wait', 1500)));
const click = opt('click');
if (click) {
  const locator = click.startsWith('css=') ? page.locator(click.slice(4)) : page.getByText(click, { exact: false });
  await locator.first().click();
}
const frames = Number(opt('frames', 1));
const every = Number(opt('every', 120));
for (let i = 1; i <= frames; i++) {
  const file = frames === 1 ? out : out.replace(/\.png$/, `-${i}.png`);
  await page.screenshot({ path: file, fullPage: has('full') });
  console.log(file);
  if (i < frames) await page.waitForTimeout(every);
}
const fps = await page.evaluate(
  () => new Promise((resolve) => {
    let n = 0;
    const t = performance.now();
    const tick = () => (performance.now() - t < 1000 ? (n++, requestAnimationFrame(tick)) : resolve(n));
    requestAnimationFrame(tick);
  }),
);
console.log(`frames in one second: ${fps}`);
if (errors.length) console.log(`console errors:\n${errors.slice(0, 10).join('\n')}`);
await browser.close();
