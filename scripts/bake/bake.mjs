#!/usr/bin/env node
// Paints the artwork each example list opens with, once, with the built app
// itself, and puts it beside the app as packs of pictures, so that nobody's
// phone has to paint it on a first visit (src/forms/shared/baked.web.ts).
//
//   node scripts/bake/bake.mjs <exported site> [--base /bucket-list] [--lists recipes,diy] [--sizes 393x852,390x664] [--port 8095]
//   node scripts/bake/bake.mjs <exported site> --check [--base /bucket-list]
//
// Run it after every export that is to be published (public-copy.mjs does).
// The packs belong to that one build: they are written into its folder and
// named in its index.html, nothing is kept in the repository, and a build that
// has not been baked paints everything itself. So a changed drawing cannot show
// an old picture.
//
// Every size of phone is a visit in a browser of its own: come in as a guest,
// open each example list, wait until the app has kept what it painted in the
// browser's database (saved.web.ts, which also squeezes it), and take it from
// there. There is nothing of anybody's in it: only the example lists exist.
//
// It ends by visiting again with the packs in place, and fails if a list still
// paints sheets it should have found. --check does only that.
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { chromium } from 'playwright-core';

import { LISTS } from '../perf/lib/lists.mjs';
import { serve } from '../perf/lib/serve.mjs';

/**
 * The page's size on the phones there are, in points: with the browser's bars,
 * and for some with none (a page kept on the Home Screen). Nearly everything
 * goes by the width. What has the height in its name (a wall's light, the
 * parks map) is painted on the phone at any height not here.
 */
const PHONES = [
  '360x780', '360x640', '375x629', '375x667', '384x700', '390x664', '390x844', '393x659', '393x852', '393x727',
  '402x681', '402x874', '411x731', '412x839', '414x715', '428x746', '430x739', '430x932', '440x763',
];
/**
 * The style picker on a computer shows each style on a drawn phone this wide
 * (`PHONE` in src/ui/styles/LiveForm.tsx), with room at its top and bottom that
 * the lists themselves are not given here. What it paints beyond that width's
 * own pack goes in one more for each form, called `picker`.
 */
const PICKER = { width: '393', window: { width: 1280, height: 800 } };
/** Browsers at once. */
const TOGETHER = 4;
/** A list is done when nothing more has been kept for this long... */
const STILL_MS = 5000;
/** ...and paints no sheets if none has been by now. */
const NONE_MS = 14_000;
const MARK = /<script id="baked">.*?<\/script>\s*/s;

const args = process.argv.slice(2);
const option = (name, otherwise) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : otherwise);
const dir = args[0] && !args[0].startsWith('--') ? path.resolve(args[0]) : null;
if (!dir || !existsSync(path.join(dir, 'index.html'))) {
  console.error('usage: node scripts/bake/bake.mjs <exported site> [--check] [--base /folder]');
  process.exit(2);
}
const index = path.join(dir, 'index.html');
const folder = path.join(dir, 'baked');
const base = option('base', '');
const sizes = option('sizes', PHONES.join(',')).split(',');
const widthOf = (size) => size.split('x')[0];
const widths = [...new Set(sizes.map(widthOf))];
const lists = option('lists', Object.keys(LISTS).join(',')).split(',');
const port = Number(option('port', 8095));

/** What is in the app's own database of painted sheets, in the order they were painted. The pictures too, if asked. */
const kept = (page, pictures) => page.evaluate(async (whole) => {
  const name = 'bucket-list-artwork';
  // Opened before the app has made it, it would be made empty.
  if (!(await indexedDB.databases()).some((one) => one.name === name)) return [];
  const done = (request) => new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
  const database = await done(indexedDB.open(name));
  try {
    const read = database.transaction(['about', 'pictures']);
    const [names, about] = [read.objectStore('about'), read.objectStore('about')].map((store, at) => (at ? store.getAll() : store.getAllKeys()));
    const files = whole ? [read.objectStore('pictures').getAllKeys(), read.objectStore('pictures').getAll()].map(done) : [[], []];
    const [keys, notes, held, blobs] = await Promise.all([done(names), done(about), ...files]);
    const text = (blob) => new Promise((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.readAsDataURL(blob); });
    const by = new Map(await Promise.all(held.map(async (key, at) => [key, [blobs[at].type, await text(blobs[at])]])));
    return keys.map((key, at) => ({ key, ...notes[at], type: by.get(key)?.[0], file: by.get(key)?.[1] }))
      .filter(({ key }) => !key.startsWith('\u0000')).sort((a, b) => a.madeAt - b.madeAt);
  } finally {
    database.close();
  }
}, pictures);

/** Wait until nothing more is being kept. How many there are then. */
async function still(page, before) {
  let [count, since] = [before, Date.now()];
  while (Date.now() - since < (count > before ? STILL_MS : NONE_MS)) {
    await page.waitForTimeout(500);
    const now = (await kept(page, false)).length;
    if (now !== count) [count, since] = [now, Date.now()];
  }
  return count;
}

/** One phone's visit: every sheet it painted, list by list. Or the style picker's, on a computer, style by style. */
async function visit(url, size, take, lists) {
  const picker = size === 'picker';
  const [width, height] = size.split('x').map(Number);
  const painted = [];
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const context = await browser.newContext(
      picker ? { viewport: PICKER.window, deviceScaleFactor: 3 } : { viewport: { width, height }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
    );
    const page = await context.newPage();
    await page.goto(`${url}/`, { waitUntil: 'networkidle' });
    await page.getByText('Have a look round first').first().click();
    await page.locator('[role="button"][aria-label$=", example"]').first().waitFor();
    // Being a guest is written down a moment later. Gone before that, the next page is the welcome again.
    await page.waitForTimeout(2500);
    await page.goto(`${url}/`);
    await page.locator('[role="button"][aria-label$=", example"]').first().waitFor();
    let before = 0;
    if (picker) {
      // A name that says nothing of a topic, so each style wears the examples it was drawn for.
      await page.goto(`${url}/new?title=List`);
      await page.getByRole('tab', { name: /^Style/ }).click();
      const plates = page.locator('[role="button"][aria-label*="To tick:"]');
      await plates.first().waitFor();
      for (let at = 0; at < (await plates.count()); at++) {
        await plates.nth(at).click();
        before = await still(page, before);
      }
    }
    for (const id of picker ? [] : lists) {
      await page.goto(`${url}/list/${id}`);
      const count = await still(page, before);
      if (count > before) painted.push(id);
      before = count;
    }
    return { sheets: await kept(page, take), painted };
  } finally {
    await browser.close();
  }
}

async function inTurn(all, work) {
  const left = [...all];
  await Promise.all(Array.from({ length: Math.min(TOGETHER, left.length) }, async () => {
    while (left.length) await work(left.shift());
  }));
}

const formOf = (key) => key.slice(0, key.indexOf('/'));

async function bake() {
  rmSync(folder, { recursive: true, force: true });
  writeFileSync(index, readFileSync(index, 'utf8').replace(MARK, ''));
  const host = await serve(dir, port, base);
  /** form → size → sheets */
  const found = {};
  try {
    const at = async (size, which) => {
      const { sheets, painted } = await visit(host.url, size, true, which);
      for (const sheet of sheets) ((found[formOf(sheet.key)] ??= {})[size] ??= []).push(sheet);
      console.log(`${size}: ${sheets.length} sheets`);
      return painted;
    };
    // The first finds out which lists have any, and waits a long time for those that have not.
    const [first, ...others] = sizes;
    const which = await at(first, lists);
    await inTurn([...others, ...(widths.includes(PICKER.width) ? ['picker'] : [])], (size) => at(size, which));
  } finally {
    await host.close();
  }
  mkdirSync(folder);
  const shelf = {};
  const write = (form, which, sheets) => {
    if (!sheets.length) return;
    const files = sheets.map(({ file }) => Buffer.from(file, 'base64'));
    const head = Buffer.from(JSON.stringify(sheets.map(({ key, width, height }, at) => [key, files[at].length, width, height])));
    const size = Buffer.alloc(4);
    size.writeUInt32LE(head.length);
    const pack = Buffer.concat([size, head, ...files]);
    const name = `${form}-${which}.${createHash('sha256').update(pack).digest('hex').slice(0, 20)}.bin`;
    writeFileSync(path.join(folder, name), pack);
    (shelf[form] ??= {})[which] = name;
  };
  for (const [form, by] of Object.entries(found)) {
    const short = sizes.filter((size) => !by[size]);
    // A style none of the example lists wears: the picker alone has shown it.
    if (short.length === sizes.length) {
      write(form, 'picker', by.picker);
      continue;
    }
    if (short.length) throw new Error(`${form} painted nothing at ${short.join(', ')}: run it again`);
    /** What was painted at every one of these sizes. */
    const shared = (some) => new Set(by[some[0]].map(({ key }) => key).filter((key) => some.every((size) => by[size].some((one) => one.key === key))));
    const everywhere = widths.length > 1 ? shared(sizes) : new Set();
    write(form, 'all', by[sizes[0]].filter(({ key }) => everywhere.has(key)));
    for (const width of widths) {
      const heights = sizes.filter((size) => widthOf(size) === width);
      const wide = shared(heights);
      write(form, width, by[heights[0]].filter(({ key }) => wide.has(key) && !everywhere.has(key)));
      for (const size of heights) write(form, size, by[size].filter(({ key }) => !wide.has(key)));
      if (width === PICKER.width) write(form, 'picker', (by.picker ?? []).filter(({ key }) => !wide.has(key)));
    }
  }
  const html = readFileSync(index, 'utf8');
  if (!html.includes('<div id="root">')) throw new Error('index.html has no place for the list of packs');
  writeFileSync(index, html.replace('<div id="root">', () => `<script id="baked">window.__baked=${JSON.stringify(shelf)}</script>\n    <div id="root">`));
}

/** A build says which sizes it was baked for in its packs' names; one with nothing of its own height is known by its width. */
const bakedSizes = (shelf) => {
  const all = [...new Set(Object.values(shelf).flatMap(Object.keys))].filter((which) => which !== 'all' && which !== 'picker');
  return all.filter((which) => which.includes('x') || !all.some((one) => one.startsWith(`${which}x`)));
};

/** The packs named in the page: which there are, and what each list costs to fetch. */
function packsIn() {
  const written = MARK.exec(readFileSync(index, 'utf8'))?.[0];
  if (!written) throw new Error('this build has not been baked: its lists would be painted on the phone, seconds slower');
  const shelf = JSON.parse(written.slice(written.indexOf('=', written.indexOf('window.')) + 1, written.lastIndexOf('</script>')));
  const baked = bakedSizes(shelf);
  let total = 0;
  for (const [form, files] of Object.entries(shelf)) {
    const sizes = Object.fromEntries(Object.entries(files).map(([which, name]) => [which, statSync(path.join(folder, name)).size]));
    total += Object.values(sizes).reduce((sum, size) => sum + size, 0);
    const costs = baked.map((size) => (sizes.all ?? 0) + (sizes[widthOf(size)] ?? 0) + (size.includes('x') ? sizes[size] ?? 0 : 0));
    const kb = (size) => Math.round(size / 1024);
    console.log(`${form.padEnd(14)} a phone fetches ${kb(Math.min(...costs))} to ${kb(Math.max(...costs))} KB (${kb(sizes.all ?? 0)} of it the same for all), the picker ${kb(sizes.picker ?? 0)} KB of its own`);
  }
  console.log(`${(total / 1e6).toFixed(1)} MB of packs in all`);
  return shelf;
}

async function check() {
  const shelf = packsIn();
  const host = await serve(dir, port, base);
  // Those that have a pack. A list whose sheets are all found paints none, and is given the long wait.
  const onPhones = (form) => Object.keys(shelf[form] ?? {}).some((which) => which !== 'picker');
  const asked = lists.filter((id) => onPhones(LISTS[id].form));
  let wrong = 0;
  try {
    const some = bakedSizes(shelf).map((size) => (size.includes('x') ? size : sizes.find((one) => widthOf(one) === size)));
    const picker = Object.values(shelf).some((files) => files.picker) ? ['picker'] : [];
    await inTurn([...new Set([some[0], some[some.length >> 1], ...picker])], async (size) => {
      const painted = (await visit(host.url, size, false, asked)).sheets.filter(({ key }) => (size === 'picker' ? shelf[formOf(key)] : onPhones(formOf(key))));
      wrong += painted.length;
      console.log(`${size}, with the packs: ${painted.length} sheets still painted${painted.length ? `: ${painted.slice(0, 5).map(({ key }) => key).join(', ')}` : ''}`);
    });
  } finally {
    await host.close();
  }
  if (wrong) throw new Error('some sheets are not in the packs: bake again, or a sheet is given a different name each time');
}

try {
  if (!args.includes('--check')) await bake();
  await check();
} catch (error) {
  console.error(`bake: ${error.message}`);
  process.exit(1);
}
