/** Geometry for build.mjs: cleaning, joining, thinning and packing shapes as TopoJSON. */
import { geoArea, geoBounds, geoContains } from 'd3-geo';

const RAD = Math.PI / 180;
export const EARTH_KM = 6371.0088;

export const polygonsOf = (geometry) => (geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates);
export const areaKm2 = (geometry) => geoArea(geometry) * EARTH_KM ** 2;
/** Of polygons as they are in the source, whose long edges follow the lines of latitude. */
export const sourceArea = (polygons) =>
  polygons.reduce((sum, rings) => sum + areaKm2({ type: 'Polygon', coordinates: rings.map((ring) => { const r = densify(ring, 1); return [...r, r[0]]; }) }), 0);

/** West, south, east, north; west is the greater when it crosses the antimeridian. (`geoBounds` goes wrong on shapes wider than half the world.) */
export function boundsOf(feature) {
  const lats = [];
  const spans = [];
  for (const ring of polygonsOf(feature.geometry).flat()) ring.forEach(([lng, lat], i) => {
    lats.push(lat);
    if (!i) return;
    const from = ring[i - 1][0];
    const step = ((lng - from + 540) % 360) - 180;
    spans.push([step < 0 ? lng : from, Math.abs(step)]);
  });
  const south = geoContains(feature, [0, -90]) ? -90 : Math.min(...lats);
  const north = geoContains(feature, [0, 90]) ? 90 : Math.max(...lats);
  // The box is everything but the widest stretch of longitude no edge covers.
  spans.sort((a, b) => a[0] - b[0]);
  let reach = spans[0][0];
  let gap = [0, -180, 180];
  for (const [start, width] of [...spans, [spans[0][0] + 360, 0]]) {
    if (start - reach > gap[0]) gap = [start - reach, start, reach];
    reach = Math.max(reach, start + width);
  }
  if (gap[0] < 0.01) return [-180, south, 180, north];
  const wrap = (lng) => (lng > 180 ? lng - 360 : lng);
  return [wrap(gap[1]), south, wrap(gap[2]), north];
}

const flatArea = (ring) => {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) sum += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return sum / 2;
};

/** Polygons wound as d3-geo wants: outer rings clockwise as seen on a map, holes the other way. */
export const wind = (polygons) =>
  polygons.map((rings) => rings.map((ring, i) => (flatArea(ring) < 0 === (i === 0) ? ring : [...ring].reverse())));

/** Points added along long edges, so that both sides of a border agree on it and curves stay curves. */
function densify(ring, step) {
  const out = [];
  for (let i = 0; i < ring.length - 1; i++) {
    const [a, b] = [ring[i], ring[i + 1]];
    const n = Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / step);
    out.push(a);
    // Counted from the same end whichever way the edge runs, for identical rounding.
    const flip = a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
    const [p, q] = flip ? [b, a] : [a, b];
    for (let k = 1; k < n; k++) {
      const t = (flip ? n - k : k) / n;
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out; // open: the first point is not repeated
}

/**
 * Shapes in, TopoJSON out. `features` are { id, polygons, tolKm, minPartKm2, minHoleKm2 },
 * with polygons already wound. The grid has `grid` steps round the world.
 */
export function pack(features, grid) {
  const unit = 360 / grid;
  const poleY = grid / 2;
  const canon = ([lng, lat]) => {
    const y = Math.round((lat + 90) / unit);
    // The two edges of the map are one line, and each pole is one point.
    return y <= 0 || y >= poleY ? [0, Math.min(Math.max(y, 0), poleY)] : [((Math.round((lng + 180) / unit) % grid) + grid) % grid, y];
  };
  const wrap = (dx) => (dx > grid / 2 ? dx - grid : dx < -grid / 2 ? dx + grid : dx);
  const key = ([x, y]) => x * (poleY + 1) + y;
  const toDeg = ([x, y]) => [x * unit - 180, y * unit - 90];
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const tidy = (ring) => {
    const out = ring.filter((p, i) => !same(p, ring[(i + 1) % ring.length]));
    return out.length >= 3 ? out : null;
  };

  let shapes = features.map((f) => ({
    ...f,
    rings: f.polygons.flat().map((ring) => tidy(densify(ring, 2).map(canon))).filter(Boolean),
  }));

  // A corner of one shape on the edge of its neighbour is put into that edge too.
  const cell = Math.ceil(0.25 / unit);
  const cells = new Map();
  for (const s of shapes) for (const ring of s.rings) for (const p of ring) {
    const c = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`;
    if (!cells.has(c)) cells.set(c, new Map());
    cells.get(c).set(key(p), p);
  }
  const across = Math.ceil(grid / cell);
  const insertInto = (ring) => {
    const out = [];
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      out.push(a);
      const dx = wrap(b[0] - a[0]);
      const dy = b[1] - a[1];
      const len2 = dx * dx + dy * dy;
      if (len2 < 9) return;
      const found = [];
      for (let cx = Math.floor((a[0] + Math.min(dx, 0) - 1) / cell); cx <= Math.floor((a[0] + Math.max(dx, 0) + 1) / cell); cx++) {
        for (let cy = Math.floor((a[1] + Math.min(dy, 0) - 1) / cell); cy <= Math.floor((a[1] + Math.max(dy, 0) + 1) / cell); cy++) {
          for (const p of cells.get(`${((cx % across) + across) % across},${cy}`)?.values() ?? []) {
            const px = wrap(p[0] - a[0]);
            const py = p[1] - a[1];
            const t = (px * dx + py * dy) / len2;
            if (t > 0 && t < 1 && !same(p, a) && !same(p, b) && Math.abs(px * dy - py * dx) / Math.sqrt(len2) <= 1) found.push([t, p]);
          }
        }
      }
      found.sort((m, n) => m[0] - n[0]).forEach(([, p]) => out.push(p));
    });
    return out;
  };
  shapes = shapes.map((s) => ({ ...s, rings: s.rings.map((r) => tidy(insertInto(r))).filter(Boolean) }));

  // Pieces of one shape that touch (along the antimeridian, at a pole, or
  // because it came in parts) are joined: an edge walked both ways goes.
  shapes = shapes.map((s) => {
    const edges = new Map();
    let joined = false;
    for (const ring of s.rings) ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length];
      if (same(a, b)) return;
      const back = `${key(b)}>${key(a)}`;
      if (edges.get(back)?.length) { edges.get(back).pop(); joined = true; return; }
      const on = `${key(a)}>${key(b)}`;
      edges.set(on, [...(edges.get(on) ?? []), [a, b]]);
    });
    if (!joined) return s;
    const next = new Map();
    for (const [a, b] of [...edges.values()].flat()) next.set(key(a), [...(next.get(key(a)) ?? []), b]);
    const rings = [];
    for (const [start, outs] of next) while (outs.length) {
      const ring = [];
      const at = new Map();
      let p = toPoint(start);
      // Closing a loop as soon as a point repeats keeps every ring simple.
      for (;;) {
        const k = key(p);
        if (at.has(k)) {
          const loop = ring.splice(at.get(k));
          loop.forEach((q) => at.delete(key(q)));
          if (loop.length >= 3) rings.push(loop);
          if (!ring.length && !next.get(k)?.length) break;
        }
        at.set(k, ring.length);
        ring.push(p);
        const to = next.get(k)?.pop();
        if (!to) {
          if (ring.length > 1) throw new Error(`${s.id}: a ring does not close`);
          break;
        }
        p = to;
      }
    }
    return { ...s, rings };
  });
  function toPoint(k) { return [Math.floor(k / (poleY + 1)), k % (poleY + 1)]; }

  const ringArea = (ring) => geoArea({ type: 'Polygon', coordinates: [[...ring, ring[0]].map(toDeg)] });

  // Outer rings hold less than half the globe to their right; holes, more.
  shapes = shapes.map((s) => {
    const measured = s.rings.map((ring) => ({ ring, area: ringArea(ring) }));
    const outers = measured.filter((r) => r.area <= 2 * Math.PI).sort((a, b) => b.area - a.area);
    const km2 = (steradians) => steradians * EARTH_KM ** 2;
    const kept = outers.filter((r, i) => i === 0 || km2(r.area) >= s.minPartKm2);
    const islands = [];
    const holes = [];
    for (const h of measured) if (h.area > 2 * Math.PI) {
      if (km2(4 * Math.PI - h.area) >= s.minHoleKm2) holes.push(h); else islands.push(h.ring);
    }
    const polygons = kept.map((r) => [r.ring]);
    for (const { ring } of holes) {
      const home = polygons.findLast((_, i) =>
        ring.some((p) => geoContains({ type: 'Polygon', coordinates: [[...kept[i].ring, kept[i].ring[0]].map(toDeg)] }, toDeg(p))));
      if (home) home.push(ring);
    }
    return { ...s, polygons, islands: islands.map((r) => r.map(toDeg)) };
  });

  // Cut every ring where the company it keeps changes, so a shared border is one arc.
  const neighbours = new Map();
  const nodes = new Set();
  const allRings = shapes.flatMap((s) => s.polygons.flat());
  for (const ring of allRings) ring.forEach((p, i) => {
    const pair = [key(ring[(i + ring.length - 1) % ring.length]), key(ring[(i + 1) % ring.length])].sort((a, b) => a - b).join();
    const k = key(p);
    if (!neighbours.has(k)) neighbours.set(k, pair);
    else if (neighbours.get(k) !== pair) nodes.add(k);
  });
  const arcs = [];
  const known = new Map();
  const arcFor = (points, tol) => {
    const forward = points.map(key).join();
    const backward = [...points].reverse().map(key).join();
    let index = known.get(forward);
    if (index === undefined && known.has(backward)) index = ~known.get(backward);
    if (index === undefined) {
      index = arcs.push({ points, tol }) - 1;
      known.set(forward, index);
    }
    const arc = arcs[index < 0 ? ~index : index];
    arc.tol = Math.min(arc.tol, tol);
    return index;
  };
  const cut = (ring, tol) => {
    let from = ring.findIndex((p) => nodes.has(key(p)));
    if (from < 0) from = ring.reduce((best, p, i) => (key(p) < key(ring[best]) ? i : best), 0);
    const turned = [...ring.slice(from), ...ring.slice(0, from), ring[from]];
    const out = [];
    let start = 0;
    for (let i = 1; i < turned.length; i++) if (i === turned.length - 1 || nodes.has(key(turned[i]))) {
      out.push(arcFor(turned.slice(start, i + 1), tol));
      start = i;
    }
    return out;
  };
  const geometries = shapes.map((s) => ({ id: s.id, polygons: s.polygons.map((rings) => rings.map((ring) => cut(ring, s.tolKm))) }));

  // Thin every arc; go finer wherever a ring crossed itself or changed size.
  const thinned = arcs.map((arc) => thin(arc.points, arc.tol, toDeg));
  const ringOf = (indices) => indices.flatMap((i) => {
    const points = i < 0 ? [...thinned[~i]].reverse() : thinned[i];
    return points.slice(0, -1);
  });
  const original = (indices) => indices.flatMap((i) => (i < 0 ? [...arcs[~i].points].reverse() : arcs[i].points).slice(0, -1));
  const rings = geometries.flatMap((g) => g.polygons.flat()).map((indices) => ({ indices, area: ringArea(original(indices)) }));
  const small = (a) => Math.min(a, 4 * Math.PI - a);
  let finer = 0;
  for (let round = 0; round < 12; round++) {
    const redo = new Set();
    for (const { indices, area } of rings) {
      const ring = ringOf(indices);
      if (ring.length < 3 || Math.abs(small(ringArea(ring)) / small(area) - 1) > 0.05 || crosses(ring, wrap)) indices.forEach((i) => redo.add(i < 0 ? ~i : i));
    }
    if (!redo.size) break;
    finer += redo.size;
    for (const i of redo) {
      arcs[i].tol /= 2;
      thinned[i] = thin(arcs[i].points, arcs[i].tol, toDeg);
    }
  }

  const round = (v) => Number(v.toPrecision(12));
  return {
    topology: {
      type: 'Topology',
      transform: { scale: [round(unit), round(unit)], translate: [-180, -90] },
      arcs: thinned.map((points) => points.map(([x, y], i) => (i ? [x - points[i - 1][0], y - points[i - 1][1]] : [x, y]))),
      objects: {
        waters: {
          type: 'GeometryCollection',
          geometries: geometries.map(({ id, polygons }) =>
            polygons.length === 1 ? { type: 'Polygon', id, arcs: polygons[0] } : { type: 'MultiPolygon', id, arcs: polygons }),
        },
      },
    },
    islands: new Map(shapes.map((s) => [s.id, s.islands])),
    finer,
  };
}

const unitVector = ([lng, lat]) => {
  const c = Math.cos(lat * RAD);
  return [c * Math.cos(lng * RAD), c * Math.sin(lng * RAD), Math.sin(lat * RAD)];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Douglas-Peucker on the sphere. No edge is left longer than about 7 degrees, as great circles bend on a map. */
function thin(points, tolKm, toDeg) {
  const v = points.map((p) => unitVector(toDeg(p)));
  const last = points.length - 1;
  const keep = new Set([0, last]);
  const tol = tolKm / EARTH_KM;
  const far = (i, j) => {
    const line = minus(v[j], v[i]);
    const len2 = dot(line, line);
    let best = [0, -1];
    for (let k = i + 1; k < j; k++) {
      const to = minus(v[k], v[i]);
      const t = len2 ? Math.max(0, Math.min(1, dot(to, line) / len2)) : 0;
      // The nearest place on the chord, brought back up to the surface.
      const near = [0, 1, 2].map((n) => v[i][n] + line[n] * t);
      const lift = Math.sqrt(dot(near, near)) || 1;
      const gap = minus(v[k], near.map((n) => n / lift));
      const d = Math.sqrt(dot(gap, gap));
      if (d > best[0]) best = [d, k];
    }
    return best;
  };
  const work = [];
  if (points[0][0] === points[last][0] && points[0][1] === points[last][1] && last > 2) {
    // A closed ring: split it at its furthest point, then keep at least one more.
    const [, k] = far(0, last);
    const [d1, a] = far(0, k);
    const [d2, b] = far(k, last);
    keep.add(k).add(d1 > d2 ? a : b);
    const marks = [...keep].sort((m, n) => m - n);
    for (let m = 1; m < marks.length; m++) work.push([marks[m - 1], marks[m]]);
  } else work.push([0, last]);
  while (work.length) {
    const [i, j] = work.pop();
    if (j - i < 2) continue;
    let [d, k] = far(i, j);
    const long = Math.sqrt(dot(minus(v[j], v[i]), minus(v[j], v[i]))) > 0.12;
    if (d <= tol && !long) continue;
    if (d <= tol) k = (i + j) >> 1;
    keep.add(k);
    work.push([i, k], [k, j]);
  }
  return points.filter((_, i) => keep.has(i));
}

/** Whether any two edges of a ring cross. */
function crosses(ring, wrap) {
  let x = ring[0][0];
  const flat = ring.map(([px, py], i) => [i ? (x += wrap(px - ring[i - 1][0])) : x, py]);
  // A ring round a pole does not close when laid flat; its last edge is left out.
  const edges = flat.slice(1).map((b, i) => [flat[i], b]);
  if (Math.abs(flat.at(-1)[0] - flat[0][0] + wrap(ring[0][0] - ring.at(-1)[0])) < 1) edges.push([flat.at(-1), flat[0]]);
  const boxes = edges.map(([a, b]) => ({ a, b, x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]) })).sort((m, n) => m.x0 - n.x0);
  const side = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length && boxes[j].x0 <= boxes[i].x1; j++) {
    const { a, b } = boxes[i];
    const { a: c, b: d } = boxes[j];
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  }
  return false;
}

/**
 * The place in a shape furthest from any shore: where its name goes.
 * `islands` are holes too small to be drawn that a name should still avoid.
 */
export function labelPoint(feature, islands) {
  const polygons = polygonsOf(feature.geometry);
  const biggest = polygons.map((rings) => ({ rings, area: geoArea({ type: 'Polygon', coordinates: rings }) })).sort((a, b) => b.area - a.area)[0].rings;
  const polygon = { type: 'Polygon', coordinates: biggest };
  const shore = islands.flat().map(unitVector);
  const step = Math.min(0.01, Math.sqrt(geoArea(polygon)) / 40);
  for (const ring of biggest) for (let i = 0; i < ring.length - 1; i++) {
    const [a, b] = [unitVector(ring[i]), unitVector(ring[i + 1])];
    const n = Math.max(1, Math.ceil(Math.hypot(...minus(a, b)) / step));
    for (let k = 0; k < n; k++) {
      const p = a.map((v, m) => v + ((b[m] - v) * k) / n);
      const len = Math.hypot(...p);
      shore.push(p.map((c) => c / len));
    }
  }
  const [[west, south], [east, north]] = geoBounds(polygon);
  let box = { x: west, y: south, w: (east - west + 360) % 360 || 360, h: north - south };
  let best = null;
  const consider = (p) => {
    if (!geoContains(polygon, p)) return;
    const v = unitVector(p);
    let nearest = -1;
    for (const s of shore) nearest = Math.max(nearest, dot(v, s));
    if (!best || nearest < best.nearest) best = { nearest, p };
  };
  // A grid can miss a fjord altogether: also try halfway between corners.
  const ring = biggest[0];
  if (box.w < 20) for (let i = 0; i < ring.length; i++) for (let j = i + 2; j < ring.length; j += Math.ceil(ring.length / 60)) {
    consider([(ring[i][0] + ring[j][0]) / 2, (ring[i][1] + ring[j][1]) / 2]);
  }
  if (best) box = { x: best.p[0] - box.w / 15, y: best.p[1] - box.h / 15, w: box.w / 7.5, h: box.h / 7.5 };
  for (let round = 0; round < 6; round++) {
    const n = round ? 8 : 30;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const lat = Math.max(-89.9, Math.min(89.9, box.y + (box.h * j) / n));
      consider([((box.x + (box.w * i) / n + 540) % 360) - 180, lat]);
    }
    if (!best) return null;
    box = { x: best.p[0] - box.w / n, y: best.p[1] - box.h / n, w: (2 * box.w) / n, h: (2 * box.h) / n };
  }
  return best.p;
}
