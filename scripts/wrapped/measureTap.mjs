// How quickly the lap of honour turns to the next card, measured on a slowed
// processor. For every card of a made-up person's story it reports:
//
//   swap     from the finger lifting to the start of the frame in which the
//            next card is the one in front (the page's own clock);
//   shown    from the finger lifting to the first picture the browser put on
//            screen in which the card has changed (the browser's screencast,
//            so it includes drawing the card, not only deciding to);
//   first    how long that first frame took;
//   longest  the longest frame while the card arrives, and how many frames
//            ran over two frames' time (33.4 ms);
//   back     the same two times for going back to the card before.
//
// The target is `shown` within two frames (33.4 ms) at four times slower.
//
//   node scripts/wrapped/measureTap.mjs [who] [--group richGroup] [--rate 4] [--size 393x852] [--base http://localhost:8097] [--no-back]
//   node scripts/wrapped/measureTap.mjs --build <label> [--port 8479] [--rate 4] [--size 393x852] [--no-back]
//
// The first needs the web dev server to be running already. The second
// measures what people will get: a production build made with
// `node scripts/perf/export.mjs <label>`, which it serves itself while it
// runs. The made-up people are not in that, so it goes in as a guest and plays
// the year of the example lists, made the guest's own in that browser. Both need Chrome. Never wrap it in the
// shell's `timeout`: it ends by itself.
import { Buffer } from 'node:buffer';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { chromium } from 'playwright-core';

import { serve } from '../perf/lib/serve.mjs';

const { PNG } = createRequire(import.meta.url)('pngjs');

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? args[at + 1] : fallback;
};
const group = opt('group', null);
const build = opt('build', null);
if (build && group) throw new Error('A guest has no groups, so --build plays the solo story only.');
const who = build ? `The example year, in ${build},` : group ?? (args[0] && !args[0].startsWith('--') ? args[0] : 'richYear');
const rate = Number(opt('rate', 4));
const [width, height] = opt('size', '393x852').split('x').map(Number);
const host = build ? await serve(fileURLToPath(new URL(`../../dist/perf/${build}`, import.meta.url)), Number(opt('port', 8479))) : null;
const base = host?.url ?? opt('base', 'http://localhost:8097');
const back = !args.includes('--no-back');
const FRAME = 1000 / 60;

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const deadline = setTimeout(async () => {
  console.log('Gave up after ten minutes.');
  await browser.close();
  process.exit(1);
}, 600000);
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(String(error).slice(0, 300)));

// Into the app as a guest, then to the made-up person's story.
await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 120000 });
await page.waitForTimeout(2000);
const guest = page.getByText('Have a look round first');
if (await guest.count()) {
  await guest.first().click();
  await page.waitForTimeout(3000);
}
if (build) {
  // What came with an example list is not part of anybody's year. In this browser alone, make it the guest's own.
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('bucket-list/list/')) localStorage.setItem(key, localStorage.getItem(key).replace(/,"from":"example"|"from":"example",/g, ''));
    }
  });
}
await page.goto(build ? `${base}/wrapped` : `${base}${group ? '/group/x' : ''}/wrapped?who=${who}`, { waitUntil: 'networkidle', timeout: 120000 });
await page.waitForTimeout(4000);

// The page keeps its own record: when each finger lifted, and when the card asked for came to the front.
await page.evaluate(() => {
  const log = { ups: [], frames: [], want: 1 };
  globalThis.__lapLog = log;
  // A card still to come waits beside the stage and is slid onto it (see `Layer` in Story.tsx), and one gone back
  // from is slid off again. Only what is written on the one sheet is read, because this runs in every frame.
  const across = (card) => Number(document.querySelector(`[data-testid="story-card-${card - 1}"]`)?.style.transform.split(',')[12] ?? 1);
  const inFront = () => across(log.want) === 0 && across(log.want + 1) !== 0;
  addEventListener('pointerup', (event) => log.ups.push({ at: event.timeStamp, wall: Date.now() - performance.now() + event.timeStamp }), true);
  const tick = (now) => {
    log.frames.push([now, inFront()]);
    if (log.frames.length > 3000) log.frames.splice(0, 1500);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});

const cdp = await context.newCDPSession(page);
const shots = [];
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  shots.push({ at: metadata.timestamp * 1000, data });
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
await cdp.send('Page.startScreencast', { format: 'png', maxWidth: Math.round(width / 3), maxHeight: Math.round(height / 3), everyNthFrame: 1 });
await cdp.send('Emulation.setCPUThrottlingRate', { rate });

const where = async () => (await page.locator('[role=progressbar]').first().getAttribute('aria-label')) ?? '';
const names = (await page.evaluate(() => globalThis.__lapCards)) ?? [];
const total = Number((await where()).split(' of ')[1]);

/** How much of the picture below the bar differs between two screencast frames, 0 to 1. */
function changed(a, b) {
  const [one, two] = [PNG.sync.read(Buffer.from(a, 'base64')), PNG.sync.read(Buffer.from(b, 'base64'))];
  if (one.width !== two.width || one.height !== two.height) return 1;
  let differ = 0;
  let seen = 0;
  for (let y = Math.round(one.height * 0.12); y < one.height; y += 2) {
    for (let x = 0; x < one.width; x += 2) {
      const at = (y * one.width + x) * 4;
      seen += 1;
      if (Math.abs(one.data[at] - two.data[at]) + Math.abs(one.data[at + 1] - two.data[at + 1]) + Math.abs(one.data[at + 2] - two.data[at + 2]) > 24) differ += 1;
    }
  }
  return differ / seen;
}

/** Tap, wait for the card to arrive, and read the times off the two records. */
async function turn(x, y, expect, arrival) {
  const before = await page.evaluate((want) => {
    globalThis.__lapLog.want = want;
    return { ups: globalThis.__lapLog.ups.length };
  }, expect);
  const still = shots.length - 1;
  // A finger is down for a moment; without that the work of it landing would be counted as the turn's.
  await page.mouse.click(x, y, { delay: 70 });
  await page.waitForTimeout(arrival);
  // Let the label catch up before anything reads it.
  await page.waitForFunction((want) => (document.querySelector('[role=progressbar]')?.getAttribute('aria-label') ?? '').startsWith(`${want} `), expect, { timeout: 8000 }).catch(() => {});
  const log = await page.evaluate((from) => ({ up: globalThis.__lapLog.ups[from], frames: globalThis.__lapLog.frames.slice(-900) }), before.ups);
  if (!log.up) return { missed: 'no tap seen' };
  const at = log.frames.findIndex(([now, there]) => now >= log.up.at && there);
  if (at < 0) return { missed: 'did not turn' };
  const swap = log.frames[at][0] - log.up.at;
  const first = (log.frames[at + 1]?.[0] ?? log.frames[at][0]) - log.frames[at][0];
  let longest = 0;
  let over = 0;
  for (let n = at + 2; n < log.frames.length; n++) {
    const took = log.frames[n][0] - log.frames[n - 1][0];
    longest = Math.max(longest, took);
    if (took > FRAME * 2 + 0.1) over += 1;
  }
  // The first picture after the finger lifted that is not the card that was there.
  const rest = shots[still];
  const seen = shots.slice(still + 1).find((shot) => shot.at >= log.up.wall && rest && changed(rest.data, shot.data) > 0.08);
  return { swap, first, longest, over, shown: seen ? seen.at - log.up.wall : undefined };
}

const ms = (value) => (value === undefined ? '    ?' : `${value.toFixed(0).padStart(4)} `);
console.log(`\n${who} at ${width}x${height}, processor slowed ${rate}x. Times in milliseconds; one frame is 16.7.\n`);
console.log('to card            swap shown first longest  slow frames   back: swap shown');
const rows = [];
for (let card = 2; card <= total; card++) {
  const name = names[card - 1] ?? `card ${card}`;
  // The card before must have arrived and its neighbours been made: the slow processor makes that take longer.
  await page.waitForTimeout(card === 2 ? 2500 : 1500);
  let forward = await turn(width * 0.9, height * 0.93, card, 4200);
  if (forward.missed && (await where()).startsWith(`${card - 1} `)) {
    // Something under the finger answered the tap for itself; the very edge of the card is always the stage's.
    forward = await turn(width - 6, height * 0.5, card, 4200);
  }
  let again = {};
  if (back && !forward.missed) {
    await page.waitForTimeout(1500);
    again = await turn(width * 0.08, height * 0.93, card - 1, 3000);
    if (!again.missed) {
      await page.waitForTimeout(1500);
      await page.mouse.click(width * 0.9, height * 0.93);
      await page.waitForTimeout(2500);
      await page.waitForFunction((want) => (document.querySelector('[role=progressbar]')?.getAttribute('aria-label') ?? '').startsWith(`${want} `), card, { timeout: 8000 }).catch(() => {});
      if (!(await where()).startsWith(`${card} `)) await page.keyboard.press('ArrowRight');
    }
  }
  rows.push({ name, forward, again });
  console.log(
    forward.missed
      ? `${name.padEnd(18)} ${forward.missed}`
      : `${name.padEnd(18)}${ms(forward.swap)}${ms(forward.shown)} ${ms(forward.first)}  ${ms(forward.longest)}   ${String(forward.over).padStart(3)}            ${again.missed ? again.missed : `${ms(again.swap)}${ms(again.shown)}`}`,
  );
  shots.splice(0, Math.max(0, shots.length - 4));
}

const timed = rows.filter(({ forward }) => forward.shown !== undefined);
const late = timed.filter(({ forward }) => forward.shown > FRAME * 2);
console.log(`\n${timed.length - late.length} of ${timed.length} cards were showing within two frames of the tap.`);
if (late.length) console.log(`Later than that: ${late.map(({ name, forward }) => `${name} (${forward.shown.toFixed(0)} ms)`).join(', ')}.`);
if (errors.length) console.log(`\nErrors on the page:\n${[...new Set(errors)].join('\n')}`);

clearTimeout(deadline);
await cdp.send('Page.stopScreencast').catch(() => {});
await browser.close();
await host?.close();
