/**
 * The sums behind the gold-leaf chart on the "furthest apart" card.
 *
 * The chart is centred half way between the two places, in a projection
 * (Lambert's equal-area azimuthal) in which every straight line through the
 * middle is a great circle. So the shortest way from one to the other is a
 * straight line on the paper: a thread pulled tight between the pins really
 * is the way the crow flies, whether they are two pubs or two oceans apart.
 */
import { INLAND, LAND, LAND_GRID } from './land';

const RAD = Math.PI / 180;
export const EARTH_KM = 6371;

export interface LatLng {
  lat: number;
  lng: number;
}
export interface XY {
  x: number;
  y: number;
}
type Rect = readonly [x: number, y: number, w: number, h: number];

/** One coast: its points as longitude, sine and cosine of latitude. */
interface Ring {
  lng: Float64Array;
  sin: Float64Array;
  cos: Float64Array;
}

const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function read(text: string): Ring {
  const steps: number[] = [];
  let [value, place] = [0, 1];
  for (const ch of text) {
    const digit = DIGITS.indexOf(ch);
    value += (digit % 32) * place;
    if (digit >= 32) place *= 32;
    else {
      steps.push(value % 2 ? -(value - 1) / 2 : value / 2);
      [value, place] = [0, 1];
    }
  }
  const n = steps.length / 2;
  const ring: Ring = { lng: new Float64Array(n), sin: new Float64Array(n), cos: new Float64Array(n) };
  let [x, y] = [0, 0];
  for (let i = 0; i < n; i++) {
    x += steps[i * 2];
    y += steps[i * 2 + 1];
    ring.lng[i] = (x / LAND_GRID) * RAD;
    ring.sin[i] = Math.sin((y / LAND_GRID) * RAD);
    ring.cos[i] = Math.cos((y / LAND_GRID) * RAD);
  }
  return ring;
}

let coasts: { land: Ring[]; inland: Ring[] } | null = null;
/** Read out of its short form once, when the first chart is drawn. */
const theCoasts = () => (coasts ??= { land: LAND.split(' ').map(read), inland: INLAND.split(' ').filter(Boolean).map(read) });

/** Half way between two places along the shortest way. For two at opposite ends of the earth any way is as short: this takes one. */
function middleOf(a: LatLng, b: LatLng): LatLng {
  const vector = ({ lat, lng }: LatLng) => [Math.cos(lat * RAD) * Math.cos(lng * RAD), Math.cos(lat * RAD) * Math.sin(lng * RAD), Math.sin(lat * RAD)];
  const [p, q] = [vector(a), vector(b)];
  let [x, y, z] = [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
  if (Math.hypot(x, y, z) < 1e-6) [x, y, z] = [-p[1], p[0], 0.001];
  return { lat: Math.atan2(z, Math.hypot(x, y)) / RAD, lng: Math.atan2(y, x) / RAD };
}

/** A shape cut to a rectangle, one side at a time. */
function cut(points: XY[], [x, y, w, h]: Rect): XY[] {
  const sides: [(p: XY) => number][] = [[(p) => p.x - x], [(p) => x + w - p.x], [(p) => p.y - y], [(p) => y + h - p.y]];
  let shape = points;
  for (const [inside] of sides) {
    const out: XY[] = [];
    for (let i = 0; i < shape.length; i++) {
      const [p, q] = [shape[i], shape[(i + 1) % shape.length]];
      const [dp, dq] = [inside(p), inside(q)];
      if (dp >= 0) out.push(p);
      if (dp >= 0 !== dq >= 0) {
        const k = dp / (dp - dq);
        out.push({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });
      }
    }
    shape = out;
    if (shape.length === 0) break;
  }
  return shape;
}

const at = (n: number) => String(Math.round(n * 10) / 10);

/** The path of a shape, leaving out points too close together to be seen. */
function pathOf(points: XY[]): string {
  let d = '';
  let last: XY | null = null;
  let kept = 0;
  for (const p of points) {
    if (last && Math.abs(p.x - last.x) + Math.abs(p.y - last.y) < 1.5) continue;
    d += `${last ? 'L' : 'M'}${at(p.x)} ${at(p.y)}`;
    last = p;
    kept++;
  }
  return kept > 2 ? `${d}z` : '';
}

const DEGREES = [30, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001];
const LENGTHS = [5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1];

export interface Chart {
  /** All the land in view, to be filled by the even-odd rule. */
  land: string;
  /** The same coast, roughly: for wide soft strokes. */
  shore: string;
  /** Meridians and parallels. */
  grid: string;
  /** The rim of the world, when the chart shows that much. */
  rim: { x: number; y: number; r: number } | null;
  a: XY;
  b: XY;
  others: XY[];
  /** Which way north is at a point, in degrees clockwise from straight up. */
  northAt(x: number, y: number): number;
  /** A round number of kilometres and how long it is at the middle of the chart. */
  bar: { km: number; length: number };
}

/**
 * The chart of two places. `view` is the paper to fill; the two places are
 * put as far apart as `focus` lets them be.
 */
export function chartOf(a: LatLng, b: LatLng, others: readonly LatLng[], view: Rect, focus: Rect): Chart {
  const middle = middleOf(a, b);
  const [sin0, cos0, lng0] = [Math.sin(middle.lat * RAD), Math.cos(middle.lat * RAD), middle.lng * RAD];
  const raw = (lng: number, sin: number, cos: number): XY => {
    const turn = lng - lng0;
    const across = cos * Math.cos(turn);
    const k = Math.sqrt(2 / Math.max(1e-9, 1 + sin0 * sin + cos0 * across));
    return { x: k * cos * Math.sin(turn), y: -k * (cos0 * sin - sin0 * across) };
  };
  const rawOf = ({ lat, lng }: LatLng) => raw(lng * RAD, Math.sin(lat * RAD), Math.cos(lat * RAD));
  const [pa, pb] = [rawOf(a), rawOf(b)];
  const [cx, cy] = [focus[0] + focus[2] / 2, focus[1] + focus[3] / 2];
  const scale = Math.min(focus[2] / Math.max(Math.abs(pb.x - pa.x), 1e-9), focus[3] / Math.max(Math.abs(pb.y - pa.y), 1e-9));
  const place = (p: XY): XY => ({ x: cx + p.x * scale, y: cy + p.y * scale });

  // A little more than the view, so that the cut edges of the land are never seen.
  const over: Rect = [view[0] - 24, view[1] - 24, view[2] + 48, view[3] + 48];
  const rim = 2 * scale;
  const { land, inland } = theCoasts();
  // Two neighbours on a coast by the far side of the earth land on opposite sides of the paper: go round, not across.
  const roundTheRim = (p: XY, q: XY): XY[] => {
    const [from, to] = [Math.atan2(p.y - cy, p.x - cx), Math.atan2(q.y - cy, q.x - cx)];
    const turn = ((to - from + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const [r0, r1] = [Math.hypot(p.x - cx, p.y - cy), Math.hypot(q.x - cx, q.y - cy)];
    const steps = Math.ceil(Math.abs(turn) / 0.15);
    return Array.from({ length: Math.max(0, steps - 1) }, (_, i) => {
      const k = (i + 1) / steps;
      const [angle, r] = [from + turn * k, r0 + (r1 - r0) * k];
      return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
    });
  };
  const shore: string[] = [];
  const drawn = (ring: Ring, hole: boolean): string => {
    const n = ring.lng.length;
    const points: XY[] = [];
    let [area, x0, x1, y0, y1] = [0, Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < n; i++) {
      const p = place(raw(ring.lng[i], ring.sin[i], ring.cos[i]));
      const last = points[points.length - 1];
      if (last && Math.hypot(p.x - last.x, p.y - last.y) > rim * 0.5) points.push(...roundTheRim(last, p));
      points.push(p);
      if (p.x < x0) x0 = p.x;
      if (p.x > x1) x1 = p.x;
      if (p.y < y0) y0 = p.y;
      if (p.y > y1) y1 = p.y;
    }
    for (let i = 0; i < points.length; i++) {
      const [p, q] = [points[i], points[(i + 1) % points.length]];
      area += (p.x - cx) * (q.y - cy) - (q.x - cx) * (p.y - cy);
    }
    // Land that holds the point on the far side of the earth comes out inside out: it is everything but its
    // outline. Areas are true on this paper, and no land is half the world, so its size gives it away.
    const share = Math.abs(area) / 2 / (Math.PI * rim * rim);
    const insideOut = !hole && share > 0.5;
    // Too small to be more than a speck of leaf.
    if (Math.abs(area) < 6) return '';
    if (!insideOut && (x1 < over[0] || x0 > over[0] + over[2] || y1 < over[1] || y0 > over[1] + over[3])) return '';
    const shape = pathOf(cut(points, over));
    // The soft lines out at sea are wide: a coast with far fewer points in it does for them.
    let kept = points[0];
    shore.push(pathOf(cut(points.filter((p, i) => i === 0 || (Math.hypot(p.x - kept.x, p.y - kept.y) >= 2.4 && Boolean((kept = p)))), over)));
    if (!insideOut) return shape;
    return `${shape}M${at(cx - rim)} ${at(cy)}a${at(rim)} ${at(rim)} 0 1 0 ${at(rim * 2)} 0a${at(rim)} ${at(rim)} 0 1 0 ${at(-rim * 2)} 0z`;
  };

  const perDegree = scale * RAD;
  const wanted = 58;
  const latStep = DEGREES.filter((step) => step * perDegree >= wanted).at(-1) ?? DEGREES[0];
  const lngStep = DEGREES.filter((step) => step * perDegree * Math.max(0.2, cos0) >= wanted * 0.8).at(-1) ?? DEGREES[0];
  const reach = Math.hypot(view[2], view[3]) / 2 / perDegree;
  const lines: string[] = [];
  const line = (point: (k: number) => LatLng) => {
    let d = '';
    let pen = false;
    for (let k = 0; k <= 48; k++) {
      const { lat, lng } = point(k / 48);
      const p = place(rawOf({ lat, lng }));
      const seen = p.x > view[0] - 90 && p.x < view[0] + view[2] + 90 && p.y > view[1] - 90 && p.y < view[1] + view[3] + 90;
      if (seen) d += `${pen ? 'L' : 'M'}${at(p.x)} ${at(p.y)}`;
      pen = seen;
    }
    if (d.includes('L')) lines.push(d);
  };
  const wide = Math.min(180, (reach / Math.max(0.2, cos0)) * 1.4);
  const tall = Math.min(180, reach * 1.4);
  const [south, north] = [Math.max(-80, middle.lat - tall), Math.min(80, middle.lat + tall)];
  for (let lat = Math.ceil(south / latStep) * latStep; lat <= north; lat += latStep) line((k) => ({ lat, lng: middle.lng + (k * 2 - 1) * wide }));
  for (let lng = Math.ceil((middle.lng - wide) / lngStep) * lngStep; lng <= middle.lng + wide - (wide >= 180 ? 0.001 : 0); lng += lngStep) line((k) => ({ lat: south + (north - south) * k, lng }));

  const perKm = scale / EARTH_KM;
  const km = LENGTHS.find((length) => length * perKm <= 84) ?? LENGTHS[LENGTHS.length - 1];

  const all = land.map((ring) => drawn(ring, false)).join('') + inland.map((ring) => drawn(ring, true)).join('');
  return {
    land: all,
    shore: shore.join(''),
    grid: lines.join(''),
    rim: rim < Math.hypot(view[2], view[3]) ? { x: cx, y: cy, r: rim } : null,
    a: place(pa),
    b: place(pb),
    others: others.map((other) => place(rawOf(other))),
    northAt(x, y) {
      // Back from the paper to the earth, then a small step north and forward again.
      const [px, py] = [(x - cx) / scale, -(y - cy) / scale];
      const rho = Math.min(1.99, Math.hypot(px, py));
      if (rho < 1e-9) return 0;
      const c = 2 * Math.asin(rho / 2);
      const lat = Math.asin(Math.cos(c) * sin0 + (py * Math.sin(c) * cos0) / rho) / RAD;
      const lng = middle.lng + Math.atan2(px * Math.sin(c), rho * cos0 * Math.cos(c) - py * sin0 * Math.sin(c)) / RAD;
      const [p, q] = [rawOf({ lat, lng }), rawOf({ lat: Math.min(89.99, lat + 0.05), lng })];
      return Math.atan2(q.x - p.x, -(q.y - p.y)) / RAD;
    },
    bar: { km, length: km * perKm },
  };
}
