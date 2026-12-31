#!/usr/bin/env node
// What a list has painted when it is opened, sheet by sheet: how many, how
// large, and what each cost (the form's drawing code, the painting, and making a
// picture of it). For finding which drawing in which form to make cheaper.
//
//   node scripts/perf/sheets.mjs <label> [--lists gifts,tv] [--throttle 4] [--top 8] [--port 8484] [--json out.json] [--programs] [--dwell 1500] [--cold]
//
// --programs keeps, in the json, the text of every small program the graphics
// card was asked to build for the list. --dwell is how long the home screen is
// left alone before the list is pressed. --cold starts a new browser for each
// list, so that the card has built nothing yet, as on a first ever visit: in
// one browser a later list finds programs an earlier one had built.
//
// Needs an export made by export.mjs (the costs are only kept in a build made
// to be measured). An export made with --baseline shows the cost of painting
// without a graphics card, which is how a phone still paints.
import { writeFile } from 'node:fs/promises';
import path from 'node:path';

import { chromium } from 'playwright-core';

import { LISTS } from './lib/lists.mjs';
import { IN_PAGE, find, settled, watched } from './lib/page.mjs';
import { serve } from './lib/serve.mjs';

const args = process.argv.slice(2);
const option = (name, otherwise) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : otherwise);
const label = args.find((arg, at) => !arg.startsWith('--') && !(args[at - 1] ?? '').startsWith('--'));
if (!label) {
  console.error('usage: node scripts/perf/sheets.mjs <label> [--lists gifts,tv] [--throttle 4] [--top 8]');
  process.exit(2);
}
const lists = option('lists', Object.keys(LISTS).join(',')).split(',');
const throttle = Number(option('throttle', 1));
const top = Number(option('top', 8));
const host = await serve(path.resolve('dist', 'perf', label), Number(option('port', 8484)));
const cold = args.includes('--cold');
let browser = await chromium.launch({ channel: 'chrome', headless: true });
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ms = (n) => `${Math.round(n)} ms`.padStart(8);
const all = {};

/** Somebody who has come in as a guest and seen the home screen once. */
async function entered() {
  const made = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await made.addInitScript(IN_PAGE);
  const page = await made.newPage();
  await page.goto(`${host.url}/`, { waitUntil: 'networkidle' });
  await page.getByText('Have a look round first').first().click();
  await page.waitForFunction(() => window.__perf.homeAt !== null);
  await page.waitForTimeout(1500);
  await page.close();
  return made;
}
let context = await entered();
for (const id of lists) {
  if (cold && id !== lists[0]) {
    await browser.close();
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    context = await entered();
  }
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  try {
    // Nothing kept from an earlier list in this run: every sheet is painted, as on a first visit.
    await page.goto(`${host.url}/`, { waitUntil: 'commit' });
    await page.evaluate(() => new Promise((resolve) => { const gone = indexedDB.deleteDatabase('bucket-list-artwork'); gone.onsuccess = gone.onerror = gone.onblocked = () => resolve(); }));
    await page.goto(`${host.url}/`, { waitUntil: 'commit' });
    await page.waitForFunction(() => window.__perf && window.__perf.homeAt !== null && window.__perf.coverGoneAt !== null, null, { timeout: 90000 });
    await settled(page, { quiet: 1500, limit: 60000 });
    await page.waitForTimeout(Number(option('dwell', 0)));
    const pattern = new RegExp(`^${escape(LISTS[id].title)}, `);
    await page.evaluate(([source]) => {
      [...document.querySelectorAll('[role="button"]')].find((el) => new RegExp(source).test(el.getAttribute('aria-label') ?? ''))?.scrollIntoView({ block: 'center' });
    }, [pattern.source]);
    await page.waitForTimeout(400);
    const at = await find(page, pattern, { role: 'button' });
    if (!at) throw new Error(`"${LISTS[id].title}" is not on the home screen`);
    await page.evaluate(() => { window.__blSheets = []; });
    const before = await page.evaluate(() => ({ built: window.__blPrograms?.built ?? 0, waited: window.__blPrograms?.waited ?? 0 }));
    const opened = await watched(page, () => page.mouse.click(at.x, at.y), { need: ['form-in'], quiet: 1500, limit: 90000 });
    const sheets = await page.evaluate(() => window.__blSheets ?? []);
    const cost = (one) => one.record + one.paint + one.pack;
    const sum = (pick) => sheets.reduce((total, one) => total + pick(one), 0);
    const programs = await page.evaluate(() => window.__blPrograms ?? { built: 0, waited: 0, sources: [] });
    all[id] = { readable: opened['form-inShown'], painted: opened.painted, firstScreen: opened.paintedFirst, longest: opened.longest, blocked: opened.blocked, sheets, programs: { ahead: before.built, built: programs.built - before.built, waited: programs.waited - before.waited, sources: args.includes('--programs') ? programs.sources.slice(before.built) : undefined } };
    console.log(`\n${id} (x${throttle}): ${sheets.length} sheets, ${(sum((one) => one.pixels) / 1e6).toFixed(1)} megapixels, in ${Math.round(opened['form-inShown'] ?? 0)} ms after the press, first screen painted ${Math.round(opened.paintedFirst ?? 0)}, everything ${Math.round(opened.painted ?? 0)}`);
    console.log(`  drawing code ${ms(sum((one) => one.record))}   painting ${ms(sum((one) => one.paint))}   making pictures ${ms(sum((one) => one.pack))}`);
    console.log(`  longest stall ${ms(opened.longest ?? 0)}   blocked ${ms(opened.blocked ?? 0)}   programs built ${programs.built - before.built} (and ${before.built} ahead), ${ms(programs.waited - before.waited).trim()} waiting for them`);
    const held = sheets.filter((one) => (one.longest ?? 0) > 100);
    console.log(`  sheets that held the page over 100 ms in one go: ${held.length}${held.length ? ` (${[...held].sort((a, b) => b.longest - a.longest).slice(0, 4).map((one) => `${Math.round(one.longest)} ms ${one.name.split('/').slice(0, 2).join('/').slice(0, 34)}`).join(', ')})` : ''}; longest of any ${Math.round(Math.max(0, ...sheets.map((one) => one.longest ?? 0)))} ms; parts ${sum((one) => one.parts ?? 1)}`);
    for (const one of [...sheets].sort((a, b) => cost(b) - cost(a)).slice(0, top)) {
      console.log(`  ${ms(cost(one))}  (${ms(one.record).trim()} + ${ms(one.paint).trim()} + ${ms(one.pack).trim()})  ${(one.pixels / 1e6).toFixed(2)} MP  ${one.how === 'card' ? '' : 'slow  '}${one.name.slice(0, 90)}`);
    }
  } catch (error) {
    console.log(`\n${id}: ${String(error?.message ?? error).split('\n')[0]}`);
  } finally {
    await page.close();
  }
}
if (option('json')) await writeFile(option('json'), `${JSON.stringify(all, null, 1)}\n`);
await browser.close();
await host.close();
