#!/usr/bin/env node
// Makes src/ui/calendar/art/outlines.ts: every country's shape in a box of 100
// by 100, for the scratch map cards on the calendar, and a few contours for its
// walking maps.
//   node scripts/calendar/bake.mjs
//  - countries: Natural Earth 1:50m by way of world-atlas (public domain)
//  - contours: already cut down by scripts/miniatures/bake.mjs (OS OpenData, OGL)
import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';

const text = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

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
const boxOf = (points) => [0, 1].flatMap((k) => { const all = points.map((p) => p[k]); return [Math.min(...all), Math.max(...all)]; });
function onward(ring) {
  let turn = 0;
  return ring.map(([lng, lat], i) => {
    if (i > 0 && Math.abs(lng - ring[i - 1][0]) > 180) turn += lng < ring[i - 1][0] ? 360 : -360;
    return [lng + turn, lat];
  });
}
function pathOf(ring) {
  const half = ring.length >> 1;
  const points = [...thin(ring.slice(0, half + 1), 0.7).slice(0, -1), ...thin(ring.slice(half), 0.7)].map((p) => p.map(Math.round));
  const kept = points.filter((p, i) => { const q = points[(i + points.length - 1) % points.length]; return p[0] !== q[0] || p[1] !== q[1]; });
  if (kept.length < 3) return '';
  return kept.map(([x, y], i) => (i === 0 ? `M${x} ${y}l` : `${i > 1 && x >= kept[i - 1][0] ? ' ' : ''}${x - kept[i - 1][0]}${y >= kept[i - 1][1] ? ' ' : ''}${y - kept[i - 1][1]}`)).join('') + 'z';
}

const topology = JSON.parse(text('node_modules/world-atlas/countries-50m.json'));
const codes = Object.fromEntries([...text('src/maps/data/isoNumeric.ts').matchAll(/\b([A-Z]{2}): '(\d{3})'/g)].map(([, two, n]) => [n, two]));
const outlines = {};
for (const one of feature(topology, topology.objects.countries).features) {
  const code = codes[String(one.id).padStart(3, '0')];
  if (!code || outlines[code]) continue;
  const rings = (one.geometry.type === 'Polygon' ? [one.geometry.coordinates] : one.geometry.coordinates).map(([outer]) => onward(outer));
  // As wide as it is on the ground, near enough, at its own latitude.
  rings.sort((a, b) => area(b) - area(a));
  const [, , south, north] = boxOf(rings[0]);
  const squash = Math.cos(((south + north) / 2) * (Math.PI / 180));
  const flat = rings.map((ring) => ring.map(([lng, lat]) => [lng * squash, -lat]));
  // The mainland, and whatever lies off it: not the far islands, which would make a dot of the rest.
  const [x0, x1, y0, y1] = boxOf(flat[0]);
  const reach = Math.max(x1 - x0, y1 - y0) * 0.3;
  const near = flat.filter((ring, i) => { const [a, b, c, d] = boxOf(ring); return i === 0 || (area(ring) > area(flat[0]) * 0.004 && a > x0 - reach && b < x1 + reach && c > y0 - reach && d < y1 + reach); });
  const [left, right, top, bottom] = boxOf(near.flat());
  const k = 96 / Math.max(right - left, bottom - top);
  const [dx, dy] = [(100 - (right - left) * k) / 2, (100 - (bottom - top) * k) / 2];
  const d = near.map((ring) => pathOf(ring.map(([x, y]) => [(x - left) * k + dx, (y - top) * k + dy]))).join('');
  if (d) outlines[code] = d;
}
const contours = JSON.parse(text('src/ui/launcher/art/shapes.ts').match(/CONTOURS: readonly string\[\] = (\[.*?\]);/)[1]).slice(0, 6);

writeFileSync(new URL('../../src/ui/calendar/art/outlines.ts', import.meta.url), `// Made by scripts/calendar/bake.mjs: do not edit by hand.
// Countries: Natural Earth (public domain). Contours: contains OS data (c) Crown
// copyright and database right 2026, Open Government Licence.

/** Every country with a shape, by its two letters, in a box of 100 by 100. */
export const OUTLINES: Readonly<Record<string, string>> = ${JSON.stringify(outlines)};
/** The Lake District's lowest contours about their middle: about 250 by 290. */
export const CONTOURS: readonly string[] = ${JSON.stringify(contours)};
`);
console.log({ countries: Object.keys(outlines).length, bytes: JSON.stringify(outlines).length });
