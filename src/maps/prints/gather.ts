import type { ItemPicture, ItemView } from '@/core';

import { clusterPoints } from '../geo/cluster';

/** Somewhere on the sheet with photographs of it. */
export interface PrintPlace {
  id: string;
  x: number;
  y: number;
  /** Newest first. */
  pictures: ItemPicture[];
}

/** One print, or several gathered because they would lie on top of each other. */
export interface PrintPile {
  key: string;
  x: number;
  y: number;
  /** The places in it, the one whose print is on top first. */
  ids: string[];
  /** The few that are drawn, the top one first. */
  shown: ItemPicture[];
  /** Every picture in it. */
  count: number;
}

/** How many prints of a pile are drawn; the rest are a number on its corner. */
export const PILE_SHOWS = 3;

/**
 * A thing's own pictures: the one printed on it and one from each time
 * somebody went back, the newest first.
 */
export function printsOf(item: Pick<ItemView, 'picture' | 'visits'>): ItemPicture[] {
  const out: ItemPicture[] = [];
  const seen = new Set<string>();
  const add = (picture: ItemPicture | undefined) => {
    if (!picture || seen.has(picture.id)) return;
    seen.add(picture.id);
    out.push(picture);
  };
  for (const visit of [...(item.visits ?? [])].reverse()) add(visit.picture);
  add(item.picture);
  return out;
}

/**
 * Which prints lie on the map at a zoom. Places closer together than a print
 * is wide become one pile; a place with several pictures is a pile by itself.
 *
 * @param scale screen points per map unit
 * @param reach places closer than this many screen points share a pile
 * @param first an id whose print stays on top of its pile (the place chosen)
 */
export function gatherPrints(places: readonly PrintPlace[], scale: number, reach: number, first?: string | null): PrintPile[] {
  const ordered = first ? [...places].sort((a, b) => Number(b.id === first) - Number(a.id === first)) : places;
  const byId = new Map(places.map((place) => [place.id, place]));
  return clusterPoints(ordered, scale, reach).map((cluster) => {
    const members = cluster.ids.map((id) => byId.get(id)).filter((place): place is PrintPlace => !!place);
    // One from each place before a second from any, so a pile shows where it has been.
    const shown: ItemPicture[] = [];
    for (let turn = 0; shown.length < PILE_SHOWS; turn++) {
      const before = shown.length;
      for (const member of members) {
        if (member.pictures[turn] && shown.length < PILE_SHOWS) shown.push(member.pictures[turn]);
      }
      if (shown.length === before) break;
    }
    return {
      key: cluster.key,
      // A pile hangs where its top print was taken, not somewhere between.
      x: members.length > 0 ? members[0].x : cluster.x,
      y: members.length > 0 ? members[0].y : cluster.y,
      ids: cluster.ids,
      shown,
      count: members.reduce((sum, member) => sum + member.pictures.length, 0),
    };
  });
}

/** The side of a print on the map, in points: a little larger the closer the map is. */
export function printSize(level: number): number {
  return Math.round(Math.max(38, Math.min(60, 38 + level * 1.7)));
}
