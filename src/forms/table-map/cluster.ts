import { scaleAt, toWorld } from './geo';
import type { LatLng } from './provider/types';

/**
 * Places too close together to tell apart at a zoom are gathered into a pile (a
 * stack of plates with a number on it). Used by all three maps, so the same
 * places pile up the same way whichever is showing.
 */
export interface Pile extends LatLng {
  /** Stable for the same members, so a pile keeps its place in the page while others change. */
  key: string;
  ids: string[];
}

/**
 * How big a place setting is drawn at a zoom, as a share of full size. From
 * across town the plates are side plates, so that more of them can stand apart;
 * from about zoom 12 they are full size.
 */
export function plateSize(zoom: number): number {
  'worklet';
  return Math.min(1, Math.max(0.7, 0.7 + (zoom - 10.4) * 0.2));
}

/** How near two plates may stand, in screen points, before they are stacked. */
export const reachAt = (zoom: number) => 38 * plateSize(pileLevel(zoom));

/** Zoom, in halves of a step: what piles are worked out for, so they do not flicker while a pinch wavers. */
export const pileLevel = (zoom: number) => Math.round(zoom * 2) / 2;

/**
 * Gather places into piles. A place joins the first pile whose middle is within
 * `reach` screen points of it; otherwise it starts one. The order given decides
 * ties, so give it a steady order. Places at the very same spot are always together.
 */
export function gather<T extends LatLng & { id: string }>(places: readonly T[], zoom: number, reach = 36): Pile[] {
  const scale = scaleAt(pileLevel(zoom));
  const piles: { x: number; y: number; sumX: number; sumY: number; lat: number; lng: number; ids: string[] }[] = [];
  for (const place of places) {
    const world = toWorld(place);
    const x = world.x * scale;
    const y = world.y * scale;
    let home = null;
    for (const pile of piles) {
      if (Math.abs(pile.x - x) <= reach && Math.abs(pile.y - y) <= reach && Math.hypot(pile.x - x, pile.y - y) <= reach) {
        home = pile;
        break;
      }
    }
    if (!home) {
      piles.push({ x, y, sumX: x, sumY: y, lat: place.lat, lng: place.lng, ids: [place.id] });
      continue;
    }
    home.ids.push(place.id);
    home.sumX += x;
    home.sumY += y;
    // The pile stands where its members are on average, but they are still
    // gathered about where it began, so a long chain cannot drag it across town.
    home.lat += (place.lat - home.lat) / home.ids.length;
    home.lng += (place.lng - home.lng) / home.ids.length;
  }
  return piles.map(({ lat, lng, ids }) => ({ key: ids.length === 1 ? ids[0] : `pile:${ids[0]}+${ids.length}`, lat, lng, ids }));
}

/** True when no zoom will ever part them: they are at the same spot, to within a few metres. */
export function inseparable(places: readonly LatLng[]): boolean {
  if (places.length < 2) return true;
  const first = places[0];
  return places.every((one) => Math.abs(one.lat - first.lat) < 0.00004 && Math.abs(one.lng - first.lng) < 0.00006);
}
