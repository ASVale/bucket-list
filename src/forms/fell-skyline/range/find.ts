import { hidden, project, FRONT, type Eye } from './eye';
import { acrossOf, depthOf, type Range } from './model';

/** The room the picture has. */
interface Room {
  width: number;
  height: number;
  focal: number;
}

/**
 * The top a finger meant, or null when it came down on nothing in particular.
 *
 * Two tops can stand one behind the other on the same ridge (Pavey Ark and
 * Pike of Stickle, seen from the east), and no finger can tell them apart. So
 * a press on the one that is already `chosen` gives the other.
 */
export function topUnder(
  range: Range,
  eye: Eye,
  room: Room,
  px: number,
  py: number,
  reach = 40,
  chosen: string | null = null,
): string | null {
  const near: { id: string; away: number }[] = [];
  for (const id of Object.keys(range.places)) {
    const place = range.places[id];
    const spot = project(eye, room.focal, room.width, acrossOf(place.column), depthOf(place.band), place.heightM);
    if (spot.shown < 0.3) continue;
    const dx = px - spot.x;
    const dy = py - spot.y;
    // People press the hill, not the air above it: under the top counts for less.
    const away = Math.hypot(dx, dy > 0 ? dy * 0.5 : dy * 1.3);
    if (away >= reach) continue;
    if (hidden(range, eye, room.focal, room.width, place.band, spot)) continue;
    near.push({ id, away });
  }
  if (near.length === 0) return null;
  near.sort((a, b) => a.away - b.away);
  const together = near.filter((one) => one.away - near[0].away < 7);
  const at = together.findIndex((one) => one.id === chosen);
  return together[(at + 1) % together.length].id;
}

export interface Named {
  id: string;
  across: number;
  depth: number;
  heightM: number;
  /** How far above the top its name is written, in pixels: staggered so that neighbours clear each other. */
  lift: number;
}

interface Wanted {
  /** How wide each name will be, in pixels. */
  widthOf(id: string): number;
  /** And how tall. */
  tall?: number;
  /** Always named when it can be seen. */
  must?: string | null;
  /** Named before others of the same standing. */
  favoured?: ReadonlySet<string>;
  /** The part of the page names may be written in. */
  top: number;
  bottom: number;
  /** Where something else stands over the picture's right-hand side: no names beyond it. */
  right?: number;
  /** Something stands over this part of the picture (a card): no names on it, nor for tops under it. */
  clear?: { x0: number; x1: number; y0: number; y1: number } | null;
  most: number;
}

/**
 * Which tops are named just now: the nearest great ones, as many as there is
 * room for without one name running into another.
 */
export function namesInView(range: Range, eye: Eye, room: Room, wanted: Wanted): Named[] {
  const { tall = 30 } = wanted;
  const seen: { id: string; x: number; y: number; weight: number; place: Range['places'][string] }[] = [];
  for (const id of Object.keys(range.places)) {
    const place = range.places[id];
    const depth = depthOf(place.band);
    const ahead = depth - eye.z;
    if (ahead < FRONT - 900 || ahead > FRONT + 21000) continue;
    const spot = project(eye, room.focal, room.width, acrossOf(place.column), depth, place.heightM);
    if (spot.x < 26 || spot.x > (wanted.right ?? room.width) - 26 || spot.y < wanted.top + tall || spot.y > wanted.bottom) continue;
    const under = wanted.clear;
    if (under && id !== wanted.must && spot.x > under.x0 && spot.x < under.x1 && spot.y > under.y0 && spot.y < under.y1) continue;
    if (hidden(range, eye, room.focal, room.width, place.band, spot, 1)) continue;
    const nearness = Math.min(1, (FRONT * 1.25) / ahead);
    const weight =
      (id === wanted.must ? 10 : 0) + (wanted.favoured?.has(id) ? 0.22 : 0) + (place.heightM / 1000) * 0.9 + nearness * 0.75;
    seen.push({ id, x: spot.x, y: spot.y, weight, place });
  }
  seen.sort((a, b) => b.weight - a.weight);

  const taken: { x0: number; x1: number; y0: number; y1: number }[] = wanted.clear ? [wanted.clear] : [];
  const out: Named[] = [];
  for (const one of seen) {
    if (out.length >= wanted.most) break;
    const half = wanted.widthOf(one.id) / 2 + 5;
    let placed: number | null = null;
    // The one with a ring round it and perhaps a flag on it has its name clear of both.
    for (const lift of one.id === wanted.must ? [36, 54, 20] : [18, 34, 52]) {
      const box = { x0: one.x - half, x1: one.x + half, y0: one.y - lift - tall, y1: one.y - lift + 4 };
      if (box.y0 < wanted.top) continue;
      // Neither the name nor the line down to its top may run through anybody else's.
      const leader = { x0: one.x - 3, x1: one.x + 3, y0: one.y - lift, y1: one.y };
      const crosses = (mine: typeof box) => taken.some((other) => mine.x0 < other.x1 && mine.x1 > other.x0 && mine.y0 < other.y1 && mine.y1 > other.y0);
      if (crosses(box) || crosses(leader)) continue;
      taken.push(box, leader);
      placed = lift;
      break;
    }
    if (placed === null) continue;
    out.push({ id: one.id, across: acrossOf(one.place.column), depth: depthOf(one.place.band), heightM: one.place.heightM, lift: placed });
  }
  return out;
}

/** The group (the book, the region) most of what is in front of the eye belongs to. */
export function groupAhead(range: Range, eye: Eye, room: Room, groupOf: (id: string) => string | undefined): string | undefined {
  const votes = new Map<string, number>();
  for (const id of Object.keys(range.places)) {
    const place = range.places[id];
    const ahead = depthOf(place.band) - eye.z;
    if (ahead < FRONT - 900 || ahead > FRONT + 9000) continue;
    const spot = project(eye, room.focal, room.width, acrossOf(place.column), depthOf(place.band), place.heightM);
    if (spot.x < 0 || spot.x > room.width) continue;
    const group = groupOf(id);
    if (!group) continue;
    const middle = 1 - Math.abs(spot.x - room.width / 2) / room.width;
    votes.set(group, (votes.get(group) ?? 0) + middle * (FRONT / ahead));
  }
  let best: string | undefined;
  let most = 0;
  for (const [group, count] of votes) {
    if (count > most) {
      most = count;
      best = group;
    }
  }
  return best;
}

/** How the page will be composed when the eye gets there. */
interface Sight extends Room {
  horizon: number;
  drop: number;
  /** The lowest on the page that the top may come to rest: something stands over the picture under this. */
  foot?: number;
}

/**
 * Where to put the eye to look at one top: in front of it, with its ridge the
 * nearest drawn whole. A low top behind a high one (Seathwaite Fell behind
 * Great End, from the south) cannot be seen from there, so for those the eye
 * goes on until the ridge in the way is passing underneath it. And a low top
 * seen through a long lens sinks down the page, so the lens is widened until
 * it is clear of whatever stands over the foot of the picture.
 */
export function viewOf(range: Range, id: string, zoom = 1.5, sight?: Sight): { x: number; z: number; zoom: number } | null {
  const place = range.places[id];
  if (!place) return null;
  const x = acrossOf(place.column);
  const depth = depthOf(place.band);
  let z = depth - FRONT - 500;
  if (!sight) return { x, z, zoom };
  const from = (lens: number) => {
    const eye = { x, z, zoom: lens, horizon: sight.horizon, drop: sight.drop };
    return { eye, spot: project(eye, sight.focal, sight.width, x, depth, place.heightM) };
  };
  const first = from(zoom);
  const behind = hidden(range, first.eye, sight.focal, sight.width, place.band, first.spot, 0);
  if (behind) z = depth - FRONT + 400;
  let lens = zoom;
  while (sight.foot !== undefined && lens > 1 && from(lens).spot.y > sight.foot) lens = Math.max(1, lens - 0.1);
  // The very lowest (Castle Crag, 290 m) want the eye a little further off as well.
  for (let back = 0; back < 4 && !behind && sight.foot !== undefined && from(lens).spot.y > sight.foot; back++) z -= 500;
  return { x, z, zoom: lens };
}

/** Where to put the eye to look at a group of them: over their middle, back far enough for their nearest. */
export function viewOfGroup(range: Range, ids: readonly string[]): { x: number; z: number; zoom: number } | null {
  const places = ids.map((id) => range.places[id]).filter(Boolean);
  if (places.length === 0) return null;
  const columns = places.map((place) => place.column).sort((a, b) => a - b);
  const bands = places.map((place) => place.band).sort((a, b) => a - b);
  // The middle of them, and the nearest that is not a straggler.
  const middle = columns[columns.length >> 1];
  const front = bands[Math.floor(bands.length * 0.15)];
  return { x: acrossOf(middle), z: depthOf(front) - FRONT - 900, zoom: 1.15 };
}
