#!/usr/bin/env node
// Do two builds look the same? Opens each list in both, at three pixels to a
// point (so a screenshot is the screen at 300%), waits for the artwork, and
// counts the pixels that differ by more than 5 in 255. The pictures are saved
// in dist/perf/shots/ to look at: <list>-<label>.png, and <list>-diff.png with
// what differs in red.
//
//   node scripts/perf/look.mjs <label A> <label B> [--lists gifts,tv] [--port 8494] [--scrolled]
//
// --scrolled also compares each list a screen further down. Anything that moves
// by itself (a flame, a tape turning) differs from one moment to the next in
// the same build: compare a build with itself to see how much.
import { Buffer } from 'node:buffer';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { chromium } from 'playwright-core';

import { LISTS } from './lib/lists.mjs';
import { IN_PAGE, find, settled, watched } from './lib/page.mjs';
import { serve } from './lib/serve.mjs';

const args = process.argv.slice(2);
const option = (name, otherwise) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : otherwise);
const labels = args.filter((arg, at) => !arg.startsWith('--') && !['--lists', '--port'].includes(args[at - 1]));
if (labels.length !== 2) {
  console.error('usage: node scripts/perf/look.mjs <label A> <label B> [--lists gifts,tv] [--scrolled]');
  process.exit(2);
}
const lists = option('lists', Object.keys(LISTS).join(',')).split(',');
const port = Number(option('port', 8494));
const shots = path.resolve('dist', 'perf', 'shots');
await mkdir(shots, { recursive: true });
const hosts = await Promise.all(labels.map((label, at) => serve(path.resolve('dist', 'perf', label), port + at)));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The list open and painted, in a page of its own. */
async function opened(host, id) {
  const context = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await context.addInitScript(IN_PAGE);
  const page = await context.newPage();
  await page.goto(`${host.url}/`, { waitUntil: 'networkidle' });
  await page.getByText('Have a look round first').first().click();
  await page.waitForFunction(() => window.__perf.homeAt !== null && window.__perf.coverGoneAt !== null, null, { timeout: 90000 });
  await settled(page, { quiet: 1200, limit: 60000 });
  const pattern = new RegExp(`^${escape(LISTS[id].title)}, `);
  await page.evaluate(([source]) => {
    [...document.querySelectorAll('[role="button"]')].find((el) => new RegExp(source).test(el.getAttribute('aria-label') ?? ''))?.scrollIntoView({ block: 'center' });
  }, [pattern.source]);
  await page.waitForTimeout(400);
  const at = await find(page, pattern, { role: 'button' });
  if (!at) throw new Error(`"${LISTS[id].title}" is not on the home screen`);
  await watched(page, () => page.mouse.click(at.x, at.y), { need: ['form-in'], quiet: 2500, limit: 90000 });
  await page.waitForTimeout(1500);
  return { context, page };
}

/** How many pixels of two screenshots differ, where, and a picture of it. */
async function differ(page, a, b) {
  return page.evaluate(async ([one, two]) => {
    const pixels = async (base64) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const pen = canvas.getContext('2d');
      pen.drawImage(bitmap, 0, 0);
      return pen.getImageData(0, 0, bitmap.width, bitmap.height);
    };
    const [left, right] = [await pixels(one), await pixels(two)];
    const { width, height } = left;
    const out = new ImageData(width, height);
    let count = 0;
    let most = 0;
    const box = [width, height, 0, 0];
    for (let i = 0; i < left.data.length; i += 4) {
      const far = Math.max(Math.abs(left.data[i] - right.data[i]), Math.abs(left.data[i + 1] - right.data[i + 1]), Math.abs(left.data[i + 2] - right.data[i + 2]));
      most = Math.max(most, far);
      const grey = (left.data[i] + left.data[i + 1] + left.data[i + 2]) / 3;
      out.data.set(far > 5 ? [255, 0, 0, 255] : [grey, grey, grey, 255], i);
      if (far <= 5) continue;
      count += 1;
      const [x, y] = [(i / 4) % width, Math.floor(i / 4 / width)];
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
    }
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext('2d').putImageData(out, 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { count, most, share: count / (width * height), box: count ? box : null, picture: btoa(text) };
  }, [a.toString('base64'), b.toString('base64')]);
}

let differing = 0;
for (const id of lists) {
  try {
    const [first, second] = await Promise.all(hosts.map((host) => opened(host, id)));
    const views = [['', async () => {}]];
    if (args.includes('--scrolled')) views.push(['-scrolled', async (page) => { await page.mouse.move(196, 500); await page.mouse.wheel(0, 700); await page.waitForTimeout(2500); }]);
    for (const [name, move] of views) {
      await Promise.all([move(first.page), move(second.page)]);
      const [a, b] = await Promise.all([first.page.screenshot(), second.page.screenshot()]);
      await writeFile(path.join(shots, `${id}${name}-${labels[0]}.png`), a);
      await writeFile(path.join(shots, `${id}${name}-${labels[1]}.png`), b);
      const told = await differ(first.page, a, b);
      await writeFile(path.join(shots, `${id}${name}-diff.png`), Buffer.from(told.picture, 'base64'));
      if (told.count) differing += 1;
      console.log(`${(id + name).padEnd(22)} ${told.count === 0 ? 'the same' : `${told.count} pixels differ (${(told.share * 100).toFixed(3)}%), by up to ${told.most} in 255, inside ${told.box.join(',')}`}`);
    }
    await first.context.close();
    await second.context.close();
  } catch (error) {
    console.log(`${id.padEnd(22)} ${String(error?.message ?? error).split('\n')[0]}`);
  }
}
await browser.close();
await Promise.all(hosts.map((host) => host.close()));
console.log(differing ? `\n${differing} views differ: look at dist/perf/shots/*-diff.png` : '\nevery view is the same');
