import { numberOf } from '../cuisine';
import { fromWorld, metresPerPoint, scaleAt, toWorld } from '../geo';
import type { LatLng } from '../provider/types';
import { MAT, RIVER } from './london';

/**
 * The placemat as a sheet of paper: London in Web Mercator at zoom 12, measured
 * from the mat's top-left corner. One unit of the sheet is one screen point at
 * zoom 12, so at zoom 13 everything is twice the size.
 */
export const Z0 = 12;

const S = scaleAt(Z0);
const NW = toWorld({ lat: MAT.north, lng: MAT.west });
const SE = toWorld({ lat: MAT.south, lng: MAT.east });

export const SHEET = { width: (SE.x - NW.x) * S, height: (SE.y - NW.y) * S } as const;

export function toSheet(place: LatLng): { x: number; y: number } {
  const world = toWorld(place);
  return { x: (world.x - NW.x) * S, y: (world.y - NW.y) * S };
}

export function fromSheet(x: number, y: number): LatLng {
  return fromWorld(x / S + NW.x, y / S + NW.y);
}

export const onSheet = (at: { x: number; y: number }, margin = 0) =>
  at.x >= margin && at.y >= margin && at.x <= SHEET.width - margin && at.y <= SHEET.height - margin;

const n = (value: number) => Math.round(value * 10) / 10;

/** The edge of the paper: small scallops all the way round, as a paper placemat is cut. */
export function scallopedEdge(width: number, height: number, bite = 9): string {
  const across = Math.max(1, Math.round(width / (bite * 2)));
  const down = Math.max(1, Math.round(height / (bite * 2)));
  const [rx, ry] = [width / across / 2, height / down / 2];
  const run = (count: number, r: number, dx: number, dy: number) =>
    Array.from({ length: count }, () => `a${n(r)} ${n(r)} 0 0 1 ${n(dx)} ${n(dy)}`).join('');
  return `M0 0${run(across, rx, rx * 2, 0)}${run(down, ry, 0, ry * 2)}${run(across, rx, -rx * 2, 0)}${run(down, ry, 0, -ry * 2)}Z`;
}

/** A closed curve through points (Catmull-Rom, as cubic Béziers). */
export function closedCurve(points: readonly (readonly [number, number])[]): string {
  const count = points.length;
  const at = (index: number) => points[(index + count) % count];
  let d = `M${n(points[0][0])} ${n(points[0][1])}`;
  for (let index = 0; index < count; index++) {
    const [p0, p1, p2, p3] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
    d += `C${n(p1[0] + (p2[0] - p0[0]) / 6)} ${n(p1[1] + (p2[1] - p0[1]) / 6)} ${n(p2[0] - (p3[0] - p1[0]) / 6)} ${n(p2[1] - (p3[1] - p1[1]) / 6)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return `${d}Z`;
}

/**
 * A rough oval drawn by hand: never quite the same twice, and always the same
 * for the same name. `across` and `down` are half-sizes in sheet units.
 */
export function blob(cx: number, cy: number, across: number, down: number, turn: number, name: string, lumps = 11): string {
  const seed = numberOf(name);
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const points: [number, number][] = [];
  for (let index = 0; index < lumps; index++) {
    const angle = (index / lumps) * Math.PI * 2;
    // Two unrelated wobbles from the name, between about 0.84 and 1.14.
    const wobble = 0.99 + (((seed >>> (index % 16)) & 7) - 3.5) * 0.034 + Math.sin(angle * 3 + (seed % 7)) * 0.05;
    const [x, y] = [Math.cos(angle) * across * wobble, Math.sin(angle) * down * wobble];
    points.push([cx + x * cos - y * sin, cy + x * sin + y * cos]);
  }
  return closedCurve(points);
}

/** Sheet units to a metre, near the middle of London. */
export const UNITS_PER_METRE = 1 / metresPerPoint(51.5, Z0);

export interface RiverShape {
  /** Both banks as one outline. */
  outline: string;
  /** The middle of the channel, for the lines printed on the water. */
  middle: string;
  /** The middle as points with how far along each is, for lettering the name. */
  line: readonly { x: number; y: number; along: number }[];
  length: number;
}

/** The river as a shape. It is drawn a little wider than life so that it is still a river from across the room. */
export function riverShape(): RiverShape {
  const points = RIVER.map(([lat, lng, width]) => ({ ...toSheet({ lat, lng }), half: Math.max(3.2, (width * UNITS_PER_METRE * 1.3) / 2) }));
  const left: string[] = [];
  const right: string[] = [];
  const line: { x: number; y: number; along: number }[] = [];
  let along = 0;
  points.forEach((point, index) => {
    const before = points[Math.max(0, index - 1)];
    const after = points[Math.min(points.length - 1, index + 1)];
    const [dx, dy] = [after.x - before.x, after.y - before.y];
    const length = Math.hypot(dx, dy) || 1;
    const [nx, ny] = [-dy / length, dx / length];
    left.push(`${n(point.x + nx * point.half)} ${n(point.y + ny * point.half)}`);
    right.push(`${n(point.x - nx * point.half)} ${n(point.y - ny * point.half)}`);
    if (index > 0) along += Math.hypot(point.x - points[index - 1].x, point.y - points[index - 1].y);
    line.push({ x: point.x, y: point.y, along });
  });
  return {
    outline: `M${left.join('L')}L${right.reverse().join('L')}Z`,
    middle: `M${points.map((point) => `${n(point.x)} ${n(point.y)}`).join('L')}`,
    line,
    length: along,
  };
}

/** The point a distance along a line, and which way the line is heading there, in degrees. */
export function pointAlong(line: RiverShape['line'], distance: number): { x: number; y: number; angle: number } {
  for (let index = 1; index < line.length; index++) {
    const [a, b] = [line[index - 1], line[index]];
    if (distance <= b.along || index === line.length - 1) {
      const t = b.along === a.along ? 0 : (distance - a.along) / (b.along - a.along);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
    }
  }
  const last = line[line.length - 1];
  return { x: last.x, y: last.y, angle: 0 };
}

export interface Lettered {
  x: number;
  y: number;
  half: number;
  height: number;
}

export const overlap = (a: Lettered, b: Lettered, gap: number) =>
  Math.abs(a.x - b.x) < a.half + b.half + gap && Math.abs(a.y - b.y) < (a.height + b.height) / 2 + gap;

/**
 * Letter as many names as fit without one lying over another: those given
 * first win. Sizes are in the same units as the positions. `taken` is what is
 * on the paper already (the plates): a name that would lie under one is moved
 * just below it or just above, and left out if there is no room there either.
 * `barred` is what stands over the paper and does not move with it (the keys):
 * a name that would lie under one of those is left out until the map has moved.
 */
export function fitLabels<T extends Lettered>(wanted: readonly T[], gap = 2, taken: readonly Lettered[] = [], barred: readonly Lettered[] = []): T[] {
  const kept: T[] = [];
  const clear = (one: Lettered) => !barred.some((other) => overlap(other, one, 3));
  const free = (one: Lettered) => clear(one) && !kept.some((other) => overlap(other, one, gap)) && !taken.some((other) => overlap(other, one, 1));
  for (const one of wanted) {
    if (!clear(one) || kept.some((other) => overlap(other, one, gap))) continue;
    const under = taken.find((other) => overlap(other, one, 1));
    if (!under) {
      kept.push(one);
      continue;
    }
    const reach = (under.height + one.height) / 2 + 2;
    const moved = [under.y + reach, under.y - reach].map((y) => ({ ...one, y })).find(free);
    if (moved) kept.push(moved);
  }
  return kept;
}
