/**
 * Bakes the shapes of the Lake District fells from OS Terrain 50 into
 * src/data/terrain/lakes. No packages beyond the app's own. See README.md.
 *
 *   node scripts/terrain/build.mjs [--zip file] [--out folder]
 */
import { Buffer } from 'node:buffer';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { strFromU8, unzipSync } from 'fflate';

import { toGrid } from './osgb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../..');
const option = (name, otherwise) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? otherwise : path.resolve(process.argv[at + 1]);
};
const ZIP = option('zip', path.join(HERE, '.cache/terr50_gagg_gb.zip'));
const OUT = option('out', path.join(ROOT, 'src/data/terrain/lakes'));

const CELL = 50;
const COLUMN = 100;
const BAND = 1500;
const STEP = 4;
const MARGIN = 3000;
const SNAP = 300;
const SAMPLES = 65; // odd, so the middle one is the summit
const WIDTH = 2500;
const DEPTH = 1200;
/** Which way is right, and which way is away, for someone looking each way. [east, north] */
const VIEWS = {
  north: { right: [1, 0], away: [0, 1] },
  east: { right: [0, -1], away: [1, 0] },
  south: { right: [-1, 0], away: [0, -1] },
  west: { right: [0, 1], away: [-1, 0] },
};
const SQUARES = { nx: [200000, 500000], ny: [300000, 500000], sc: [200000, 400000], sd: [300000, 400000] };

const list = JSON.parse(readFileSync(path.join(ROOT, 'src/data/community/wainwrights.json'), 'utf8'));
const fells = list.items.map((item) => ({ ...item, at: toGrid(item.lat, item.lng) }));

const snapTo = (value, round) => round(value / COLUMN) * COLUMN;
const E0 = snapTo(Math.min(...fells.map((f) => f.at.e)) - MARGIN, Math.floor);
const E1 = snapTo(Math.max(...fells.map((f) => f.at.e)) + MARGIN, Math.ceil);
const N0 = snapTo(Math.min(...fells.map((f) => f.at.n)) - MARGIN, Math.floor);
const N1 = snapTo(Math.max(...fells.map((f) => f.at.n)) + MARGIN, Math.ceil);
const across = (E1 - E0) / CELL;
const up = (N1 - N0) / CELL;
/** Row 0 is the southernmost. Sea, and anything with no tile, stays at 0. */
const grid = new Float32Array(across * up);

const height = (e, n) => {
  const x = Math.floor((e - E0) / CELL);
  const y = Math.floor((n - N0) / CELL);
  return x < 0 || y < 0 || x >= across || y >= up ? 0 : grid[y * across + x];
};

/** The south-west corner of a tile zip inside the download, if the box needs it. */
function wanted(name) {
  const match = /(?:^|\/)(nx|ny|sc|sd)(\d)(\d)[^/]*\.zip$/i.exec(name);
  if (!match) return false;
  const [east, north] = SQUARES[match[1].toLowerCase()];
  const e = east + match[2] * 10000;
  const n = north + match[3] * 10000;
  return e < E1 && e + 10000 > E0 && n < N1 && n + 10000 > N0;
}

function readTile(text) {
  const words = text.trim().split(/\s+/);
  const head = {};
  let at = 0;
  while (/^[a-z_]+$/i.test(words[at])) {
    head[words[at].toLowerCase()] = Number(words[at + 1]);
    at += 2;
  }
  const { ncols, nrows, xllcorner, yllcorner, cellsize } = head;
  if (cellsize !== CELL || words.length - at !== ncols * nrows) throw new Error('not the grid expected');
  for (let row = 0; row < nrows; row += 1) {
    for (let col = 0; col < ncols; col += 1, at += 1) {
      const x = (xllcorner + col * CELL - E0) / CELL;
      const y = (yllcorner + (nrows - 1 - row) * CELL - N0) / CELL;
      if (x >= 0 && y >= 0 && x < across && y < up) grid[y * across + x] = Math.max(0, Number(words[at]));
    }
  }
}

const archive = readFileSync(ZIP);
const tiles = unzipSync(archive, { filter: (file) => wanted(file.name) });
if (!Object.keys(tiles).length) throw new Error('no tiles for the Lake District in that zip');
const versions = new Set();
for (const [name, bytes] of Object.entries(tiles)) {
  versions.add(/(\d{8})\.zip$/.exec(name)?.[1] ?? 'no date');
  const inside = unzipSync(bytes, { filter: (file) => /\.asc$/i.test(file.name) });
  for (const asc of Object.values(inside)) readTile(strFromU8(asc));
}

/**
 * Five fells whose Wikidata point is on the wrong ground, placed by hand on
 * the cell of this height map that is their summit: [easting, northing]. Each
 * was found near the grid reference in the table on Wikipedia's "List of
 * Wainwrights" (read 30 December 2026). See README.md.
 */
const PLACED = {
  'selside-pike': [349025, 511175], // point 420 m off, on lower ground
  'lingmoor-fell': [330275, 504575], // 350 m off
  'grange-fell': [326475, 516275], // 1 km off: Brund Fell is the summit
  'stone-arthur': [334775, 509275], // the search climbed the ridge towards Great Rigg
  'high-hartsop-dodd': [339325, 510725], // and here towards Little Hart Crag
};

/** Highest local top within reach of the listed point that is not nearer to another fell. */
function summit({ id, at, title }) {
  if (PLACED[id]) {
    const [e, n] = PLACED[id];
    return { e, n, z: height(e, n) };
  }
  const near = (e, n, reach) => Math.hypot(e - at.e, n - at.n) <= reach;
  const own = (e, n) => fells.every((other) => Math.hypot(e - at.e, n - at.n) <= Math.hypot(e - other.at.e, n - other.at.n));
  const best = (reach, test) => {
    let found;
    for (let y = Math.floor((at.n - reach - N0) / CELL); y <= (at.n + reach - N0) / CELL; y += 1) {
      for (let x = Math.floor((at.e - reach - E0) / CELL); x <= (at.e + reach - E0) / CELL; x += 1) {
        const e = E0 + (x + 0.5) * CELL;
        const n = N0 + (y + 0.5) * CELL;
        const z = height(e, n);
        if (near(e, n, reach) && test(e, n, z) && (!found || z > found.z)) found = { e, n, z };
      }
    }
    return found;
  };
  const isTop = (e, n, z) =>
    own(e, n) && [-CELL, 0, CELL].every((de) => [-CELL, 0, CELL].every((dn) => z >= height(e + de, n + dn)));
  const top = best(SNAP, isTop);
  if (top) return top;
  const close = best(100, () => true);
  console.log(`no top within ${SNAP} m: ${title}, took the highest ground within 100 m`);
  return close;
}

for (const fell of fells) fell.top = summit(fell);

const byte = (metres) => Math.min(255, Math.round(metres / STEP));
const base64 = (bytes) => Buffer.from(bytes).toString('base64');

mkdirSync(path.join(OUT, '__tests__'), { recursive: true });
const sizes = [];
const write = (name, data) => {
  const text = `${JSON.stringify(data)}\n`;
  writeFileSync(path.join(OUT, name), text);
  sizes.push(`${name} ${text.length} bytes`);
};

for (const [direction, { right, away }] of Object.entries(VIEWS)) {
  const along = ([re, rn], e, n) => e * re + n * rn;
  const corners = [[E0, N0], [E1, N0], [E0, N1], [E1, N1]];
  const left = Math.min(...corners.map(([e, n]) => along(right, e, n)));
  const front = Math.min(...corners.map(([e, n]) => along(away, e, n)));
  const columns = (Math.max(...corners.map(([e, n]) => along(right, e, n))) - left) / COLUMN;
  const bands = Math.ceil((Math.max(...corners.map(([e, n]) => along(away, e, n))) - front) / BAND);
  const column = (e, n) => Math.floor((along(right, e, n) - left) / COLUMN);
  const band = (e, n) => Math.floor((along(away, e, n) - front) / BAND);

  const ridges = new Uint8Array(columns * bands);
  for (let y = 0; y < up; y += 1) {
    for (let x = 0; x < across; x += 1) {
      const e = E0 + (x + 0.5) * CELL;
      const n = N0 + (y + 0.5) * CELL;
      const i = band(e, n) * columns + column(e, n);
      ridges[i] = Math.max(ridges[i], byte(grid[y * across + x]));
    }
  }
  const places = Object.fromEntries(
    fells.map(({ id, top }) => [id, [band(top.e, top.n), column(top.e, top.n), Math.round(top.z)]]),
  );
  write(`${direction}.json`, { direction, columns, bands, ridges: base64(ridges), fells: places });

  const outlines = new Uint8Array(fells.length * SAMPLES);
  fells.forEach(({ top }, f) => {
    for (let i = 0; i < SAMPLES; i += 1) {
      const side = ((i - (SAMPLES - 1) / 2) * WIDTH) / SAMPLES;
      let highest = 0;
      for (let deep = -DEPTH; deep <= DEPTH; deep += CELL) {
        highest = Math.max(highest, height(top.e + right[0] * side + away[0] * deep, top.n + right[1] * side + away[1] * deep));
      }
      outlines[f * SAMPLES + i] = byte(highest);
    }
  });
  write(`${direction}-outlines.json`, { ids: fells.map((f) => f.id), heights: base64(outlines) });
}

const loader = readFileSync(path.join(HERE, 'loader.txt'), 'utf8');
writeFileSync(
  path.join(OUT, 'index.ts'),
  loader.replace('__CONSTANTS__', [
    `export const HEIGHT_STEP_M = ${STEP};`,
    `export const COLUMN_M = ${COLUMN};`,
    `export const BAND_M = ${BAND};`,
    `export const OUTLINE_SAMPLES = ${SAMPLES};`,
    `export const OUTLINE_WIDTH_M = ${WIDTH};`,
  ].join('\n')),
);
copyFileSync(path.join(HERE, 'lakes.test.txt'), path.join(OUT, '__tests__/lakes.test.ts'));

console.log(`box E ${E0}-${E1}, N ${N0}-${N1}; ${Object.keys(tiles).length} tiles, dated ${[...versions].join(', ')}`);
console.log(sizes.join('\n'));
console.log('snapped height against Wikidata, more than 15 m apart or missing there:');
for (const { title, facts, top, at } of fells) {
  const listed = facts?.heightM;
  if (listed === undefined || Math.abs(top.z - listed) > 15) {
    console.log(`  ${title}: here ${Math.round(top.z)}, Wikidata ${listed ?? 'none'}, point moved ${Math.round(Math.hypot(top.e - at.e, top.n - at.n))} m`);
  }
}
const licences = unzipSync(archive, { filter: (file) => /licen[cs]e|copyright|readme/i.test(file.name) });
for (const [name, bytes] of Object.entries(licences)) {
  console.log(`--- ${name}`);
  if (!/\.(pdf|zip)$/i.test(name)) console.log(strFromU8(bytes));
}
