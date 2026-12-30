import { gather, inseparable, reachAt } from './cluster';
import { fit, toWorld, type Size } from './geo';
import type { Camera, Covered, LatLng } from './provider/types';

type Place = LatLng & { id: string };

interface Options {
  covered?: Covered;
  margin?: number;
  /** One place alone, or a handful in one street, is shown no closer than this. */
  closest?: number;
  /** How near two plates may stand before they are stacked, in screen points, at a zoom. */
  reach?(zoom: number): number;
}

/**
 * What a view of some places is worth: a plate standing on its own counts one,
 * a plate in a stack of two or three counts half, and every plate buried in a
 * bigger stack counts against it. Places at the very same spot are one plate
 * whatever the zoom, so they count as standing alone.
 */
export function worth(places: readonly Place[], zoom: number, reach: number): number {
  const byId = new Map(places.map((place) => [place.id, place]));
  let score = 0;
  for (const pile of gather(places, zoom, reach)) {
    const size = pile.ids.length;
    if (size === 1 || inseparable(pile.ids.flatMap((id) => byId.get(id) ?? []))) score += 1;
    else if (size <= 3) score += size / 2;
    else score -= size;
  }
  return score;
}

/** However crowded, the first sight keeps at least this share of the places in it (and never fewer than four). */
const KEEP = 0.4;

export interface Opening {
  camera: Camera;
  /** The places the view was laid out round. */
  places: readonly Place[];
}

/**
 * Where a map opens: on the places themselves, laid out so they can be told
 * apart. Of the views that hold the middle of the crowd, it takes the one worth
 * most: all of the places when the list is spread out, and where most of them
 * are when it is not (a list with one place in Southall and nine round Soho
 * opens on Soho, not on a stack of nine). A place left out of the first sight is
 * still on the map, a drag away, and still on the menu.
 */
export function openOn(places: readonly Place[], size: Size, options: Options = {}): Opening | null {
  const { covered, margin = 34, closest = 13.4, reach = reachAt } = options;
  const whole = fit(places, size, { covered, margin, closest });
  if (!whole) return null;
  if (places.length < 5) return { camera: whole, places };

  // The middle of the crowd, not of the map: half the places are either side of it each way.
  const world = places.map((place) => ({ place, at: toWorld(place) }));
  const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const [mx, my] = [middle(world.map(({ at }) => at.x)), middle(world.map(({ at }) => at.y))];
  const nearestFirst = world
    .map(({ place, at }) => ({ place, away: Math.hypot(at.x - mx, at.y - my) }))
    .sort((a, b) => a.away - b.away)
    .map(({ place }) => place);

  const least = Math.max(4, Math.ceil(places.length * KEEP));
  const step = Math.max(1, Math.floor(places.length / 40));
  let best: Opening & { worth: number } = { camera: whole, places, worth: worth(places, whole.zoom, reach(whole.zoom)) };
  // Wider views are tried first, and a closer one has to be worth more to be taken instead.
  for (let keep = places.length - step; keep >= least; keep -= step) {
    const kept = nearestFirst.slice(0, keep);
    const camera = fit(kept, size, { covered, margin, closest });
    if (!camera) continue;
    const value = worth(kept, camera.zoom, reach(camera.zoom));
    if (value > best.worth) best = { camera, places: kept, worth: value };
  }
  return { camera: best.camera, places: best.places };
}
