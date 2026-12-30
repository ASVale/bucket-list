#!/usr/bin/env node
// Where the time goes on one page: a processor profile of an exported build,
// from the page starting to load until it is quiet, added up by function and by
// source file. Use an export made with source maps to get real names:
//
//   npx expo export --platform web --source-maps --output-dir dist/perf/maps   (with EXPO_PUBLIC_PERF_PAGES=1 for /dev pages)
//   node scripts/perf/profile.mjs maps /dev/tape-shelf?fixture=long [--throttle 4] [--press "label pattern"] [--need ticked,sheet-in] [--top 40] [--port 8479]
//
// In Git Bash put MSYS_NO_PATHCONV=1 in front, or the route is rewritten.
// With --press the profile covers the press and what follows instead of the load;
// --need names the marks (src/forms/shared/moments.ts) to wait for after it.
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { IN_PAGE, press, settled, watched } from './lib/page.mjs';
import { serve } from './lib/serve.mjs';

const args = process.argv.slice(2);
const [label, route = '/'] = args.filter((arg, at) => !arg.startsWith('--') && !(args[at - 1] ?? '').startsWith('--'));
const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
if (!label) {
  console.error('usage: node scripts/perf/profile.mjs <label> <route> [--throttle 4] [--press "label pattern"] [--top 40]');
  process.exit(2);
}
const dir = path.resolve('dist', 'perf', label);
const throttle = Number(option('throttle', 1));
const top = Number(option('top', 40));
const host = await serve(dir, Number(option('port', 8479)));
const browser = await chromium.launch({ channel: 'chrome', headless: true });

// Go in as a guest first, as measure.mjs does.
const first = await browser.newContext({ viewport: { width: 393, height: 852 } });
await first.addInitScript(IN_PAGE);
const door = await first.newPage();
await door.goto(`${host.url}/`, { waitUntil: 'networkidle' });
const guest = door.getByText('Have a look round first');
await guest.first().waitFor({ timeout: 30000 });
await guest.first().click();
await door.waitForFunction(() => window.__perf.homeAt !== null, null, { timeout: 30000 });
await door.waitForTimeout(1500);
const storageState = await first.storageState();
await first.close();

const context = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, storageState });
await context.addInitScript(IN_PAGE);
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
if (throttle > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 500 });

const pattern = option('press');
let figures;
if (pattern) {
  await page.goto(host.url + route, { waitUntil: 'commit' });
  await settled(page, { quiet: 1500, limit: 60000 });
  await cdp.send('Profiler.start');
  figures = await watched(page, () => press(page, new RegExp(pattern)), { need: option('need', '').split(',').filter(Boolean), quiet: 1000, limit: 40000 });
} else {
  await cdp.send('Profiler.start');
  await page.goto(host.url + route, { waitUntil: 'commit' });
  figures = await settled(page, { quiet: 1500, limit: 60000 });
}
const { profile } = await cdp.send('Profiler.stop');
await browser.close();
await host.close();

// Self time of every node, from the samples.
const self = new Map();
const deltas = profile.timeDeltas ?? [];
profile.samples.forEach((id, at) => self.set(id, (self.get(id) ?? 0) + (deltas[at] ?? 0) / 1000));

// Source maps, where the export has them: generated line and column → the file it came from.
const maps = new Map();
async function sourceOf(url, line, column) {
  const file = path.join(dir, decodeURIComponent(new URL(url).pathname));
  if (!maps.has(file)) {
    const map = await readFile(`${file}.map`, 'utf8').then(JSON.parse, () => null);
    maps.set(file, map && decode(map));
  }
  const map = maps.get(file);
  if (!map) return null;
  const row = map.lines[line];
  if (!row) return null;
  let found = null;
  for (const segment of row) {
    if (segment[0] > column) break;
    found = segment;
  }
  return found ? map.sources[found[1]] : null;
}
/** Just enough of a source map: for each generated line, [column, source index] in order. */
function decode(map) {
  if (map.sections) {
    // Metro writes one small map for each module, each with the line it starts on.
    const whole = { lines: [], sources: [] };
    for (const { offset, map: part } of map.sections) {
      const one = decode(part);
      const base = whole.sources.length;
      whole.sources.push(...one.sources);
      one.lines.forEach((row, at) => {
        const line = (whole.lines[offset.line + at] ??= []);
        for (const [column, source] of row) line.push([column + (at === 0 ? offset.column : 0), source + base]);
      });
    }
    return whole;
  }
  const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const lines = [];
  let source = 0;
  for (const text of map.mappings.split(';')) {
    const row = [];
    let column = 0;
    for (const part of text.split(',')) {
      if (!part) continue;
      const fields = [];
      let value = 0;
      let shift = 0;
      for (const char of part) {
        const digit = digits.indexOf(char);
        value += (digit & 31) << shift;
        if (digit & 32) shift += 5;
        else {
          fields.push(value & 1 ? -(value >> 1) : value >> 1);
          value = 0;
          shift = 0;
        }
      }
      column += fields[0];
      if (fields.length > 1) {
        source += fields[1];
        row.push([column, source]);
      }
    }
    lines.push(row);
  }
  return { lines, sources: map.sources };
}

const byFunction = new Map();
const byFile = new Map();
let total = 0;
for (const node of profile.nodes) {
  const time = self.get(node.id) ?? 0;
  if (!time) continue;
  const { functionName, url, lineNumber, columnNumber } = node.callFrame;
  if (functionName === '(idle)' || functionName === '(program)') continue;
  total += time;
  let spot = '';
  let where = url ? path.basename(new URL(url).pathname).replace(/-[0-9a-f]{20,}/, '') : '(browser)';
  if (url.startsWith('wasm://') || /wasm/.test(functionName)) where = 'drawing engine (wasm)';
  else if (url.startsWith('http')) {
    const source = await sourceOf(url, lineNumber, columnNumber);
    if (source) where = source.replace(/^.*node_modules[\\/]/, 'node_modules/').replaceAll('\\', '/').replace(/^.*\/bucket-list\//, '');
    // With no map to say, the place in the file itself (column first: the whole file is on a few lines).
    else spot = `:${lineNumber + 1}:${columnNumber + 1}`;
  }
  const name = `${functionName || '(anonymous)'}  ${where}${spot}`;
  byFunction.set(name, (byFunction.get(name) ?? 0) + time);
  const group = where.startsWith('node_modules/') ? where.split('/').slice(0, where.startsWith('node_modules/@') ? 3 : 2).join('/') : where;
  byFile.set(group, (byFile.get(group) ?? 0) + time);
}
const show = (map) => [...map].sort((a, b) => b[1] - a[1]).slice(0, top).map(([name, time]) => `${String(Math.round(time)).padStart(7)} ms  ${name}`).join('\n');
const { tasks, resources, ...kept } = figures;
console.log(`${route} at x${throttle}${pattern ? `, pressing ${pattern}` : ''}: ${Math.round(total)} ms of work`);
console.log(JSON.stringify(Object.fromEntries(Object.entries(kept).map(([name, value]) => [name, typeof value === 'number' ? Math.round(value) : value]))));
console.log(`\nBy file or package:\n${show(byFile)}`);
console.log(`\nBy function:\n${show(byFunction)}`);
