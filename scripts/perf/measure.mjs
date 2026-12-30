#!/usr/bin/env node
// Measures an exported web build in the Chrome installed on this machine and
// writes the numbers to scripts/perf/results/<date>-<label>.json (and a table
// beside it). See scripts/perf/README.md for what each figure means.
//
//   node scripts/perf/measure.mjs <label> [--dir dist/perf/<label>] [--runs 5]
//        [--only bundle,startup,open,scroll,act,heap] [--lists films,books]
//        [--forms tape-shelf,plain] [--throttle 4,1] [--port 8477] [--fresh]
//
// It serves the folder itself (never port 8081 or 8090), so nothing else has to
// be running. A second run with the same label adds to the same file: measure
// one part again with --only. It has its own time limits; do not wrap it in the
// shell's `timeout`, which kills Chrome and looks like a page crash.
import { chromium } from 'playwright-core';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { FORMS, LISTS, TURN_BACK, TURN_OVER } from './lib/lists.mjs';
import { IN_PAGE, find, press, settled, watched } from './lib/page.mjs';
import { serve } from './lib/serve.mjs';
import { frameStats, round, summariseAll } from './lib/stats.mjs';
import { table } from './report.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const label = args.find((arg) => !arg.startsWith('--'));
if (!label) {
  console.error('usage: node scripts/perf/measure.mjs <label> [--only …] [--runs 5] (see the top of this file)');
  process.exit(2);
}
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? args[at + 1] : fallback;
};
const RUNS = Number(option('runs', 5));
const DIR = path.resolve(option('dir', path.join('dist', 'perf', label)));
const PORT = Number(option('port', 8477));
const ONLY = option('only', 'bundle,startup,open,scroll,act,heap').split(',');
const THROTTLES = option('throttle', '4,1').split(',').map(Number);
const SIZE = { width: 393, height: 852 };
const today = new Date().toISOString().slice(0, 10);
const OUT = path.resolve(option('out', path.join(here, 'results', `${today}-${label}.json`)));
const SHOTS = path.join(DIR, '..', 'shots', label);

const exists = (file) => stat(file).then(() => true, () => false);
if (!(await exists(path.join(DIR, 'index.html')))) {
  console.error(`${DIR} has no index.html. Export first: node scripts/perf/export.mjs ${label}`);
  process.exit(2);
}

/**
 * What has been measured so far under this label is kept, so that one part can
 * be done again without the rest. The file is read again before every change to
 * it: two runs at once (one for each speed, on different ports) can share it.
 */
const RESUME = args.includes('--resume');
const stored = async () => ((await exists(OUT)) ? JSON.parse(await readFile(OUT, 'utf8')) : {});
// `--fresh` forgets what was there, once, now: never later, or it would throw away what another run has added since.
if (args.includes('--fresh') && (await exists(OUT))) await writeFile(OUT, '{}\n');
let results = await stored();
const machine = { cpu: os.cpus()[0]?.model.trim(), threads: os.cpus().length, memoryGb: Math.round(os.totalmem() / 2 ** 30), platform: `${os.platform()} ${os.release()}` };
/** Change the stored results: `change` is given what is on disk now. */
const put = async (change) => {
  results = await stored();
  Object.assign(results, { label, date: today, machine: { ...results.machine, ...machine }, setup: { viewport: `${SIZE.width}x${SIZE.height}`, pixelRatio: 3, runs: RUNS, export: path.relative(process.cwd(), DIR).replaceAll('\\', '/') } });
  results.failures ??= [];
  change(results);
  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, `${JSON.stringify(results, null, 1)}\n`);
  await writeFile(OUT.replace(/\.json$/, '.md'), table(results));
};
const said = (text) => console.log(`[${new Date().toISOString().slice(11, 19)}] ${text}`);
/** Keep one measurement, or the reason there is none. */
async function keep(where, at, work, line) {
  const have = at.reduce((from, name) => from?.[name], results);
  if (RESUME && have !== undefined) return;
  let got;
  let why = null;
  try {
    got = await work();
  } catch (error) {
    why = String(error?.message ?? error).split('\n')[0].slice(0, 240);
  }
  await put((all) => {
    all.failures = all.failures.filter((one) => one.where !== where);
    if (why !== null) {
      all.failures.push({ where, message: why });
      return;
    }
    let into = all;
    for (const name of at.slice(0, -1)) into = into[name] ??= {};
    into[at.at(-1)] = got;
  });
  said(why === null ? `${where}: ${line(got)}` : `FAILED ${where}: ${why}`);
}
const key = (throttle) => `x${throttle}`;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const host = await serve(DIR, PORT);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-precise-memory-info'] });
machine.chrome = browser.version();

/** A new browser profile (nothing fetched before) that has already been let in as a guest. */
let entered = null;
async function fresh({ throttle = 1, network = null } = {}) {
  const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: 3, hasTouch: true, isMobile: true, storageState: entered ?? undefined });
  await context.addInitScript(IN_PAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error).split('\n')[0].slice(0, 200)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text().split('\n')[0].slice(0, 200)));
  const cdp = await context.newCDPSession(page);
  if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  if (network) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', network);
  }
  return { context, page, cdp, errors: () => [...new Set(errors)].slice(0, 5), close: () => context.close().catch(() => {}) };
}

/** The welcome screen is where a new browser lands. Go in as a guest once and keep what the app saved. */
async function enter() {
  const { context, page, close } = await fresh();
  await page.goto(`${host.url}/`, { waitUntil: 'networkidle' });
  const guest = page.getByText('Have a look round first');
  await guest.first().waitFor({ timeout: 30000 });
  await guest.first().click();
  await page.waitForFunction(() => window.__perf.homeAt !== null, null, { timeout: 30000 });
  await wait(1500);
  entered = await context.storageState();
  const kept = await page.evaluate(() => Object.keys(localStorage).filter((name) => name.startsWith('bucket-list/list/')).map((name) => [name.split('/')[2], localStorage.getItem(name)]));
  await close();
  // What each list is called on the home screen, and whether it is a checklist (no rating sheet).
  for (const [id, text] of kept) {
    if (!LISTS[id]) continue;
    const title = /"title":"((?:[^"\\]|\\.)*)"/.exec(text)?.[1];
    if (title) LISTS[id].title = JSON.parse(`"${title}"`);
    LISTS[id].checklist = /"kind":"checklist"/.test(text);
  }
}

const homeUp = (page) => page.waitForFunction(() => window.__perf && window.__perf.homeAt !== null && window.__perf.coverGoneAt !== null, null, { timeout: 90000 });
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Bring a list's object on the home screen into view and say where to press it. */
async function onHome(page, id) {
  const pattern = new RegExp(`^${escape(LISTS[id].title)}, `);
  await page.evaluate(([source]) => {
    const one = [...document.querySelectorAll('[role="button"]')].find((el) => new RegExp(source).test(el.getAttribute('aria-label') ?? ''));
    one?.scrollIntoView({ block: 'center' });
  }, [pattern.source]);
  await wait(400);
  const at = await find(page, pattern, { role: 'button' });
  if (!at) throw new Error(`"${LISTS[id].title}" is not on the home screen`);
  return at;
}

/** The first moment at or after `at` when no long task is running, or about to. */
function freeFrom(at, tasks) {
  let free = at;
  for (const [start, duration] of [...tasks].sort((a, b) => a[0] - b[0])) {
    if (start <= free + 50 && start + duration > free) free = start + duration;
  }
  return free;
}

/** Long tasks as [start, length] counted from the press, as the other figures are. */
const sincePress = (done) => done.tasks.map(([start, duration]) => [start - done.from, duration]);

const kinds = [
  ['js', /\.js$/],
  ['fonts', /\.(ttf|otf|woff2?)$/],
  ['wasm', /\.wasm$/],
];
const kindOf = (name) => kinds.find(([, pattern]) => pattern.test(name))?.[0] ?? 'other';

// ---------------------------------------------------------------- the export itself

async function bundle() {
  const files = [];
  const walk = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(file);
      else files.push(file);
    }
  };
  await walk(DIR);
  const totals = {};
  const largest = [];
  for (const file of files) {
    const body = await readFile(file);
    const kind = kindOf(file);
    const gz = kind === 'other' && !/\.(html|json)$/.test(file) ? body.length : gzipSync(body).length;
    totals[kind] ??= { files: 0, bytes: 0, gzip: 0 };
    totals[kind].files++;
    totals[kind].bytes += body.length;
    totals[kind].gzip += gz;
    if (kind === 'js') largest.push({ file: path.basename(file).replace(/-[0-9a-f]{20,}/, ''), bytes: body.length, gzip: gz });
  }
  const html = await readFile(path.join(DIR, 'index.html'), 'utf8');
  const first = [...html.matchAll(/<script src="([^"]+)"/g)].map(([, src]) => path.basename(src).replace(/-[0-9a-f]{20,}/, ''));
  return { totals, firstScripts: first, largest: largest.sort((a, b) => b.bytes - a.bytes).slice(0, 12) };
}

// ---------------------------------------------------------------- start-up

async function loadHome(page, quiet = 1500) {
  await page.goto(`${host.url}/`, { waitUntil: 'commit' });
  await homeUp(page);
  const after = await settled(page, { quiet, limit: 60000 });
  const seen = await page.evaluate(() => ({
    paints: Object.fromEntries(performance.getEntriesByType('paint').map((entry) => [entry.name, entry.startTime])),
    homeAt: window.__perf.homeAt,
    coverGoneAt: window.__perf.coverGoneAt,
    page: performance.getEntriesByType('navigation')[0]?.transferSize ?? 0,
  }));
  const content = Math.max(seen.homeAt, seen.coverGoneAt);
  const usable = freeFrom(content, after.tasks);
  const sum = (list, field) => list.reduce((total, one) => total + one[field], 0);
  const before = after.resources.filter((one) => one.end <= usable);
  const out = {
    firstPaint: seen.paints['first-paint'] ?? null,
    homeContent: content,
    usable,
    longest: after.longest,
    blocked: after.blocked,
    requestsBefore: before.length + 1,
    sentBefore: sum(before, 'sent') + seen.page,
    sentAll: sum(after.resources, 'sent') + seen.page,
    requestsAll: after.resources.length + 1,
  };
  for (const [kind, pattern] of kinds) {
    out[`${kind}SentBefore`] = sum(before.filter((one) => pattern.test(one.name)), 'sent');
    out[`${kind}SizeBefore`] = sum(before.filter((one) => pattern.test(one.name)), 'size');
    out[`${kind}SentAll`] = sum(after.resources.filter((one) => pattern.test(one.name)), 'sent');
  }
  return out;
}

/** A phone on a decent mobile connection: 9 Mbit/s down, 170 ms there and back (Chrome's own "Fast 4G"). */
const FAST_4G = { offline: false, latency: 170, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (9 * 1024 * 1024) / 8 };

async function startup(throttle, network = null) {
  const cold = [];
  const warm = [];
  let errors = [];
  for (let run = 0; run < RUNS; run++) {
    const tab = await fresh({ throttle, network });
    try {
      // On a slow line something can be on its way for seconds with nothing to show for it yet.
      cold.push(await loadHome(tab.page, network ? 4000 : 1500));
      if (!network) {
        // The browser keeps compiled code only from the second visit, so the one measured is the third.
        await loadHome(tab.page);
        warm.push(await loadHome(tab.page));
      }
    } finally {
      errors = errors.concat(tab.errors());
      await tab.close();
    }
  }
  const out = { cold: summariseAll(cold, 0) };
  if (!network) out.warm = summariseAll(warm, 0);
  if (errors.length) out.errors = [...new Set(errors)].slice(0, 5);
  return out;
}

// ---------------------------------------------------------------- opening a list from home

async function openOnce(page, id, shot) {
  const at = await onHome(page, id);
  const opened = await watched(page, () => page.mouse.click(at.x, at.y), { need: ['form-in'], quiet: 700, limit: 40000 });
  if (opened.missing.length) throw new Error(`the form never arrived (${opened.missing.join(', ')})`);
  if (shot) {
    await mkdir(SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(SHOTS, `${id}.jpg`), type: 'jpeg', quality: 60, scale: 'css' }).catch(() => {});
  }
  // On screen: the form is in and everything it asked to have painted has been.
  const { tasks, resources, missing, quiet, from, ...kept } = opened;
  const shown = Math.max(opened['form-inShown'] ?? 0, opened.painted ?? 0);
  // The first screen: the form is in and nothing it had asked for by then is still to paint.
  const firstScreen = Math.max(opened['form-inShown'] ?? 0, opened.paintedFirst ?? 0);
  return { ...kept, shown, firstScreen, usable: freeFrom(shown, sincePress(opened)), calm: quiet ? 1 : 0 };
}

/** How long a list is looked at before the app is closed, in the restarted open. */
const DWELL_MS = 3000;

async function open(id, throttle, shot) {
  const first = [];
  const again = [];
  const second = [];
  let errors = [];
  for (let run = 0; run < RUNS; run++) {
    const tab = await fresh({ throttle });
    const { page } = tab;
    try {
      // Nothing fetched before: the code, the fonts and the drawing engine all come down the wire.
      await page.goto(`${host.url}/`, { waitUntil: 'commit' });
      await homeUp(page);
      await settled(page, { quiet: 1500, limit: 60000 });
      first.push(await openOnce(page, id, shot && run === 0));
      // Nobody opens a list and leaves the same instant: three seconds of looking at it.
      await page.waitForTimeout(DWELL_MS);
      // The app started again with everything already on the device: the nearest a browser gets to a phone.
      await page.goto(`${host.url}/`, { waitUntil: 'commit' });
      await homeUp(page);
      await settled(page, { quiet: 1500, limit: 60000 });
      again.push(await openOnce(page, id, false));
      // And the same list a second time without leaving the app.
      await watched(page, () => press(page, /^Back to all lists$/), { quiet: 800, limit: 20000 });
      second.push(await openOnce(page, id, false));
    } finally {
      errors = errors.concat(tab.errors());
      await tab.close();
    }
  }
  const out = { first: summariseAll(first, 0), restarted: summariseAll(again, 0), second: summariseAll(second, 0) };
  if (errors.length) out.errors = [...new Set(errors)].slice(0, 5);
  return out;
}

// ---------------------------------------------------------------- scrolling 200 items

async function scroll(formId, throttle) {
  const tab = await fresh({ throttle });
  const { page, cdp } = tab;
  try {
    await page.goto(`${host.url}/dev/${formId}?fixture=long`, { waitUntil: 'commit' });
    const load = await settled(page, { need: formId === 'plain' ? [] : ['form-in'], quiet: 1000, limit: 60000 });
    if (!page.url().includes('/dev/')) throw new Error('the fixture pages are not in this export (build it with EXPO_PUBLIC_PERF_PAGES=1)');
    if (load.missing.length) throw new Error('the form never arrived');
    const out = {
      load: {
        formIn: round(load['form-inShown'], 0),
        shown: round(Math.max(load['form-inShown'] ?? 0, load.painted ?? 0), 0),
        longest: round(load.longest, 0),
        blocked: round(load.blocked, 0),
      },
      nodes: await page.evaluate(() => document.querySelectorAll('*').length),
    };
    const scroller = await page.evaluate(() => window.__perf.scroller());
    if (!scroller) {
      out.scroller = null;
      return out;
    }
    const far = Math.min(scroller.run, 6000);
    const passes = [];
    let moved = 0;
    for (let run = 0; run < RUNS; run++) {
      const from = await page.evaluate(() => window.__perf.scrollAt());
      await page.evaluate(() => window.__perf.framesStart());
      const gesture = { x: scroller.x, y: scroller.y, speed: 2000, gestureSourceType: 'mouse', preventFling: true };
      await cdp.send('Input.synthesizeScrollGesture', { ...gesture, ...(scroller.axis === 'y' ? { yDistance: -far } : { xDistance: -far }) });
      const to = await page.evaluate(() => window.__perf.scrollAt());
      await cdp.send('Input.synthesizeScrollGesture', { ...gesture, ...(scroller.axis === 'y' ? { yDistance: far } : { xDistance: far }) });
      const deltas = await page.evaluate(() => window.__perf.framesStop());
      moved = Math.max(moved, Math.abs(scroller.axis === 'y' ? to.top - from.top : to.left - from.left));
      passes.push(frameStats(deltas));
      await wait(300);
    }
    out.scroller = { axis: scroller.axis, run: Math.round(scroller.run), asked: far, moved: Math.round(moved) };
    out.frames = summariseAll(passes.filter(Boolean), 1);
    out.nodesAfter = await page.evaluate(() => document.querySelectorAll('*').length);
    const errors = tab.errors();
    if (errors.length) out.errors = errors;
    return out;
  } finally {
    await tab.close();
  }
}

// ---------------------------------------------------------------- pressing things on a list

async function onList(page, id) {
  await page.goto(`${host.url}/list/${id}`, { waitUntil: 'commit' });
  const load = await settled(page, { need: ['form-in'], quiet: 1000, limit: 60000 });
  if (load.missing.length) throw new Error('the form never arrived');
  // Nobody presses the instant a list appears: three seconds of looking at it first.
  await page.waitForTimeout(DWELL_MS);
}
const slim = ({ tasks, resources, missing, quiet, from, requests, bytes, bytesJs, bytesFonts, bytesWasm, paints, ...kept }) => kept;

async function act(id, throttle) {
  const list = LISTS[id];
  const runs = { tab: [], tabBack: [], flip: [], flipBack: [], flipAgain: [], pull: [], tick: [] };
  const notes = {};
  let errors = [];
  for (let run = 0; run < RUNS; run++) {
    const tab = await fresh({ throttle });
    const { page } = tab;
    const attempt = async (name, work) => {
      try {
        await work();
      } catch (error) {
        notes[name] = String(error?.message ?? error).split('\n')[0].slice(0, 160);
      }
    };
    try {
      await onList(page, id);
      await attempt('tab', async () => {
        const other = (await find(page, /./, { role: 'tab', nth: 1 })) ?? null;
        if (!other) throw new Error('no tabs');
        runs.tab.push(slim(await watched(page, () => page.mouse.click(other.x, other.y), { quiet: 600, limit: 20000 })));
        const home = await find(page, /./, { role: 'tab', nth: 0 });
        if (home) runs.tabBack.push(slim(await watched(page, () => page.mouse.click(home.x, home.y), { quiet: 600, limit: 20000 })));
      });
      await attempt('flip', async () => {
        const over = async (need) => slim(await watched(page, () => press(page, TURN_OVER), { need, quiet: 700, limit: 20000 }));
        const back = async () => slim(await watched(page, () => press(page, TURN_BACK), { quiet: 700, limit: 20000 }));
        // The back may have been built already, behind the front, while the list was being looked at.
        const built = await page.evaluate(() => performance.getEntriesByName('bl:back-in').length > 0);
        notes.backBuiltAhead = built;
        runs.flip.push(await over(built ? [] : ['back-in']));
        runs.flipBack.push(await back());
        runs.flipAgain.push(await over([]));
      });
      if (list.pull) {
        await attempt('pull', async () => {
          await onList(page, id);
          runs.pull.push(slim(await watched(page, () => press(page, list.pull), { quiet: 700, limit: 20000 })));
        });
      }
      await attempt('tick', async () => {
        await onList(page, id);
        let via = 'front';
        if (!list.tick) {
          // No tick to press on the front without opening something first: use the plain list on the back.
          via = 'back';
          const built = await page.evaluate(() => performance.getEntriesByName('bl:back-in').length > 0);
          await watched(page, () => press(page, TURN_OVER), { need: built ? [] : ['back-in'], quiet: 900, limit: 20000 });
        }
        notes.tickVia = via;
        const need = list.checklist ? ['ticked'] : ['ticked', 'sheet-in'];
        const done = await watched(
          page,
          () => (list.tick ? press(page, list.tick, { role: list.tickRole ?? null }) : press(page, /./, { role: 'checkbox', nth: 0 })),
          { need, quiet: 700, limit: 30000 },
        );
        if (done.missing.length) throw new Error(`pressed, but never saw: ${done.missing.join(', ')}`);
        const kept = slim(done);
        if (!list.checklist) {
          kept.sheetUsable = freeFrom(done['sheet-inShown'], sincePress(done));
          // The host waits 550 ms on purpose (RATE_DELAY_MS) so that the tick can be seen. What is left is the cost.
          kept.sheetCost = kept.sheetUsable - done.ticked - 550;
        }
        runs.tick.push(kept);
      });
    } catch (error) {
      notes.load = String(error?.message ?? error).split('\n')[0].slice(0, 160);
    } finally {
      errors = errors.concat(tab.errors());
      await tab.close();
    }
  }
  const out = {};
  for (const [name, list_] of Object.entries(runs)) if (list_.length) out[name] = summariseAll(list_, 0);
  if (Object.keys(notes).length) out.notes = notes;
  if (errors.length) out.errors = [...new Set(errors)].slice(0, 5);
  return out;
}

// ---------------------------------------------------------------- memory

async function heap() {
  const runs = [];
  for (let run = 0; run < Math.min(RUNS, 3); run++) {
    const tab = await fresh();
    const { page, cdp } = tab;
    try {
      await cdp.send('Performance.enable');
      const read = async () => {
        await cdp.send('HeapProfiler.collectGarbage');
        await wait(300);
        const { metrics } = await cdp.send('Performance.getMetrics');
        const of = (name) => metrics.find((one) => one.name === name)?.value ?? null;
        const engine = await page.evaluate(() => globalThis.CanvasKit?.HEAPU8?.length ?? null);
        return { heapMb: of('JSHeapUsedSize') / 2 ** 20, nodes: of('Nodes'), engineMb: engine === null ? null : engine / 2 ** 20 };
      };
      await page.goto(`${host.url}/`, { waitUntil: 'commit' });
      await homeUp(page);
      await settled(page, { quiet: 1500, limit: 60000 });
      const before = await read();
      let opened = 0;
      for (const id of Object.keys(LISTS)) {
        try {
          const at = await onHome(page, id);
          await watched(page, () => page.mouse.click(at.x, at.y), { need: ['form-in'], quiet: 700, limit: 40000 });
          await watched(page, () => press(page, /^Back to all lists$/), { quiet: 700, limit: 20000 });
          opened++;
        } catch {
          await page.goto(`${host.url}/`, { waitUntil: 'commit' });
          await homeUp(page);
        }
      }
      const after = await read();
      runs.push({ homeHeapMb: before.heapMb, heapMb: after.heapMb, grewMb: after.heapMb - before.heapMb, homeNodes: before.nodes, nodes: after.nodes, engineMb: after.engineMb, opened });
    } finally {
      await tab.close();
    }
  }
  return summariseAll(runs, 1);
}

// ---------------------------------------------------------------- the run

const lists = option('lists') ? option('lists').split(',') : Object.keys(LISTS);
const forms = option('forms') ? option('forms').split(',') : FORMS;
const began = Date.now();
const med = (summary) => summary?.median ?? '-';
try {
  if (ONLY.includes('bundle')) await keep('bundle', ['bundle'], bundle, (got) => `${got.totals.js.files} scripts`);
  await enter();
  if (ONLY.includes('startup')) {
    for (const throttle of THROTTLES) {
      await keep(`startup ${key(throttle)}`, ['startup', key(throttle)], () => startup(throttle), (got) => `home ${med(got.cold.homeContent)} ms cold, ${med(got.warm.homeContent)} ms warm`);
    }
    if (THROTTLES.includes(4)) {
      await keep('startup x4net', ['startup', 'x4net'], () => startup(4, FAST_4G), (got) => `home ${med(got.cold.homeContent)} ms on fast 4G`);
    }
  }
  if (ONLY.includes('open')) {
    for (const id of lists) {
      for (const throttle of THROTTLES) {
        await keep(`open ${id} ${key(throttle)}`, ['open', id, key(throttle)], () => open(id, throttle, throttle === 1), (got) => `first ${med(got.first.shown)} ms, restarted ${med(got.restarted.shown)} ms, second ${med(got.second.shown)} ms`);
      }
    }
  }
  if (ONLY.includes('scroll')) {
    for (const formId of forms) {
      for (const throttle of THROTTLES) {
        await keep(`scroll ${formId} ${key(throttle)}`, ['scroll', formId, key(throttle)], () => scroll(formId, throttle), (got) => (got.frames ? `median ${med(got.frames.median)} ms, 95th ${med(got.frames.p95)}, worst ${med(got.frames.worst)}` : 'nothing to scroll'));
      }
    }
  }
  if (ONLY.includes('act')) {
    for (const id of lists) {
      for (const throttle of THROTTLES) {
        await keep(`act ${id} ${key(throttle)}`, ['act', id, key(throttle)], () => act(id, throttle), (got) => `tab ${med(got.tab?.answered)}, flip ${med(got.flip?.answered)}, sheet after tick ${med(got.tick?.sheetCost)} ${got.notes ? JSON.stringify(got.notes) : ''}`);
      }
    }
  }
  if (ONLY.includes('heap') && THROTTLES.includes(1)) await keep('heap', ['heap'], heap, (got) => `${med(got.heapMb)} MB after every list`);
} finally {
  said(`${Math.round((Date.now() - began) / 60000)} min for ${ONLY.join(', ')} at ${THROTTLES.map(key).join(', ')}`);
  await browser.close().catch(() => {});
  await host.close();
}
said(`written to ${path.relative(process.cwd(), OUT)}`);
