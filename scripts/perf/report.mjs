#!/usr/bin/env node
// Turns results files into tables anyone can read.
//
//   node scripts/perf/report.mjs <results.json>                 one run, as a table
//   node scripts/perf/report.mjs <before.json> <after.json>     before → after, with the factor
//
// Prints Markdown. measure.mjs writes the first kind beside every results file.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mid = (summary) => (summary && typeof summary === 'object' ? summary.median : (summary ?? null));
const ms = (value) => (value === null || value === undefined ? '–' : value >= 10000 ? `${(value / 1000).toFixed(1)} s` : `${Math.round(value)} ms`);
const kb = (value) => (value === null || value === undefined ? '–' : value >= 1024 * 1024 ? `${(value / 1024 / 1024).toFixed(2)} MB` : `${Math.round(value / 1024)} KB`);
const plain = (value) => (value === null || value === undefined ? '–' : String(value));
const row = (cells) => `| ${cells.join(' | ')} |`;
const head = (cells) => `${row(cells)}\n${row(cells.map(() => '---'))}`;

/** One results file as Markdown. */
export function table(results) {
  const out = [];
  const say = (line = '') => out.push(line);
  say(`# Performance: ${results.label}, ${results.date}`);
  say();
  say(`${results.setup?.viewport} at ${results.setup?.pixelRatio}x, median of ${results.setup?.runs} runs. "x4" is with the processor slowed four times (about a mid-range phone), "x1" is this machine as it is.`);
  say(`${results.machine?.cpu}, ${results.machine?.threads} threads, ${results.machine?.memoryGb} GB, Chrome ${results.machine?.chrome ?? '?'}. Export: \`${results.setup?.export}\`.`);
  say();

  if (results.bundle) {
    say('## What the export weighs');
    say();
    say(head(['', 'files', 'on disk', 'sent (gzip)']));
    for (const [kind, total] of Object.entries(results.bundle.totals)) say(row([kind, total.files, kb(total.bytes), kb(total.gzip)]));
    say();
    say(`Loaded by the page itself: ${results.bundle.firstScripts.join(', ')}. Largest scripts: ${results.bundle.largest.slice(0, 6).map((one) => `${one.file} ${kb(one.bytes)}`).join('; ')}.`);
    say();
  }

  if (results.startup) {
    say('## Start-up (straight to the home screen, already let in as a guest)');
    say();
    const columns = [['x4', 'cold'], ['x4', 'warm'], ['x1', 'cold'], ['x1', 'warm'], ['x4net', 'cold']].filter(([speed, cache]) => results.startup[speed]?.[cache]);
    say(head(['measure', ...columns.map(([speed, cache]) => (speed === 'x4net' ? 'x4 on fast 4G, cold' : `${speed} ${cache}`))]));
    const lines = [
      ['first paint (the opening card)', 'firstPaint', ms],
      ['home screen content', 'homeContent', ms],
      ['first moment a tap is answered', 'usable', ms],
      ['longest task while loading', 'longest', ms],
      ['blocked time while loading', 'blocked', ms],
      ['requests before usable', 'requestsBefore', plain],
      ['sent before usable, all', 'sentBefore', kb],
      ['· scripts sent', 'jsSentBefore', kb],
      ['· scripts unpacked', 'jsSizeBefore', kb],
      ['· fonts sent', 'fontsSentBefore', kb],
      ['· engine (wasm) sent', 'wasmSentBefore', kb],
      ['sent by the time it is quiet', 'sentAll', kb],
      ['· fonts by then', 'fontsSentAll', kb],
      ['· engine (wasm) by then', 'wasmSentAll', kb],
    ];
    for (const [name, field, show] of lines) say(row([name, ...columns.map(([speed, cache]) => show(mid(results.startup[speed][cache][field])))]));
    say();
  }

  if (results.open) {
    say('## Opening a list from the home screen');
    say();
    say('"On screen" is the form in and everything it asked to have painted, painted. First: nothing fetched before. Restarted: the app loaded again with everything already in the browser. Second: the same list again without leaving.');
    say();
    say(head(['list', 'x4 first', 'x4 restarted', 'x4 second', 'x4 restarted: can be used', 'x4 tap answered', 'x4 longest task', 'x4 blocked', 'sent for it', 'x1 first', 'x1 restarted', 'x1 second']));
    for (const [id, speeds] of Object.entries(results.open)) {
      const slow = speeds.x4 ?? {};
      const fast = speeds.x1 ?? {};
      say(row([
        id,
        ms(mid(slow.first?.shown)), ms(mid(slow.restarted?.shown)), ms(mid(slow.second?.shown)), ms(mid(slow.restarted?.usable)),
        ms(mid(slow.restarted?.answered)), ms(mid(slow.restarted?.longest)), ms(mid(slow.restarted?.blocked)),
        kb(mid(slow.first?.bytes ?? fast.first?.bytes)),
        ms(mid(fast.first?.shown)), ms(mid(fast.restarted?.shown)), ms(mid(fast.second?.shown)),
      ]));
    }
    say();
  }

  if (results.scroll) {
    say('## Scrolling the 200-item fixture of each form');
    say();
    say('Frame times while the list is scrolled 6,000 points down and back at 2,000 points a second. A steady 60 a second is 16.7 ms a frame.');
    say();
    say(head(['form', 'x4 median', 'x4 95th', 'x4 worst', 'x4 over 16.7', 'x4 over 33', 'x1 median', 'x1 95th', 'x1 worst', 'x1 over 33', 'opens in (x4)', 'longest task opening (x4)', 'elements']));
    for (const [id, speeds] of Object.entries(results.scroll)) {
      const slow = speeds.x4 ?? {};
      const fast = speeds.x1 ?? {};
      const none = (slow.scroller ?? fast.scroller) === null;
      const f = (one, field) => (one.frames ? ms(mid(one.frames[field])) : none ? 'no scroller' : '–');
      const n = (one, field) => (one.frames ? `${plain(mid(one.frames[field]))} of ${plain(mid(one.frames.frames))}` : '–');
      say(row([id, f(slow, 'median'), f(slow, 'p95'), f(slow, 'worst'), n(slow, 'over16'), n(slow, 'over33'), f(fast, 'median'), f(fast, 'p95'), f(fast, 'worst'), n(fast, 'over33'), ms(slow.load?.shown), ms(slow.load?.longest), plain(slow.nodes ?? fast.nodes)]));
    }
    say();
  }

  if (results.act) {
    for (const speed of ['x4', 'x1']) {
      if (!Object.values(results.act).some((speeds) => speeds[speed])) continue;
      say(`## Pressing things on a list (${speed})`);
      say();
      say('"Answered" is the first frame after the press was dealt with (16 means 16 or less). The rating sheet is deliberately held back 550 ms after a tick, and a form\'s own tick animation comes before that.');
      say();
      say(head(['list', 'tab: answered', 'tab: longest task', 'flip: answered', 'flip: back drawn', 'flip: longest task', 'flip again: answered', 'pull out: answered', 'pull out: longest task', 'tick: item changes', 'tick: written down', 'tick: sheet usable', 'sheet, beyond the 550 ms pause', 'tick: longest task', 'ticked on']));
      for (const [id, speeds] of Object.entries(results.act)) {
        const one = speeds[speed];
        if (!one) continue;
        say(row([
          id,
          ms(mid(one.tab?.answered)), ms(mid(one.tab?.longest)),
          ms(mid(one.flip?.answered)), ms(mid(one.flip?.['back-inShown'])), ms(mid(one.flip?.longest)), ms(mid(one.flipAgain?.answered)),
          ms(mid(one.pull?.answered)), ms(mid(one.pull?.longest)),
          ms(mid(one.tick?.answered)), ms(mid(one.tick?.ticked)), ms(mid(one.tick?.sheetUsable)), ms(mid(one.tick?.sheetCost)), ms(mid(one.tick?.longest)),
          one.notes?.tickVia ?? '–',
        ]));
      }
      say();
    }
  }

  if (results.heap) {
    say('## Memory after opening every list once (x1)');
    say();
    say(`JavaScript heap ${plain(mid(results.heap.heapMb))} MB (home screen alone: ${plain(mid(results.heap.homeHeapMb))} MB), ${plain(mid(results.heap.nodes))} elements, drawing engine ${plain(mid(results.heap.engineMb))} MB, ${plain(mid(results.heap.opened))} lists opened.`);
    say();
  }

  if (results.failures?.length) {
    say('## Could not be measured');
    say();
    for (const one of results.failures) say(`- ${one.where}: ${one.message}`);
    say();
  }
  const notes = Object.entries(results.act ?? {}).flatMap(([id, speeds]) => Object.entries(speeds).flatMap(([speed, one]) => Object.entries(one.notes ?? {}).filter(([name]) => name !== 'tickVia').map(([name, note]) => `- ${id} ${speed} ${name}: ${note}`)));
  if (notes.length) {
    say('## Notes from pressing things');
    say();
    out.push(...notes);
    say();
  }
  const errors = [];
  for (const [part, things] of Object.entries({ open: results.open ?? {}, scroll: results.scroll ?? {}, act: results.act ?? {} })) {
    for (const [id, speeds] of Object.entries(things)) for (const [speed, one] of Object.entries(speeds)) for (const error of one.errors ?? []) errors.push(`- ${part} ${id} ${speed}: ${error}`);
  }
  if (errors.length) {
    say('## Errors the pages reported');
    say();
    out.push(...[...new Set(errors)].slice(0, 60));
    say();
  }
  return `${out.join('\n')}\n`;
}

/** Every figure worth comparing, as [name, value, how to show it, whether smaller is better]. */
function figures(results) {
  const found = [];
  const add = (name, value, show = ms) => found.push([name, mid(value), show]);
  for (const [kind, total] of Object.entries(results.bundle?.totals ?? {})) add(`export: ${kind}, sent (gzip)`, total.gzip, kb);
  for (const [speed, caches] of Object.entries(results.startup ?? {})) {
    for (const [cache, one] of Object.entries(caches)) {
      if (cache === 'errors') continue;
      const where = `start-up ${speed === 'x4net' ? 'x4 on fast 4G' : speed} ${cache}`;
      add(`${where}: home screen content`, one.homeContent);
      add(`${where}: first moment a tap is answered`, one.usable);
      add(`${where}: longest task`, one.longest);
      add(`${where}: blocked time`, one.blocked);
      if (cache === 'cold') {
        add(`${where}: sent before usable`, one.sentBefore, kb);
        add(`${where}: scripts unpacked before usable`, one.jsSizeBefore, kb);
        add(`${where}: sent by the time it is quiet`, one.sentAll, kb);
      }
    }
  }
  for (const [id, speeds] of Object.entries(results.open ?? {})) {
    for (const [speed, one] of Object.entries(speeds)) {
      for (const when of ['first', 'restarted', 'second']) {
        add(`open ${id} ${speed} ${when}: on screen`, one[when]?.shown);
        add(`open ${id} ${speed} ${when}: can be used`, one[when]?.usable);
        add(`open ${id} ${speed} ${when}: longest task`, one[when]?.longest);
        add(`open ${id} ${speed} ${when}: blocked time`, one[when]?.blocked);
      }
      add(`open ${id} ${speed} first: sent for it`, one.first?.bytes, kb);
    }
  }
  for (const [id, speeds] of Object.entries(results.scroll ?? {})) {
    for (const [speed, one] of Object.entries(speeds)) {
      if (!one.frames) continue;
      add(`scroll ${id} ${speed}: median frame`, one.frames.median);
      add(`scroll ${id} ${speed}: 95th percentile frame`, one.frames.p95);
      add(`scroll ${id} ${speed}: worst frame`, one.frames.worst);
      add(`scroll ${id} ${speed}: frames over 33 ms`, one.frames.over33, plain);
      add(`scroll ${id} ${speed}: 200 items open in`, one.load?.shown);
      add(`scroll ${id} ${speed}: longest task opening 200 items`, one.load?.longest);
    }
  }
  for (const [id, speeds] of Object.entries(results.act ?? {})) {
    for (const [speed, one] of Object.entries(speeds)) {
      add(`tab ${id} ${speed}: answered`, one.tab?.answered);
      add(`tab ${id} ${speed}: longest task`, one.tab?.longest);
      add(`flip ${id} ${speed}: answered`, one.flip?.answered);
      add(`flip ${id} ${speed}: back drawn`, one.flip?.['back-inShown']);
      add(`flip ${id} ${speed}: longest task`, one.flip?.longest);
      add(`pull out ${id} ${speed}: answered`, one.pull?.answered);
      add(`pull out ${id} ${speed}: longest task`, one.pull?.longest);
      add(`tick ${id} ${speed}: item changes`, one.tick?.answered);
      add(`tick ${id} ${speed}: sheet usable`, one.tick?.sheetUsable);
      add(`tick ${id} ${speed}: sheet, beyond the 550 ms pause`, one.tick?.sheetCost);
      add(`tick ${id} ${speed}: longest task`, one.tick?.longest);
    }
  }
  if (results.heap) add('heap after opening every list (MB)', results.heap.heapMb, plain);
  return found.filter(([, value]) => value !== null && value !== undefined);
}

/** How many times smaller the second figure is. Under 1 means it got worse. */
export const factor = (before, after) => {
  if (before === null || after === null || before === undefined || after === undefined) return '–';
  if (before === after) return '1×';
  if (after === 0) return before === 0 ? '1×' : 'to nothing';
  const by = before / after;
  return `${by >= 10 ? Math.round(by) : by.toFixed(by >= 2 ? 1 : 2)}×`;
};

/** Before → after for every figure both files have. `only` keeps the names that match. */
export function compare(before, after, only = null) {
  const was = new Map(figures(before).map(([name, value, show]) => [name, { value, show }]));
  const lines = [head(['measure', before.label, after.label, 'factor'])];
  for (const [name, value, show] of figures(after)) {
    const old = was.get(name);
    if (!old || (only && !only.test(name))) continue;
    lines.push(row([name, show(old.value), show(value), factor(old.value, value)]));
  }
  return `${lines.join('\n')}\n`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
  const only = process.argv.includes('--only') ? new RegExp(process.argv[process.argv.indexOf('--only') + 1]) : null;
  if (files.length === 0) {
    console.error('usage: node scripts/perf/report.mjs <results.json> [<after.json>] [--only <pattern>]');
    process.exit(2);
  }
  const read = async (file) => JSON.parse(await readFile(file, 'utf8'));
  if (files.length === 1) process.stdout.write(table(await read(files[0])));
  else process.stdout.write(compare(await read(files[0]), await read(files[1]), only));
}
