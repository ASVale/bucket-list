/**
 * Makes `../sheet.json`, the printed part of the sheet: the coast, the lines
 * along the water, rivers, marches, and a nest of contours for each park.
 *
 *   node src/forms/contour-map/bake/bake.mjs
 *
 * The coast is Natural Earth 1:10m (public domain) from `world-atlas`, cut to
 * Britain and its neighbours, so that the app ships a few tens of kilobytes and
 * not the world's 3.6 MB. The parks are composed in `terrain.mjs`: hills,
 * ridges and dales make a field of heights, and marching squares draws lines of
 * equal height through it, so rings nest and never cross.
 *
 * One unit is 20 m on the ground. `../project.ts` has the same projection.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { geoAzimuthalEqualArea, geoPath } from 'd3-geo';
import { feature, merge, mesh } from 'topojson-client';

import { MARCHES, PARKS, RIVERS } from './terrain.mjs';

const require = createRequire(import.meta.url);
const UNITS_KM = 50;
const SCALE = 6371.0088 * UNITS_KM;
const LNG0 = -3;
const LAT0 = 55;
const proj = geoAzimuthalEqualArea().rotate([-LNG0, -LAT0]).scale(SCALE).translate([0, 0]).precision(0);
const at = ([lat, lng]) => proj([lng, lat]);
const km = (p) => p.map((v) => v / UNITS_KM);

// ── Drawing helpers ──────────────────────────────────────────────────────────
/** Ramer, Douglas and Peucker. */
function thin(points, tolerance) {
  if (points.length < 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const long = Math.hypot(bx - ax, by - ay);
    let most = tolerance;
    let which = -1;
    for (let i = a + 1; i < b; i++) {
      const [x, y] = points[i];
      const off = long < 1e-9 ? Math.hypot(x - ax, y - ay) : Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / long;
      if (off > most) { most = off; which = i; }
    }
    if (which > 0) { keep[which] = 1; stack.push([a, which], [which, b]); }
  }
  return points.filter((_, i) => keep[i]);
}
/** A closed ring thinned from its two farthest points, so that it has no favourite corner. */
function thinRing(points, tolerance) {
  const ring = points.slice(0, -1);
  let far = 0;
  let most = 0;
  ring.forEach(([x, y], i) => { const d = Math.hypot(x - ring[0][0], y - ring[0][1]); if (d > most) { most = d; far = i; } });
  if (far < 2 || ring.length - far < 2) return ring;
  return [...thin(ring.slice(0, far + 1), tolerance).slice(0, -1), ...thin([...ring.slice(far), ring[0]], tolerance).slice(0, -1)];
}
const area = (ring) => ring.reduce((sum, [x, y], i) => { const [u, v] = ring[(i + 1) % ring.length]; return sum + x * v - u * y; }, 0) / 2;

/** Points as whole numbers, each after the first as a step from the one before. */
function pack(points, [ox, oy] = [0, 0]) {
  let [px, py] = [0, 0];
  const out = [];
  points.forEach(([x, y], i) => {
    const [rx, ry] = [Math.round(x - ox), Math.round(y - oy)];
    if (i && rx === px && ry === py) return;
    out.push(rx - px, ry - py);
    [px, py] = [rx, ry];
  });
  return out.join(' ').replace(/ -/g, '-');
}

// ── Marching squares ─────────────────────────────────────────────────────────
/** Every line of height `level` through a grid, as points in grid steps. */
function contours(grid, w, h, level) {
  const links = new Map();
  const edgeKey = (x, y, side) => (side === 0 ? y * w * 2 + x * 2 : y * w * 2 + x * 2 + 1);
  const where = new Map();
  const cross = (x, y, side) => {
    const key = edgeKey(x, y, side);
    if (!where.has(key)) {
      const a = grid[y * w + x];
      const b = side === 0 ? grid[y * w + x + 1] : grid[(y + 1) * w + x];
      const t = (level - a) / (b - a);
      where.set(key, side === 0 ? [x + t, y] : [x, y + t]);
    }
    return key;
  };
  const join = (a, b) => {
    if (!links.has(a)) links.set(a, []);
    if (!links.has(b)) links.set(b, []);
    links.get(a).push(b);
    links.get(b).push(a);
  };
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const [a, b, c, d] = [grid[y * w + x], grid[y * w + x + 1], grid[(y + 1) * w + x + 1], grid[(y + 1) * w + x]];
    const code = (a >= level ? 8 : 0) | (b >= level ? 4 : 0) | (c >= level ? 2 : 0) | (d >= level ? 1 : 0);
    if (code === 0 || code === 15) continue;
    const T = () => cross(x, y, 0);
    const R = () => cross(x + 1, y, 1);
    const B = () => cross(x, y + 1, 0);
    const L = () => cross(x, y, 1);
    const mid = (a + b + c + d) / 4 >= level;
    if (code === 1 || code === 14) join(L(), B());
    else if (code === 2 || code === 13) join(B(), R());
    else if (code === 3 || code === 12) join(L(), R());
    else if (code === 4 || code === 11) join(T(), R());
    else if (code === 6 || code === 9) join(T(), B());
    else if (code === 7 || code === 8) join(T(), L());
    else if ((code === 5) === mid) { join(T(), L()); join(B(), R()); }
    else { join(T(), R()); join(L(), B()); }
  }
  const rings = [];
  const seen = new Set();
  for (const start of links.keys()) {
    if (seen.has(start)) continue;
    const ring = [];
    let here = start;
    while (here !== undefined && !seen.has(here)) {
      seen.add(here);
      ring.push(where.get(here));
      here = links.get(here).find((next) => !seen.has(next));
    }
    ring.push(ring[0]);
    if (ring.length > 5) rings.push(ring);
  }
  return rings;
}

// ── Ground ───────────────────────────────────────────────────────────────────
const hash = (x, y, seed) => { const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return n - Math.floor(n); };
const ease = (t) => t * t * (3 - 2 * t);
function noise(x, y, seed) {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [ease(x - ix), ease(y - iy)];
  const top = hash(ix, iy, seed) * (1 - fx) + hash(ix + 1, iy, seed) * fx;
  const low = hash(ix, iy + 1, seed) * (1 - fx) + hash(ix + 1, iy + 1, seed) * fx;
  return (top * (1 - fy) + low * fy) * 2 - 1;
}
const rough = (x, y, seed) => noise(x, y, seed) * 0.6 + noise(x * 2.1, y * 2.1, seed + 9) * 0.3 + noise(x * 4.3, y * 4.3, seed + 20) * 0.12;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return ease(t); };

/** How far a point is from a line, and how far along it (as a share of the way to the next point). */
function toLine(line, x, y) {
  let best = { d: Infinity, i: 0, t: 0 };
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = line[i];
    const [bx, by] = line[i + 1];
    const long = (bx - ax) ** 2 + (by - ay) ** 2 || 1e-9;
    const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long));
    const d = Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay));
    if (d < best.d) best = { d, i, t };
  }
  return best;
}
/** How far inside a ring a point is, in km: less than nothing outside. */
function inside(ring, x, y) {
  let within = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) within = !within;
  }
  const { d } = toLine([...ring, ring[0]], x, y);
  return within ? d : -d;
}
/** Round the corners off a ring of a few points. */
function round(ring, times = 3) {
  for (let n = 0; n < times; n++) {
    ring = ring.flatMap(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % ring.length];
      return [[ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]];
    });
  }
  return ring;
}
const curve = (line, times = 3) => {
  for (let n = 0; n < times; n++) {
    line = [line[0], ...line.slice(0, -1).flatMap(([ax, ay], i) => {
      const [bx, by] = line[i + 1];
      return [[ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]];
    }), line.at(-1)];
  }
  return line;
};

/** A river does not run in the curves of a railway: it wanders, more or less, all the way down. */
function wander(line, seed, reach) {
  const out = [];
  const step = reach * 1.1;
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = line[i];
    const [bx, by] = line[i + 1];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  out.push(line.at(-1));
  return out.map(([x, y], i) => {
    const hold = Math.min(1, i / 3, (out.length - 1 - i) / 3);
    return [x + noise(i * 0.62, 3, seed) * reach * hold, y + noise(i * 0.62, 11, seed) * reach * hold];
  });
}

function ground(park, seed) {
  const local = (p) => km(at(p));
  const lines = park.along?.lines.map((line) => curve(line.map(local), 2));
  const edge = park.edge && round(park.edge.map(local), 2);
  const peaks = (park.peaks ?? []).map(([lat, lng, up, r, sharp = 1.6, long = 1, bearing = 0]) => {
    const [x, y] = local([lat, lng]);
    const turn = (bearing * Math.PI) / 180;
    return { x, y, up, r, sharp, long, c: Math.sin(turn), s: -Math.cos(turn) };
  });
  const ridges = (park.ridges ?? []).map(([wide, sharp, ...line]) => ({ wide, sharp, line: line.map(local), ups: line.map((p) => p[2]) }));
  const dales = (park.dales ?? []).map(([wide, deep, ...line]) => ({ wide, deep, line: curve(line.map(local), 2) }));
  /** On the coast a park stops where the land does. */
  const reach = 9;
  const shore = [];
  const spots = [...(edge ?? []), ...(lines ?? []).flat()];
  const near = [Math.min(...spots.map((p) => p[0])) - reach, Math.min(...spots.map((p) => p[1])) - reach, Math.max(...spots.map((p) => p[0])) + reach, Math.max(...spots.map((p) => p[1])) + reach];
  for (const ring of coastKm) for (let i = 0; i < ring.length - 1; i++) {
    const [a, b] = [ring[i], ring[i + 1]];
    // All that could be crossed by a line going right, for telling land from sea.
    if (Math.max(a[1], b[1]) < near[1] || Math.min(a[1], b[1]) > near[3] || Math.max(a[0], b[0]) < near[0]) continue;
    shore.push([a, b, Math.min(a[0], b[0]) < near[2]]);
  }
  const inland = (x, y) => {
    let dry = false;
    let d = Infinity;
    for (const [[ax, ay], [bx, by], close] of shore) {
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) dry = !dry;
      if (!close) continue;
      const t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
      d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)));
    }
    return dry ? d : -d;
  };
  const within = (x, y) => {
    const wobble = rough(x / 4.5, y / 4.5, seed + 50) + rough(x / 1.5, y / 1.5, seed + 71) * 0.3;
    return edge
      ? inside(edge, x, y) + wobble * 0.7
      : park.along.reach * (1 + 0.28 * noise(x / 6, y / 6, seed + 3)) - Math.min(...lines.map((line) => toLine(line, x, y).d)) + (rough(x / 1.6, y / 1.6, seed + 71) + wobble) * 0.6;
  };
  const depth = (x, y) => {
    const deep = within(x, y);
    // A hair inside the coast, so that the two lines can both be seen.
    return park.anywhere || deep < -1 ? deep : Math.min(deep, inland(x, y) - 0.25);
  };
  const bend = park.bend ?? 1;
  const height = (x, y) => {
    const deep = depth(x, y);
    if (deep <= 0) return deep;
    // Hills run into each other softly: the greater of them, eased where they meet.
    let total = 0;
    const p = 5;
    const add = (up) => { total += Math.max(0, up) ** p; };
    // Spurs and gullies: the hills are looked for a little to one side of where they are.
    const bent = [x + rough(x / 3.4, y / 3.4, seed + 31) * 1.25 * bend, y + rough(x / 3.4, y / 3.4, seed + 47) * 1.25 * bend];
    for (const one of peaks) {
      const [dx, dy] = [bent[0] - one.x, bent[1] - one.y];
      const d = Math.hypot((dx * one.c + dy * one.s) / one.long, -dx * one.s + dy * one.c) / one.r;
      add((one.up - park.base) * Math.exp(-((d * 0.86) ** one.sharp)));
    }
    for (const one of ridges) {
      const { d, i, t } = toLine(one.line, bent[0], bent[1]);
      add((one.ups[i] * (1 - t) + one.ups[i + 1] * t - park.base) * Math.exp(-(((d / one.wide) * 0.86) ** one.sharp)));
    }
    let up = total ** (1 / p);
    for (const one of dales) {
      const { d } = toLine(one.line, x, y);
      up *= 1 - one.deep * Math.exp(-((d / one.wide) ** 2));
    }
    up += park.base * 0.55;
    up *= 1 + park.rough * rough(x / 2.6, y / 2.6, seed) * 2.2;
    return Math.max(0.001, up * smooth(0, park.rim, deep) + park.base * 0.45 * smooth(0, park.rim * 0.4, deep));
  };
  const all = [...(edge ?? []), ...(lines ?? []).flat()];
  const pad = (park.along?.reach ?? 0) * 1.5 + 2;
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  return { height, depth, box: [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad] };
}

/** A lake: a middle line, fattest half way (or with a width of its own at each point), its shore a little uneven. */
function lake([wide, ...points], seed) {
  const widths = points.map((p, i) => p[2] ?? (points.length === 2 ? 0.75 : Math.sin((Math.PI * (i + 0.45)) / (points.length - 0.1))));
  const line = [];
  const steps = 8;
  const middle = points.map((p) => km(at(p)));
  for (let i = 0; i < middle.length - 1; i++) for (let n = 0; n < steps; n++) {
    const t = n / steps;
    line.push([middle[i][0] * (1 - t) + middle[i + 1][0] * t, middle[i][1] * (1 - t) + middle[i + 1][1] * t, widths[i] * (1 - t) + widths[i + 1] * t]);
  }
  line.push([...middle.at(-1), widths.at(-1)]);
  const left = [];
  const right = [];
  line.forEach(([x, y, w], i) => {
    const [ax, ay] = line[Math.max(0, i - 1)];
    const [bx, by] = line[Math.min(line.length - 1, i + 1)];
    const long = Math.hypot(bx - ax, by - ay) || 1;
    const [nx, ny] = [-(by - ay) / long, (bx - ax) / long];
    const end = Math.min(1, 0.35 + Math.min(i, line.length - 1 - i) * 0.3);
    const half = (wide / 2) * w * end;
    const [a, b] = [1 + 0.42 * noise(i * 0.7, 1, seed), 1 + 0.42 * noise(i * 0.7, 7, seed)];
    left.push([x + nx * half * a, y + ny * half * a]);
    right.push([x - nx * half * b, y - ny * half * b]);
  });
  return round([...left, ...right.reverse()], 2);
}

const units = (points) => points.map(([x, y]) => [x * UNITS_KM, y * UNITS_KM]);

function nest(name, park, seed) {
  const { height, depth, box: [x0, y0, x1, y1] } = ground(park, seed);
  const span = Math.max(x1 - x0, y1 - y0);
  const step = span / 260;
  const [w, h] = [Math.ceil((x1 - x0) / step) + 1, Math.ceil((y1 - y0) / step) + 1];
  const grid = new Float64Array(w * h);
  const deep = new Float64Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    grid[y * w + x] = height(x0 + x * step, y0 + y * step);
    deep[y * w + x] = depth(x0 + x * step, y0 + y * step);
  }
  const tolerance = Math.max(0.035, span / 1500) * UNITS_KM;
  const draw = (field, level, least) =>
    contours(field, w, h, level)
      .map((ring) => ring.map(([x, y]) => [(x0 + x * step) * UNITS_KM, (y0 + y * step) * UNITS_KM]))
      .filter((ring) => Math.abs(area(ring)) > least * UNITS_KM ** 2)
      .map((ring) => thinRing(ring, tolerance))
      .filter((ring) => ring.length > 3);
  const edge = draw(deep, 0, 3);
  const all = edge.flat();
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const c = [Math.round((Math.min(...xs) + Math.max(...xs)) / 2), Math.round((Math.min(...ys) + Math.max(...ys)) / 2)];
  const least = Math.max(0.06, (span / 260) ** 2 * 6);
  const rings = park.flat
    ? [[1, draw(deep, park.inner, 0.3)], [2, draw(deep, park.inner * 1.75, 0.2)]]
    : park.levels.map((level) => [level, draw(grid, level, least)]);
  const top = (park.peaks ?? [])[0];
  return {
    c,
    size: [Math.round((Math.max(...xs) - Math.min(...xs)) / 2), Math.round((Math.max(...ys) - Math.min(...ys)) / 2)],
    top: top ? at(top).map((v, i) => Math.round(v - c[i])) : [0, 0],
    edge: edge.map((ring) => pack(ring, c)),
    rings: rings.filter(([, of]) => of.length).map(([level, of]) => [level, of.map((ring) => pack(ring, c))]),
    waters: (park.waters ?? []).map((one, i) => pack(thinRing(units([...lake(one, seed + i)]).concat([units(lake(one, seed + i))[0]]), 1.5), c)),
    rivers: (park.rivers ?? []).map((line, i) => pack(thin(curve(units(wander(line.map((p) => km(at(p))), seed + i, 0.6)), 3), 1.5), c)),
  };
}

// ── The coast ────────────────────────────────────────────────────────────────
const world = JSON.parse(readFileSync(require.resolve('world-atlas/countries-10m.json'), 'utf8'));
const NEAR = ['United Kingdom', 'Ireland', 'Isle of Man', 'France', 'Belgium', 'Netherlands', 'Germany', 'Denmark', 'Norway', 'Jersey', 'Guernsey'];
const countries = world.objects.countries.geometries.filter(({ properties }) => NEAR.includes(properties.name));
/** The part of the world on the paper, in units. */
const PAPER = [[-640 * UNITS_KM, -690 * UNITS_KM], [640 * UNITS_KM, 720 * UNITS_KM]];
const cut = geoAzimuthalEqualArea().rotate([-LNG0, -LAT0]).scale(SCALE).translate([0, 0]).precision(0).clipExtent(PAPER);
/** Rings of a shape, cut to the paper. */
function ringsOf(shape) {
  const d = geoPath(cut)(shape) ?? '';
  return d.split('M').filter(Boolean).map((part) => part.replace('Z', '').split('L').map((p) => p.split(',').map(Number))).map((ring) => [...ring, ring[0]]);
}
const land = merge(world, countries);
const uk = countries.filter(({ properties }) => ['United Kingdom', 'Isle of Man'].includes(properties.name));
const isBritish = (ring) => {
  // The Isle of Man, and everything of the United Kingdom that is not on the island of Ireland.
  const [x, y] = ring[0];
  const [lng, lat] = proj.invert([x, y]);
  return !(lng < -5.42 && lat < 55.32 && lat > 51) && !(lng < -8) && lat > 49.8;
};
const british = ringsOf(merge(world, uk)).filter((ring) => Math.abs(area(ring)) > 0.6 * UNITS_KM ** 2 && isBritish(ring));
const others = ringsOf(land).filter((ring) => Math.abs(area(ring)) > 1.2 * UNITS_KM ** 2 && !british.some((one) => Math.hypot(one[0][0] - ring[0][0], one[0][1] - ring[0][1]) < 1 || one.some(([x, y]) => x === ring[0][0] && y === ring[0][1])));
const coastKm = british.map((ring) => ring.map(km));
const irish = mesh(world, world.objects.countries, (a, b) => a !== b && [a, b].every(({ properties }) => ['United Kingdom', 'Ireland'].includes(properties.name)));

/** Lines at set distances from the shore, out to sea. */
function shoreLines(rings, distances) {
  const step = 1.6;
  const [x0, y0] = PAPER[0].map((v) => v / UNITS_KM - 40);
  const [w, h] = [Math.ceil((1280 + 80) / step), Math.ceil((1410 + 80) / step)];
  // Squared distance to the nearest point of a shore, by the two-pass method of Felzenszwalb and Huttenlocher.
  const far = 1e12;
  const from = new Float64Array(w * h).fill(far);
  for (const ring of rings) for (let i = 0; i < ring.length - 1; i++) {
    const [ax, ay] = km(ring[i]);
    const [bx, by] = km(ring[i + 1]);
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / (step * 0.4)) + 1;
    for (let k = 0; k <= n; k++) {
      const [px, py] = [(ax + ((bx - ax) * k) / n - x0) / step, (ay + ((by - ay) * k) / n - y0) / step];
      for (let y = Math.floor(py) - 1; y <= py + 2; y++) for (let x = Math.floor(px) - 1; x <= px + 2; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        from[y * w + x] = Math.min(from[y * w + x], (x - px) ** 2 + (y - py) ** 2);
      }
    }
  }
  const pass = (n, get, set) => {
    const f = Array.from({ length: n }, (_, i) => get(i));
    const v = new Int32Array(n);
    const z = new Float64Array(n + 1);
    let k = 0;
    z[0] = -far; z[1] = far;
    for (let q = 1; q < n; q++) {
      let s;
      do { s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } while (s <= z[k] && k-- > 0);
      k++; v[k] = q; z[k] = s; z[k + 1] = far;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + f[v[k]]); }
  };
  for (let x = 0; x < w; x++) pass(h, (y) => from[y * w + x], (y, d) => { from[y * w + x] = d; });
  for (let y = 0; y < h; y++) pass(w, (x) => from[y * w + x], (x, d) => { from[y * w + x] = d; });
  // Dry land counts as nothing, found by filling along each row.
  const dist = Float64Array.from(from, (d) => Math.sqrt(d) * step);
  const edges = rings.map((ring) => ring.map((p) => km(p)));
  for (let y = 0; y < h; y++) {
    const py = y0 + y * step + 1e-6;
    const hits = [];
    for (const ring of edges) for (let i = 0; i < ring.length - 1; i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[i + 1];
      if (ay > py !== by > py) hits.push(((bx - ax) * (py - ay)) / (by - ay) + ax);
    }
    hits.sort((a, b) => a - b);
    for (let i = 0; i + 1 < hits.length; i += 2) {
      for (let x = Math.max(0, Math.ceil((hits[i] - x0) / step)); x < w && x0 + x * step < hits[i + 1]; x++) dist[y * w + x] = 0;
    }
  }
  return distances.map((d) =>
    contours(dist, w, h, d)
      .map((ring) => ring.map(([x, y]) => [(x0 + x * step) * UNITS_KM, (y0 + y * step) * UNITS_KM]))
      .filter((ring) => ring.length > 14)
      .map((ring) => pack(thinRing(ring, 0.22 * UNITS_KM * (1 + d / 12)))),
  );
}

// ── Inland water beyond the parks ────────────────────────────────────────────
const lakeFile = JSON.parse(readFileSync(new URL('../../../maps/data/waters/lakes.topo.json', import.meta.url), 'utf8'));
const LOCHS = ['Loch Awe', 'Loch Lochy', 'Loch Maree', 'Loch Ness', 'Loch Rannoch', 'Lough Neagh', 'Lower Lough Erne', 'Upper Lough Erne', 'Lough Corrib', 'Lough Mask', 'Lough Derg', 'Lough Ree'];
const slugs = LOCHS.map((name) => name.toLowerCase().replaceAll(' ', '-'));
const lochs = feature(lakeFile, lakeFile.objects.waters).features.filter(({ id }) => slugs.some((slug) => String(id).includes(slug)));

const nests = Object.fromEntries(Object.entries(PARKS).map(([id, park], i) => [id, nest(id, park, i * 13 + 5)]));

/** Hills of no particular place, for whatever else a list has on this sheet. */
function anyHill(seed) {
  const r = (n) => hash(n, seed, 3);
  const turn = r(1) * Math.PI;
  const ring = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2;
    const out = 8 * (0.78 + 0.4 * r(i + 10));
    const [x, y] = [Math.cos(a) * out * 1.2, Math.sin(a) * out * 0.86];
    return [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
  });
  const back = (p) => { const [lng, lat] = proj.invert(p.map((v) => v * UNITS_KM)); return [lat, lng]; };
  const spot = (n, reach) => back([(r(n) - 0.5) * reach, (r(n + 1) - 0.5) * reach]);
  return {
    anywhere: true, base: 60, rim: 3.2, rough: 0.12, levels: [70, 160, 250, 350, 470], edge: ring.map(back),
    peaks: [[...spot(30, 5), 600, 3.4, 1.7], [...spot(40, 9), 430 + 100 * r(5), 2.6, 1.6], [...spot(50, 11), 300 + 120 * r(6), 2.4, 1.8]],
  };
}
const hills = Array.from({ length: 9 }, (_, i) => nest(`any-${i}`, anyHill(i + 1), i * 7 + 90));

const sheet = {
  britain: british.map((ring) => pack(thinRing(ring, 0.18 * UNITS_KM))),
  others: others.map((ring) => pack(thinRing(ring, 0.5 * UNITS_KM))),
  shores: shoreLines([...british, ...others], [2.4, 5.4, 9.2, 14, 20]),
  lochs: lochs.flatMap((one) => ringsOf(one)).map((ring) => pack(thinRing(ring, 6))),
  rivers: Object.values(RIVERS).map(([weight, ...line], i) => [weight, pack(thin(curve(units(wander(line.map((p) => km(at(p))), i * 5, 2.4)), 3), 6))]),
  marches: Object.values(MARCHES).map((line, i) => pack(thin(curve(units(wander(line.map((p) => km(at(p))), i + 60, 2.2)), 1), 8))),
  border: geoPath(cut)(irish).split('M').filter(Boolean).map((part) => pack(thin(part.split('L').map((p) => p.split(',').map(Number)), 20))),
  nests,
  hills,
};
const out = JSON.stringify(sheet);
writeFileSync(new URL('../sheet.json', import.meta.url), out);
console.log(`sheet.json ${(out.length / 1024).toFixed(1)} KB`, Object.fromEntries(Object.entries(sheet).map(([k, v]) => [k, (JSON.stringify(v).length / 1024).toFixed(1)])));
console.log(Object.entries(nests).map(([id, n]) => `${id} ${(JSON.stringify(n).length / 1024).toFixed(1)}KB size ${n.size.map((v) => v / 25)}km rings ${n.rings.map(([l, r]) => `${l}:${r.length}`).join(' ')}`).join('\n'));
