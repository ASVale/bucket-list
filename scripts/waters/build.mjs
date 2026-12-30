/**
 * Builds the world's waters from Natural Earth (public domain) into
 * src/maps/data/waters. See README.md.
 *
 *   node scripts/waters/build.mjs            build and write
 *   node scripts/waters/build.mjs --check    build and check, write nothing
 *   node scripts/waters/build.mjs --show     also print every water
 *   node scripts/waters/build.mjs --fresh    download the source files again
 */
import { Buffer } from 'node:buffer';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { geoContains } from 'd3-geo';
import topojson from 'topojson-client';

import { CHOSEN, KIND_FIXES, KINDS, LAKE_MIN_KM2, LAKE_NAMES_KEPT, LAKE_PARTS, LAKE_TITLES, LAKES_LEFT_OUT, NO_AREA, SEA_LEFT_OUT, SEA_TITLES } from './pick.mjs';
import { areaKm2, boundsOf, labelPoint, pack, polygonsOf, sourceArea, wind } from './shapes.mjs';

const VERSION = 'v5.1.2';
const SOURCE = `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/${VERSION}/geojson/`;
const FILES = {
  seas: ['ne_10m_geography_marine_polys.geojson', 1692635],
  lakes: ['ne_10m_lakes.geojson', 5043554],
  europe: ['ne_10m_lakes_europe.geojson', 1008063],
};

const here = dirname(fileURLToPath(import.meta.url));
const cache = join(here, '.cache');
const out = join(here, '../../src/maps/data/waters');
const idsFile = join(here, 'water-ids.json');
const flag = (name) => process.argv.includes(name);

const problems = [];
const problem = (text) => problems.push(text);

async function read([file, bytes]) {
  const path = join(cache, file);
  if (flag('--fresh') || !existsSync(path)) {
    const reply = await fetch(SOURCE + file);
    if (!reply.ok) throw new Error(`${file}: ${reply.status}`);
    mkdirSync(cache, { recursive: true });
    writeFileSync(path, Buffer.from(await reply.arrayBuffer()));
  }
  const data = readFileSync(path);
  if (data.length !== bytes) throw new Error(`${file} is ${data.length} bytes, not the ${bytes} this was made from`);
  return JSON.parse(data).features;
}

const [seaRows, lakeRows, europeRows] = [await read(FILES.seas), await read(FILES.lakes), await read(FILES.europe)];

const shapeOf = (rows) => wind(rows.flatMap((row) => polygonsOf(row.geometry)));
const make = (title, rows, kind) => {
  const polygons = shapeOf(rows);
  return { key: String(rows[0].properties.ne_id), title, kind: KIND_FIXES[title] ?? kind, polygons, area: sourceArea(polygons) };
};
const kindOf = (row) => KINDS[row.properties.featurecla] ?? problem(`${row.properties.name}: no kind for ${row.properties.featurecla}`);

// ---- Seas ----
const seasByName = Object.groupBy(seaRows.filter((row) => row.properties.name), (row) => row.properties.name);
for (const name of [...Object.keys(SEA_LEFT_OUT), ...Object.keys(SEA_TITLES)]) {
  if (!seasByName[name]) problem(`pick.mjs names a sea that is not there: ${name}`);
}
const seas = Object.entries(seasByName)
  .filter(([name]) => !SEA_LEFT_OUT[name])
  .map(([name, rows]) => make(SEA_TITLES[name] ?? rows[0].properties.name_en, rows, kindOf(rows[0])));

// ---- Lakes ----
const lakeById = new Map(lakeRows.map((row) => [row.properties.ne_id, row]));
const taken = new Set();
const lakes = [];
for (const [ids, title] of CHOSEN.world) {
  const rows = [ids].flat().map((id) => lakeById.get(id) ?? problem(`no lake ${id} (${title})`)).filter(Boolean);
  if (!rows.length) continue;
  rows.forEach((row) => taken.add(row));
  lakes.push(make(title, rows, kindOf(rows[0])));
}
for (const [name, title] of CHOSEN.europe) {
  const rows = europeRows.filter((row) => row.properties.name === name);
  if (rows.length !== 1) problem(`${rows.length} lakes called ${name} in the Europe file`);
  else lakes.push(make(title, rows, kindOf(rows[0])));
}
const plain = /^(Lake|Lesser|Great) |Lake$/;
for (const row of lakeRows) {
  const { name, featurecla } = row.properties;
  if (!name || taken.has(row) || featurecla === 'Reservoir' || LAKES_LEFT_OUT.includes(name) || LAKE_PARTS[name]) continue;
  const parts = lakeRows.filter((other) => LAKE_PARTS[other.properties.name] === name);
  if (sourceArea(shapeOf([row])) < LAKE_MIN_KM2) continue;
  if (!LAKE_TITLES[name] && !LAKE_NAMES_KEPT.includes(name) && !plain.test(name)) problem(`${name} needs an English title`);
  lakes.push(make(LAKE_TITLES[name] ?? name, [row, ...parts], kindOf(row)));
}
for (const name of [...Object.keys(LAKE_TITLES), ...LAKES_LEFT_OUT, ...Object.keys(LAKE_PARTS)]) {
  if (!lakeRows.some((row) => row.properties.name === name)) problem(`pick.mjs names a lake that is not there: ${name}`);
}

// ---- Ids: given once, for ever ----
const ids = existsSync(idsFile) ? JSON.parse(readFileSync(idsFile, 'utf8')) : {};
const slug = (title) =>
  title.replace(/ı/g, 'i').replace(/ø/gi, 'o').normalize('NFD').replace(/[\u0300-\u036f'’‘]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const waters = [...seas, ...lakes];
const used = new Set(Object.values(ids));
for (const water of waters) {
  if (!ids[water.key]) {
    const id = slug(water.title);
    if (used.has(id)) problem(`two waters want the id ${id}`);
    ids[water.key] = id;
    used.add(id);
  }
  water.id = ids[water.key];
}
for (const [key, id] of Object.entries(ids)) if (!waters.some((water) => water.key === key)) console.log(`note: ${id} (${key}) is no longer in the data`);

// ---- Shapes ----
const packed = {
  // 1/50,000 of the way round the world is 800 m; 1/500,000 is 80 m, for lochs a kilometre wide.
  seas: pack(seas.map((w) => ({ id: w.id, polygons: w.polygons, tolKm: Math.min(7, Math.max(1, Math.sqrt(w.area) * 0.018)), minPartKm2: Math.min(150, w.area / 50), minHoleKm2: Math.min(4000, w.area / 15) })), 50000),
  lakes: pack(lakes.map((w) => ({ id: w.id, polygons: w.polygons, tolKm: Math.max(0.09, Math.sqrt(w.area) * 0.028), minPartKm2: w.area / 100, minHoleKm2: Math.max(3, w.area / 40) })), 500000),
};
const index = [];
for (const [file, { topology, islands, finer }] of Object.entries(packed)) {
  console.log(`${file}: ${topology.arcs.length} lines, ${topology.arcs.reduce((n, arc) => n + arc.length, 0)} points, ${finer} thinned less`);
  for (const feature of topojson.feature(topology, topology.objects.waters).features) {
    const water = waters.find((w) => w.id === feature.id);
    const label = labelPoint(feature, islands.get(water.id));
    const digits = water.area > 50000 ? 2 : 4;
    const point = label?.map((v) => Number(v.toFixed(digits)));
    if (!point || !geoContains(feature, point)) problem(`${water.title}: the label is not in the water`);
    const drawn = areaKm2(feature);
    if (Math.abs(drawn / water.area - 1) > 0.12) console.log(`note: ${water.title} is drawn at ${Math.round(drawn)} km², from ${Math.round(water.area)}`);
    // Two figures: these are the areas of generalised shapes, not surveys.
    const area = NO_AREA.includes(water.title) ? null : Number(water.area.toPrecision(2));
    index.push([water.id, water.title, water.kind, point, boundsOf(feature).map((v) => Number(v.toFixed(3))), area]);
  }
}
const titles = index.map(([, title]) => title);
titles.filter((title, i) => titles.indexOf(title) !== i).forEach((title) => problem(`two waters are called ${title}`));
for (const title of [...NO_AREA, ...Object.keys(KIND_FIXES)]) if (!titles.includes(title)) problem(`pick.mjs names a water that is not there: ${title}`);

const ORDER = ['ocean', 'sea', 'gulf-or-bay', 'strait', 'sound-or-fjord', 'lagoon', 'reef', 'lake', 'reservoir'];
index.sort((a, b) => ORDER.indexOf(a[2]) - ORDER.indexOf(b[2]) || a[1].localeCompare(b[1], 'en'));
console.log(index.length, 'waters:', ORDER.map((kind) => `${kind} ${index.filter((w) => w[2] === kind).length}`).join(', '));
if (flag('--show')) for (const row of index) console.log(row.join(' | '));

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
const written = {
  'waters.json': `[\n${index.map((row) => JSON.stringify(row)).join(',\n')}\n]\n`,
  'seas.topo.json': `${JSON.stringify(packed.seas.topology)}\n`,
  'lakes.topo.json': `${JSON.stringify(packed.lakes.topology)}\n`,
};
for (const [file, text] of Object.entries(written)) {
  console.log(file, Buffer.byteLength(text), 'bytes');
  if (!flag('--check')) writeFileSync(join(out, file), text);
}
if (!flag('--check')) {
  const sorted = Object.fromEntries(Object.entries(ids).sort((a, b) => a[1].localeCompare(b[1], 'en')));
  writeFileSync(idsFile, `${JSON.stringify(sorted, null, 1)}\n`);
}
