import { geoContains, geoPath } from 'd3-geo';

import { WATERS, type Water } from '@/maps/data/waters';
import type { WaterShape, WaterShapes } from '@/maps/data/waters/loadWaters';
import { containsPoint } from '@/maps/geo/bounds';
import type { LngLat } from '@/maps/geo/math';
import { project, sheetExtent, type Projection } from '@/maps/geo/projections';
import type { Box } from '@/maps/geo/view';
import { d3Projection } from '@/maps/world/shapes';

/**
 * The waters laid out on one sheet: each one's outline as path data, the box
 * it takes up, and where its name goes. Done once for a sheet (a projection),
 * a few milliseconds at a time so that the page is never kept waiting, and
 * remembered; dragging and zooming never come back here.
 */
export interface LaidWater {
  id: string;
  /** Path data; '' where the shape is off the sheet. */
  d: string;
  box: Box;
  /** Where the name is lettered: open water, far from a shore. */
  x: number;
  y: number;
  /** Drawn over the land (a lake), not under it (a sea). */
  inland: boolean;
}

export interface Laid {
  key: string;
  byId: Map<string, LaidWater>;
  /**
   * The lines cut between one sea and the next, and every lake, lagoon and
   * reservoir: each cut into the parts of the sheet they lie in, so that what
   * is off the screen when the chart is brought close costs nothing to draw.
   */
  limits: string[];
  lakes: string[];
  /**
   * The floors of the seas, to be painted dry: every water of one step down
   * and one stone in a single outline (see FLOOR). The first stone of the
   * first step is left out: it is what the whole sheet is painted before any.
   */
  floors: Floor[];
}

export interface Floor {
  step: number;
  stone: number;
  d: string;
}

/** How far down a water is cut: the oceans' shelf, the seas, then everything that opens off a sea. */
export const stepOf = (kind: string) => (kind === 'ocean' ? 0 : kind === 'sea' ? 1 : 2);

/**
 * Which of its step's two stones each water is cut from: whichever fewer of
 * the waters lying against it already have. Biggest first, so that the seas
 * settle before their bays do.
 */
export function stonesOf(waters: readonly { id: string; step: number; box: Box }[]): Map<string, number> {
  const given = new Map<string, number>();
  const done: { step: number; box: Box; stone: number }[] = [];
  const size = ({ box }: { box: Box }) => (box.x1 - box.x0) * (box.y1 - box.y0);
  for (const water of [...waters].sort((a, b) => size(b) - size(a))) {
    const count = [0, 0];
    let peers = 0;
    for (const other of done) {
      if (other.step !== water.step) continue;
      peers += 1;
      if (other.box.x0 > water.box.x1 + 1 || other.box.x1 < water.box.x0 - 1 || other.box.y0 > water.box.y1 + 1 || other.box.y1 < water.box.y0 - 1) continue;
      count[other.stone] += 1;
    }
    const stone = count[0] === count[1] ? peers % 2 : count[0] < count[1] ? 0 : 1;
    given.set(water.id, stone);
    done.push({ step: water.step, box: water.box, stone });
  }
  return given;
}

/** The sheet is cut eight by four. */
const ACROSS = 8;
const DOWN = 4;

const INLAND = new Set(['lake', 'reservoir', 'lagoon']);
/** Whether a kind of water lies on the land and not round it. */
export const isInland = (kind: string) => INLAND.has(kind);

export const sheetKey = (projection: Projection) =>
  Object.values(projection).map((value) => (typeof value === 'number' ? Math.round(value * 100) / 100 : value)).join(':');

const kept = new Map<string, Laid>();

/** How far along each side of a corner the bend starts. */
const BEND = 0.36;
const cut = (value: number) => Math.round(value * 1000) / 1000;

/**
 * A lake's outline with its corners turned. The lakes come as a few dozen
 * straight strokes each, which is plain to see once one fills the room; a
 * shore is never a ruler's edge, so each corner is drawn as a bend instead.
 * The line still passes where it did along the middle of every side.
 */
export function rounded(d: string): string {
  let out = '';
  for (const run of d.split('M')) {
    if (!run) continue;
    const closed = run.endsWith('Z');
    const points = (closed ? run.slice(0, -1) : run).split('L').map((pair) => pair.split(',').map(Number));
    // d3 says the first point again at the end of a ring.
    if (closed && points.length > 1 && points[0][0] === points[points.length - 1][0] && points[0][1] === points[points.length - 1][1]) points.pop();
    if (!closed || points.length < 4 || points.some(([x, y]) => !Number.isFinite(x) || !Number.isFinite(y))) {
      out += `M${run}`;
      continue;
    }
    const n = points.length;
    for (let at = 0; at < n; at++) {
      const [px, py] = points[(at + n - 1) % n];
      const [x, y] = points[at];
      const [nx, ny] = points[(at + 1) % n];
      const start = `${cut(x + (px - x) * BEND)},${cut(y + (py - y) * BEND)}`;
      out += `${at === 0 ? 'M' : 'L'}${start}Q${cut(x)},${cut(y)} ${cut(x + (nx - x) * BEND)},${cut(y + (ny - y) * BEND)}`;
    }
    out += 'Z';
  }
  return out;
}

export function laidFor(projection: Projection): Laid | undefined {
  return kept.get(sheetKey(projection));
}

/** Lay every water out on a sheet, in turns of a few milliseconds. Stops when `live` says so. */
export function layWaters(waters: WaterShapes, projection: Projection, live: () => boolean = () => true): Promise<Laid | null> {
  const key = sheetKey(projection);
  const known = kept.get(key);
  if (known) return Promise.resolve(known);
  // The oceans' long straight edges are bent to the sheet; nothing else needs it.
  const plain = geoPath(d3Projection(projection)).digits(2);
  const curved = geoPath(d3Projection(projection, undefined, 0.4)).digits(2);
  const fine = geoPath(d3Projection(projection)).digits(3);
  const byId = new Map<string, LaidWater>();
  const sheet = sheetExtent(projection);
  const partOf = (x: number, y: number) => {
    const across = Math.min(ACROSS - 1, Math.max(0, Math.floor(((x - sheet.x0) / (sheet.x1 - sheet.x0)) * ACROSS)));
    const down = Math.min(DOWN - 1, Math.max(0, Math.floor(((y - sheet.y0) / (sheet.y1 - sheet.y0)) * DOWN)));
    return down * ACROSS + across;
  };
  const lakes: string[] = Array.from({ length: ACROSS * DOWN }, () => '');
  const seas: { id: string; step: number; box: Box }[] = [];
  let next = 0;
  let limits: string[] | null = null;
  return new Promise((resolve) => {
    const turn = () => {
      if (!live()) {
        resolve(null);
        return;
      }
      const until = Date.now() + 6;
      while (next < waters.shapes.length && Date.now() < until) {
        const shape = waters.shapes[next++];
        const inland = isInland(shape.kind);
        const draw = shape.kind === 'ocean' ? curved : inland ? fine : plain;
        const drawn = draw(shape.feature) ?? '';
        const d = inland ? rounded(drawn) : drawn;
        const [[x0, y0], [x1, y1]] = d ? draw.bounds(shape.feature) : [[0, 0], [0, 0]];
        const at = project(projection, shape.label[0], shape.label[1]) ?? { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
        byId.set(shape.id, { id: shape.id, d, box: { x0, y0, x1, y1 }, x: at.x, y: at.y, inland });
        if (inland && d) lakes[partOf((x0 + x1) / 2, (y0 + y1) / 2)] += d;
        else if (d) seas.push({ id: shape.id, step: stepOf(shape.kind), box: { x0, y0, x1, y1 } });
      }
      if (next >= waters.shapes.length) {
        if (limits === null) {
          // Each run of line goes with the part of the sheet it starts in.
          const parts: string[] = Array.from({ length: ACROSS * DOWN }, () => '');
          for (const run of (plain(waters.limits) ?? '').split('M')) {
            if (!run) continue;
            const [x, y] = run.split(/[L,]/, 2).map(Number);
            parts[partOf(x, y)] += `M${run}`;
          }
          limits = parts.filter(Boolean);
        } else {
          const stones = stonesOf(seas);
          const floors: Floor[] = [];
          for (const { id, step } of seas) {
            const stone = stones.get(id) ?? 0;
            if (step === 0 && stone === 0) continue;
            const floor = floors.find((made) => made.step === step && made.stone === stone);
            if (floor) floor.d += byId.get(id)?.d ?? '';
            else floors.push({ step, stone, d: byId.get(id)?.d ?? '' });
          }
          floors.sort((a, b) => a.step - b.step || a.stone - b.stone);
          const laid: Laid = { key, byId, limits, lakes: lakes.filter(Boolean), floors };
          // A phone has a sheet for each way up; nobody needs more than a few.
          if (kept.size >= 3) kept.delete(kept.keys().next().value as string);
          kept.set(key, laid);
          resolve(laid);
          return;
        }
      }
      setTimeout(turn, 0);
    };
    turn();
  });
}

const RANK: Record<string, number> = { lake: 0, reservoir: 0, lagoon: 1, reef: 1, 'sound-or-fjord': 2, strait: 2, 'gulf-or-bay': 3, sea: 4, ocean: 5 };

let searchOrder: WaterShape[] | null = null;
let searchedIn: WaterShapes | null = null;

/**
 * The water under a longitude and latitude: the smallest that holds it. Asked
 * twice for a tap, with the land asked in between: first for a lake (`inland`),
 * then, if the place is not on the land at all, for a sea. (The seas' own shores
 * are rough and run under the coast; the reef lies on the Coral Sea.)
 */
export function waterAt(waters: WaterShapes, place: LngLat, inland: boolean): Water | undefined {
  if (searchedIn !== waters || !searchOrder) {
    searchedIn = waters;
    searchOrder = [...waters.shapes].sort(
      (a, b) => (RANK[a.kind] ?? 3) - (RANK[b.kind] ?? 3) || (a.areaKm2 ?? 1e12) - (b.areaKm2 ?? 1e12),
    );
  }
  const point: [number, number] = [place[0], place[1]];
  return searchOrder.find((shape) => isInland(shape.kind) === inland && containsPoint(shape.bounds, place) && geoContains(shape.feature, point));
}

/** The waters the world's map knows, by id: light enough to hold before any outline is fetched. */
export const KNOWN: ReadonlyMap<string, Water> = new Map(WATERS.map((water) => [water.id, water]));
