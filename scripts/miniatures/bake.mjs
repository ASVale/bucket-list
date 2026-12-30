#!/usr/bin/env node
// Makes src/ui/launcher/art/shapes.ts: the few real shapes the small objects on
// the home screen are drawn from, cut down to what shows at that size.
//   node scripts/miniatures/bake.mjs
//  - countries: Natural Earth 1:110m by way of world-atlas (public domain)
//  - Britain and one park's contours: src/forms/contour-map/sheet.json (OS OpenData, OGL)
//  - fell ridges: src/data/terrain/lakes (OS Terrain 50, OGL)
// and src/ui/launcher/art/basins.ts, the seas about Europe:
//  - src/maps/data/waters (Natural Earth, public domain)
import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';

const read = (path) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'));

/** Douglas and Peucker's: drops points nobody would miss. */
function thin(points, by) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points[points.length - 1]];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let [far, at] = [0, 0];
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const off = length ? Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / length : Math.hypot(x - a[0], y - a[1]);
    if (off > far) [far, at] = [off, i];
  }
  return far <= by ? [a, b] : [...thin(points.slice(0, at + 1), by).slice(0, -1), ...thin(points.slice(at), by)];
}
const area = (ring) => Math.abs(ring.reduce((sum, [x, y], i) => { const [u, v] = ring[(i + 1) % ring.length]; return sum + x * v - u * y; }, 0)) / 2;
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
/** Whole numbers, each point a step from the last: "M12 40l3-2 4 1z". */
function pathOf(points, closed = true) {
  const round = points.map(([x, y]) => [Math.round(x), Math.round(y)]).filter((p, i, all) => i === 0 || !same(p, all[i - 1]));
  if (closed && round.length > 1 && same(round[0], round.at(-1))) round.pop();
  if (round.length < (closed ? 3 : 2)) return '';
  let d = `M${round[0][0]} ${round[0][1]}l`;
  for (let i = 1; i < round.length; i++) {
    const [dx, dy] = [round[i][0] - round[i - 1][0], round[i][1] - round[i - 1][1]];
    d += `${i > 1 && dx >= 0 ? ' ' : ''}${dx}${dy >= 0 ? ' ' : ''}${dy}`;
  }
  return d + (closed ? 'z' : '');
}

// --- The world: plate carrée, north to 84 and south to 57, two units to a degree of longitude.
const X = (lng) => (lng + 180) * 2;
const Y = (lat) => (84 - lat) * 2.36;
const topology = read('node_modules/world-atlas/countries-110m.json');
const { scale, translate } = topology.transform;
// Thinned border by border, so that neighbours still meet.
topology.arcs = topology.arcs.map((arc) => {
  let [x, y] = [0, 0];
  const line = arc.map(([dx, dy]) => [(x += dx) * scale[0] + translate[0], (y += dy) * scale[1] + translate[1]]);
  const looped = same(line[0], line.at(-1));
  const half = line.length >> 1;
  return looped ? [...thin(line.slice(0, half + 1), 0.55).slice(0, -1), ...thin(line.slice(half), 0.55)] : thin(line, 0.55);
});
delete topology.transform;
const codes = Object.fromEntries([...readFileSync(new URL('../../src/maps/data/isoNumeric.ts', import.meta.url), 'utf8').matchAll(/\b([A-Z]{2}): '(\d{3})'/g)].map(([, two, n]) => [n, two]));
/** A coast that crosses the date line carries on past 180, rather than back across the whole map. */
function onward(ring) {
  let turn = 0;
  return ring.map(([lng, lat], i) => {
    if (i > 0 && Math.abs(lng - ring[i - 1][0]) > 180) turn += lng < ring[i - 1][0] ? 360 : -360;
    return [lng + turn, lat];
  });
}
const countries = {};
let others = '';
for (const one of feature(topology, topology.objects.countries).features) {
  const polygons = one.geometry.type === 'Polygon' ? [one.geometry.coordinates] : one.geometry.coordinates;
  const rings = polygons.map(([outer]) => onward(outer).map(([lng, lat]) => [X(lng), Y(lat)])).filter((ring) => ring.some(([, y]) => y < 330)).sort((a, b) => area(b) - area(a));
  const d = rings.filter((ring, i) => i === 0 || area(ring) > 14).map((ring) => pathOf(ring)).join('');
  if (!d) continue;
  const code = codes[String(one.id).padStart(3, '0')];
  if (code) countries[code] = d;
  else others += d;
}

// --- Britain and Ireland, 100 units of the sheet to one here.
const steps = (packed) => {
  const n = packed.match(/-?\d+/g).map(Number);
  let [x, y] = [0, 0];
  const out = [];
  for (let i = 0; i + 1 < n.length; i += 2) out.push([(x += n[i]), (y += n[i + 1])]);
  return out;
};
const sheet = read('src/forms/contour-map/sheet.json');
const coast = (lines, least) => lines.map((line) => steps(line).map(([x, y]) => [x / 40, y / 40])).filter((ring) => area(ring) > least)
  .map((ring) => { const half = ring.length >> 1; return pathOf([...thin(ring.slice(0, half + 1), 2.4).slice(0, -1), ...thin(ring.slice(half), 2.4)]); }).join('');
const nest = sheet.nests['lake-district'];
const contours = nest.rings.filter((_, i) => i % 2 === 0).map(([, lines]) =>
  lines.map((line) => steps(line).map(([x, y]) => [x / 10, y / 10])).filter((ring) => area(ring) > 60)
    .map((ring) => { const half = ring.length >> 1; return pathOf([...thin(ring.slice(0, half + 1), 1.1).slice(0, -1), ...thin(ring.slice(half), 1.1)]); }).join(''));

// --- The fells about Scafell Pike, five ridges from the farthest to the nearest.
const view = read('src/data/terrain/lakes/north.json');
const all = Uint8Array.from(atob(view.ridges), (c) => c.charCodeAt(0));
const [from, to] = [92, 292];
const LAYERS = [[14, 19], [12, 13], [10, 11], [8, 9], [5, 7]];
const ridges = LAYERS.map(([near, far]) => {
  const line = [];
  for (let c = from; c <= to; c++) {
    let top = 0;
    for (let b = near; b <= far; b++) top = Math.max(top, all[b * view.columns + c]);
    line.push([(c - from) * 3.6, top]);
  }
  return thin(line, 1.6).map(([x, h]) => [Math.round(x), Math.round(h * 4)]);
});
const tops = {};
for (const [id, [band, column, metres]] of Object.entries(view.fells)) {
  const layer = LAYERS.findIndex(([near, far]) => band >= near && band <= far);
  if (layer >= 0 && column > from + 4 && column < to - 4) tops[id] = [layer, Math.round((column - from) * 3.6), metres];
}
// Only tops that stand up from their layer: the rest are lost behind it.
for (const [id, [layer, x, metres]] of Object.entries(tops)) {
  const line = ridges[layer];
  const i = Math.max(1, line.findIndex(([px]) => px >= x));
  const [a, b] = [line[i - 1], line[i]];
  const here = a[1] + ((b[1] - a[1]) * (x - a[0])) / Math.max(1, b[0] - a[0]);
  if (Math.abs(here - metres) > 45) delete tops[id];
}

const out = `// Made by scripts/miniatures/bake.mjs: do not edit by hand.
// Countries: Natural Earth (public domain). Britain, contours and ridges:
// contains OS data (c) Crown copyright and database right 2026, Open Government Licence.

/** Every listed country with a shape, by its two letters, on a map ${720} by 333. */
export const WORLD = { width: 720, height: 333 } as const;
export const COUNTRIES: Readonly<Record<string, string>> = ${JSON.stringify(countries)};
/** Land that is nobody's on the list. */
export const OTHER_LAND = ${JSON.stringify(others)};
export const worldSpot = (lat: number, lng: number) => ({ x: (lng + 180) * 2, y: (84 - lat) * 2.36 });

/** Great Britain, and Ireland and the rest: 1 is 800 m on the ground, from 55° N, 3° W. */
export const BRITAIN = ${JSON.stringify(coast(sheet.britain, 40))};
export const NEIGHBOURS = ${JSON.stringify(coast(sheet.others, 200))};

/** The Lake District's contours, lowest first, about their middle: about 250 by 290. */
export const CONTOURS: readonly string[] = ${JSON.stringify(contours)};

/** Ridges from the farthest to the nearest: 0 to 720 across, and metres up. */
export const RIDGES: readonly (readonly (readonly [x: number, metres: number])[])[] = ${JSON.stringify(ridges)};
/** Tops that stand out on them: which ridge, how far across, and metres. */
export const TOPS: Readonly<Record<string, readonly [ridge: number, x: number, metres: number]>> = ${JSON.stringify(tops)};
`;
writeFileSync(new URL('../../src/ui/launcher/art/shapes.ts', import.meta.url), out);

// --- The seas from the Faroes to the Levant, Mercator, six units to a degree of longitude.
const [WEST, NORTH, SIX] = [-20, 62, 6];
const merc = (lat) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;
const spot = ([lng, lat]) => [(lng - WEST) * SIX, (merc(NORTH) - merc(Math.max(-60, Math.min(80, lat)))) * SIX];
const SHEET = [390, 290];
/** What of a ring lies on the sheet, with a margin that is never seen. */
function clip(ring) {
  let out = ring;
  for (const [axis, edge, sign] of [[0, -20, 1], [0, SHEET[0] + 20, -1], [1, -20, 1], [1, SHEET[1] + 20, -1]]) {
    const inside = (p) => (p[axis] - edge) * sign >= 0;
    const from = out;
    out = [];
    from.forEach((b, i) => {
      const a = from[(i + from.length - 1) % from.length];
      if (inside(a) !== inside(b)) {
        const t = (edge - a[axis]) / (b[axis] - a[axis]);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
      if (inside(b)) out.push(b);
    });
  }
  return out;
}
const seas = read('src/maps/data/waters/seas.topo.json');
seas.arcs = seas.arcs.map((arc) => {
  let [x, y] = [0, 0];
  const line = arc.map(([dx, dy]) => [(x += dx) * seas.transform.scale[0] + seas.transform.translate[0], (y += dy) * seas.transform.scale[1] + seas.transform.translate[1]]);
  const half = line.length >> 1;
  return same(line[0], line.at(-1)) ? [...thin(line.slice(0, half + 1), 0.09).slice(0, -1), ...thin(line.slice(half), 0.09)] : thin(line, 0.09);
});
delete seas.transform;
const waters = read('src/maps/data/waters/waters.json');
const kinds = Object.fromEntries(waters.map(([id, , kind]) => [id, kind]));
// Only those that reach the sheet: an ocean that crosses the date line would be drawn right across it.
const near = new Set(waters.filter(([, , , , [west, south, east, north]]) => west < east && west < 45 && east > WEST && south < 62 && north > 29).map(([id]) => id));
const basins = [];
for (const one of feature(seas, seas.objects.waters).features.filter(({ id }) => near.has(id))) {
  const polygons = one.geometry.type === 'Polygon' ? [one.geometry.coordinates] : one.geometry.coordinates;
  const d = polygons.flatMap((rings) => rings.map((ring) => clip(ring.map(spot))).filter((ring, i) => ring.length > 2 && area(ring) > (i ? 9 : 12)))
    .map((ring) => pathOf(ring)).join('');
  if (d) basins.push([one.id, kinds[one.id] === 'ocean' ? 0 : kinds[one.id] === 'sea' ? 1 : 2, d]);
}
writeFileSync(new URL('../../src/ui/launcher/art/basins.ts', import.meta.url), `// Made by scripts/miniatures/bake.mjs: do not edit by hand.
// Natural Earth (public domain).

/** The seas from the Faroes to the Levant: which, how deep it is cut (0 to 2), and its shape. */
export const BASINS: readonly (readonly [id: string, step: 0 | 1 | 2, d: string])[] = ${JSON.stringify(basins)};
export const BASIN_SHEET = { width: ${SHEET[0]}, height: ${SHEET[1]} } as const;
const mercator = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;
/** Where a place is on that sheet; it may well be off it. */
export const basinSpot = (lat: number, lng: number) => ({ x: (lng + ${-WEST}) * ${SIX}, y: (${merc(NORTH).toFixed(4)} - mercator(lat)) * ${SIX} });
`);
const size = (v) => JSON.stringify(v).length;
console.log({ total: out.length, countries: size(countries), contours: size(contours), ridges: size(ridges), tops: Object.keys(tops).join(' '), n: Object.keys(countries).length });
