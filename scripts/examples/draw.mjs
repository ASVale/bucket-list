#!/usr/bin/env node
// Draws the pictures that come with the example lists, into assets/examples/.
//   node scripts/examples/draw.mjs            all of them
//   node scripts/examples/draw.mjs tarn dal   only those
//
// They are drawings, made here by scenes.mjs in the hand of hand.mjs. None is a
// photograph, or traced from one, or downloaded, so there is nobody to credit
// and no licence to keep. Needs Chrome, which turns each into a JPEG. Which
// thing on which list has which is in src/data/sample/pictures.ts.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

import { SIDE } from './hand.mjs';
import { scenes } from './scenes.mjs';

const into = fileURLToPath(new URL('../../assets/examples/', import.meta.url));
const asked = process.argv.slice(2);
const unknown = asked.filter((name) => !scenes[name]);
if (unknown.length > 0) throw new Error(`No drawing called ${unknown.join(', ')}. There are: ${Object.keys(scenes).join(', ')}`);

mkdirSync(into, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: SIDE, height: SIDE } });
  for (const name of asked.length > 0 ? asked : Object.keys(scenes)) {
    await page.setContent(`<style>body{margin:0}svg{display:block}</style>${scenes[name]}`);
    const bytes = await page.screenshot({ type: 'jpeg', quality: 80 });
    writeFileSync(`${into}${name}.jpg`, bytes);
    console.log(`${name}.jpg  ${Math.round(bytes.length / 1000)} kB`);
  }
} finally {
  await browser.close();
}
