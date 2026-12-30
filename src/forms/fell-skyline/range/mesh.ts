import { Skia, VertexMode, type SkPath, type SkVertices } from '@shopify/react-native-skia';
import { Platform } from 'react-native';

import { chance } from './invented';
import { COLUMN_M, EXAGGERATION, HEIGHT_STEP_M, type Range } from './model';

/**
 * The range as triangles, in metres: across is x, and up is minus y times the
 * exaggeration. They are made once for a stretch of ground and never changed.
 *
 * Triangles and not paths, because a path is worked out again by the processor
 * every time it is drawn at a new size, and thirty ridges moving at once took
 * 60 ms a frame that way (measured, 30 Dec 2026). Triangles go to the graphics
 * card as they are. Only the fine pen line along each ridge is still a path,
 * drawn one pixel wide, which is the one kind of line that costs little.
 */
export interface BandMesh {
  /**
   * The ground from its ridge down. Its own colours are the haze only: none at
   * the ridge, thickening to the foot, and nothing but haze by the bottom. The
   * tone of its distance is given when it is drawn, and shows where the haze is thin.
   */
  ground: SkVertices;
  /** A heavier, softer pen under the ridge: its weight grows as the ridge comes near. */
  edge: SkVertices;
  /** Pen strokes down the steep ground. */
  hatch: SkVertices | null;
  /** The ridge itself, for the fine pen. */
  line: SkPath;
  /**
   * The same ground and ridge at half the detail, for when the band is so far
   * off that two of its columns fall within a couple of pixels. Every frame
   * hands each band's points to the graphics card again, so half as many for
   * the far country is most of what there is to save.
   */
  far: { ground: SkVertices; line: SkPath };
}

/** Pixels to the metre under which a band is drawn from its coarser copy: its columns are then under 2.4 pixels apart. */
export const COARSE_UNDER = 0.024;

/** Below the ridge's zero by this many drawn metres, so no band shows daylight under the one in front. */
export const SKIRT = 2600;
/** The plain runs on this far beyond each end of the survey. */
const BEYOND = 90000;
/** The haze begins this many drawn metres up. */
const MIST_FROM = 560 * EXAGGERATION;
const MIST_AT_FOOT = 0.55;

const xOf = (column: number) => (column + 0.5) * COLUMN_M;
const yOf = (steps: number) => -steps * HEIGHT_STEP_M * EXAGGERATION;

type Rgb = readonly [number, number, number];
const rgb = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];

/** Points and their colours, gathered as plain numbers and made into triangles at the end. */
class Batch {
  xy: number[] = [];
  rgba: number[] = [];
  index: number[] = [];

  get count() {
    return this.xy.length / 2;
  }

  /** Adds a point and says which one it is. */
  point(x: number, y: number, colour?: Rgb, alpha = 1): number {
    this.xy.push(x, y);
    if (colour) this.rgba.push(colour[0], colour[1], colour[2], alpha);
    return this.count - 1;
  }

  triangle(a: number, b: number, c: number) {
    this.index.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number) {
    this.index.push(a, b, c, a, c, d);
  }

  /** Rows of points, one above another, joined into a sheet. Each row is `columns` long. */
  sheet(rows: number, columns: number, from = 0) {
    for (let row = 0; row < rows - 1; row++) {
      for (let column = 0; column < columns - 1; column++) {
        const a = from + row * columns + column;
        this.quad(a, a + 1, a + columns + 1, a + columns);
      }
    }
  }

  make(): SkVertices | null {
    if (this.index.length === 0) return null;
    const points = new Array<{ x: number; y: number }>(this.count);
    for (let i = 0; i < points.length; i++) points[i] = { x: this.xy[i * 2], y: this.xy[i * 2 + 1] };
    let colours: Float32Array[] | undefined;
    if (this.rgba.length) {
      // In a browser the colours are joined end to end one at a time, and then each
      // is cut out again and packed into a whole number, which for 70,000 of them
      // takes longer than everything else here put together. Given as one run of
      // whole numbers already (alpha, red, green, blue: a byte each), they are
      // taken as they are.
      if (Platform.OS === 'web') {
        const packed = new Uint32Array(this.count);
        const byte = (value: number) => Math.round(Math.max(0, Math.min(1, value)) * 255);
        for (let i = 0; i < packed.length; i++) {
          const at = i * 4;
          packed[i] = ((byte(this.rgba[at + 3]) << 24) | (byte(this.rgba[at]) << 16) | (byte(this.rgba[at + 1]) << 8) | byte(this.rgba[at + 2])) >>> 0;
        }
        colours = [packed as unknown as Float32Array];
      } else {
        colours = new Array<Float32Array>(this.count);
        for (let i = 0; i < colours.length; i++) colours[i] = Float32Array.from(this.rgba.slice(i * 4, i * 4 + 4));
      }
    }
    return Skia.MakeVertices(VertexMode.Triangles, points, null, colours, this.index);
  }
}

/**
 * The ground of the bands from `from` up to (not including) `to`; the others are left as null.
 * A whole range is some 70,000 points, so it is made a few bands to the frame and not all at once.
 */
export function groundMeshes(range: Range, mist: string, ink: string, from = 0, to = range.bands): (BandMesh | null)[] {
  const haze = rgb(mist);
  const pen = rgb(ink);
  const last = range.columns - 1;

  return range.ridges.map((ridge, band) => {
    if (band < from || band >= to) return null;
    // Every band has the same columns: its survey, and the plain run out a long way at each end.
    const xs = [-BEYOND, ...Array.from(ridge, (_, column) => xOf(column)), xOf(last) + BEYOND];
    const ys = [yOf(ridge[0]), ...Array.from(ridge, yOf), yOf(ridge[last])];
    const n = xs.length;

    // Haze: none above where it begins, thickening to the foot, and solid by the bottom of the skirt.
    const thin = (y: number) => MIST_AT_FOOT * Math.max(0, Math.min(1, 1 + y / MIST_FROM));
    const groundOf = (px: number[], py: number[]) => {
      const fog = new Batch();
      const count = px.length;
      for (let i = 0; i < count; i++) fog.point(px[i], py[i], haze, thin(py[i]));
      for (let i = 0; i < count; i++) {
        const y = Math.max(py[i], -MIST_FROM);
        fog.point(px[i], y, haze, thin(y));
      }
      for (let i = 0; i < count; i++) fog.point(px[i], 0, haze, MIST_AT_FOOT);
      for (let i = 0; i < count; i++) fog.point(px[i], SKIRT, haze, 1);
      fog.sheet(4, count);
      return fog.make()!;
    };
    const lineOf = (px: number[], py: number[]) => {
      const line = Skia.PathBuilder.Make();
      line.moveTo(px[1], py[1]);
      for (let i = 2; i < px.length - 1; i++) line.lineTo(px[i], py[i]);
      const drawn = line.detach();
      line.dispose();
      return drawn;
    };
    // The coarser copy: columns two by two, each pair as high as its higher, so no top is lost.
    const cx = [xs[0]];
    const cy = [ys[0]];
    for (let i = 1; i < n - 1; i += 2) {
      const pair = Math.min(i + 1, n - 2);
      cx.push((xs[i] + xs[pair]) / 2);
      cy.push(Math.min(ys[i], ys[pair]));
    }
    cx.push(xs[n - 1]);
    cy.push(ys[n - 1]);

    // The soft pen under the ridge. It is laid straight down and not square to the
    // slope, so it thins on steep ground as a chisel nib does.
    const edge = new Batch();
    for (let i = 1; i < n - 1; i++) edge.point(xs[i], ys[i], pen, 0.5);
    for (let i = 1; i < n - 1; i++) edge.point(xs[i], ys[i] + 11, pen, 0.42);
    for (let i = 1; i < n - 1; i++) edge.point(xs[i], ys[i] + 26, pen, 0);
    edge.sheet(3, n - 2);

    // A pen's shading where the ground is steep: short strokes falling away from
    // the ridge, more of them and longer the steeper it is, no two alike. Each is
    // a sliver that tapers to nothing, as a stroke does when the pen lifts.
    const hatch = new Batch();
    for (let column = 1; column < last; column++) {
      const fall = (ridge[column + 1] - ridge[column - 1]) * HEIGHT_STEP_M;
      const steep = Math.abs(fall);
      if (steep < 56) continue;
      const strokes = steep > 110 ? 3 : 2;
      for (let s = 0; s < strokes; s++) {
        const r = chance(`${band}:${column}:${s}`, 3);
        const along = (s + 0.2 + r * 0.6) / strokes;
        const top = (ridge[column] + (ridge[column + 1] - ridge[column]) * along) * HEIGHT_STEP_M * EXAGGERATION;
        const length = (30 + steep * 0.46) * (0.55 + r * 0.9);
        const gap = 22 + r * 24;
        const lean = (fall > 0 ? -1 : 1) * length * (0.18 + r * 0.14);
        const x = xOf(column + along);
        const half = 3.2 + r * 2.2;
        const a = hatch.point(x - half, -(top - gap), pen, 0.42);
        const b = hatch.point(x + half, -(top - gap), pen, 0.42);
        const c = hatch.point(x + lean, -(top - gap - length), pen, 0.05);
        hatch.triangle(a, b, c);
      }
    }

    return {
      ground: groundOf(xs, ys),
      edge: edge.make()!,
      hatch: hatch.make(),
      line: lineOf(xs, ys),
      far: { ground: groundOf(cx, cy), line: lineOf(cx, cy) },
    };
  });
}

export function freeGround(bands: (BandMesh | null)[]) {
  for (const made of bands) {
    if (!made) continue;
    const { ground, edge, hatch, line, far } = made;
    far.ground.dispose();
    far.line.dispose();
    ground.dispose();
    edge.dispose();
    hatch?.dispose();
    line.dispose();
  }
}

export interface Standing {
  done: ReadonlySet<string>;
  flagged: ReadonlySet<string>;
  next: string | null;
}

export interface Dress {
  /** Sun on a top: at the ridge, and where it has faded out below. */
  light: string;
  lightDeep: string;
  stone: string;
  stoneLit: string;
  pole: string;
  pennant: string;
  pennantShade: string;
}

/** What stands on the tops of one band: sun where they have been reached, a cairn, a flag. Null when nothing does. */
export type BandMarks = SkVertices | null;

function sun(batch: Batch, ridge: Uint8Array, column: number, bright: Rgb, deep: Rgb) {
  const top = ridge[column] * HEIGHT_STEP_M;
  const depth = 250;
  // The sun is low on the left: that flank is lit further along, and further down.
  const stop = (dir: -1 | 1) => {
    const most = dir < 0 ? 13 : 8;
    let k = 0;
    while (k < most) {
      const at = column + dir * (k + 1);
      if (at < 0 || at >= ridge.length) break;
      const here = ridge[at] * HEIGHT_STEP_M;
      // Not on up a higher neighbour, nor down into the valley.
      if (here > top + 24 || here < top - depth / EXAGGERATION - 50) break;
      k++;
    }
    return k;
  };
  const left = stop(-1);
  const right = stop(1);
  if (left + right === 0) return;
  const from = batch.count;
  const n = left + right + 1;
  // Falling away smoothly to each side, with no corner under the top itself.
  const share = (k: number) => {
    const t = Math.max(0, k < 0 ? 1 + k / (left + 0.7) : 1 - k / (right + 0.7));
    return t * t * (3 - 2 * t);
  };
  for (let k = -left; k <= right; k++) batch.point(xOf(column + k), yOf(ridge[column + k]), bright, 0.96 * share(k) ** 0.5);
  for (let k = -left; k <= right; k++) {
    const lit = share(k) * (k > 0 ? 0.6 + 0.4 * share(k) : 1);
    batch.point(xOf(column + k), yOf(ridge[column + k]) + depth * 0.36 * lit ** 0.8, bright, 0.62 * share(k));
  }
  for (let k = -left; k <= right; k++) {
    const lit = share(k) * (k > 0 ? 0.6 + 0.4 * share(k) : 1);
    batch.point(xOf(column + k), yOf(ridge[column + k]) + depth * lit ** 0.8, deep, 0);
  }
  batch.sheet(3, n, from);
}

/** A walker's cairn: four stones, none of them square, the sun on their left sides. */
function cairn(batch: Batch, x: number, y: number, id: string, dark: Rgb, lit: Rgb) {
  const stones = [
    { w: 92, h: 31, dx: 0 },
    { w: 66, h: 28, dx: -6 },
    { w: 44, h: 24, dx: 4 },
    { w: 22, h: 19, dx: -2 },
  ];
  let foot = y + 7;
  stones.forEach((stone, n) => {
    const r = chance(id, 20 + n) - 0.5;
    const cx = x + stone.dx + r * 12;
    const half = stone.w / 2;
    const top = foot - stone.h;
    const corners: [number, number][] = [
      [cx - half, foot - 3],
      [cx - half + 6, top + 4 + r * 5],
      [cx - half * 0.3, top - r * 4],
      [cx + half - 7, top + 3 - r * 5],
      [cx + half, foot - 4],
      [cx + half - 4, foot],
      [cx - half + 4, foot],
    ];
    const centre = batch.point(cx + half * 0.15, foot - stone.h * 0.45, dark);
    const ring = corners.map(([px, py], at) => batch.point(px, py, at <= 2 ? lit : dark, at <= 2 ? 0.94 : 1));
    for (let at = 0; at < ring.length; at++) batch.triangle(centre, ring[at], ring[(at + 1) % ring.length]);
    foot = top + 3;
  });
}

function flag(batch: Batch, x: number, y: number, next: boolean, dress: { pole: Rgb; cloth: Rgb; shade: Rgb }) {
  const height = next ? 300 : 220;
  const half = next ? 5.5 : 4.5;
  const top = y - height;
  const pole = [batch.point(x - half, y + 8, dress.pole), batch.point(x + half, y + 8, dress.pole), batch.point(x + half, top, dress.pole), batch.point(x - half, top, dress.pole)];
  batch.quad(pole[0], pole[1], pole[2], pole[3]);
  const fly = next ? 168 : 118;
  const hoist = next ? 92 : 68;
  // A pennant with a swallow tail, lifting a little in the wind; its lower half in its own shadow.
  const a = batch.point(x + half, top + 4, dress.cloth);
  const b = batch.point(x + half + fly, top + 4 + hoist * 0.24, dress.cloth);
  const notch = batch.point(x + half + fly * 0.72, top + 4 + hoist * 0.5, dress.cloth);
  const c = batch.point(x + half + fly * 0.96, top + 4 + hoist * 0.86, dress.shade);
  const d = batch.point(x + half, top + 4 + hoist, dress.shade);
  const mid = batch.point(x + half, top + 4 + hoist * 0.5, dress.cloth);
  batch.triangle(a, b, notch);
  batch.triangle(a, notch, mid);
  batch.triangle(mid, notch, c);
  batch.triangle(mid, c, d);
}

export function markMeshes(range: Range, standing: Standing, dress: Dress): BandMarks[] {
  const byBand: string[][] = range.ridges.map(() => []);
  for (const id of Object.keys(range.places)) byBand[range.places[id].band]?.push(id);
  const bright = rgb(dress.light);
  const deep = rgb(dress.lightDeep);
  const stone = rgb(dress.stone);
  const stoneLit = rgb(dress.stoneLit);
  const cloth = { pole: rgb(dress.pole), cloth: rgb(dress.pennant), shade: rgb(dress.pennantShade) };

  return range.ridges.map((ridge, band) => {
    const batch = new Batch();
    // Light first, so that what stands on a top is drawn over it.
    for (const id of byBand[band]) if (standing.done.has(id)) sun(batch, ridge, range.places[id].column, bright, deep);
    for (const id of byBand[band]) {
      const { column } = range.places[id];
      if (standing.done.has(id)) cairn(batch, xOf(column), yOf(ridge[column]), id, stone, stoneLit);
      else if (standing.flagged.has(id) || standing.next === id) flag(batch, xOf(column), yOf(ridge[column]), standing.next === id, cloth);
    }
    return batch.make();
  });
}

export function freeMarks(marks: BandMarks[]) {
  for (const mesh of marks) mesh?.dispose();
}
