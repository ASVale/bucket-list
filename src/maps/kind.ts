import type { Collection, Item } from '@/core';

import { GROUND_COORDS } from './data/groundCoords';
import { isIso2 } from './geo/iso';
import { isLngLat, type LngLat } from './geo/math';

/**
 * What sort of map a list gets, decided from its items alone:
 * - `regions`: the items are areas that fill in (countries, by `facts.iso2`);
 * - `pins`: the items are points (`lat` / `lng`);
 * - `none`: nothing in the list has a place, so there is no map.
 *
 * This file is deliberately light (no shapes, no drawing code) so a list
 * screen can ask "does this list have a map?" without loading the map.
 */
export type MapKind = 'regions' | 'pins' | 'none';

/** Where an item is, as [lng, lat], or null if it has no place. */
export function placeOf(item: Item, collection?: Pick<Collection, 'id'>): LngLat | null {
  if (isLngLat(item.lng, item.lat)) return [item.lng as number, item.lat as number];
  if (collection?.id === 'grounds') {
    const known = GROUND_COORDS[item.id];
    if (known) return [known[1], known[0]];
  }
  return null;
}

export function regionOf(item: Item): string | null {
  const iso2 = item.facts?.iso2;
  return isIso2(iso2) ? iso2.trim().toUpperCase() : null;
}

export function mapKindOf(collection: Pick<Collection, 'id' | 'items'>, extra: readonly Item[] = []): MapKind {
  const items = extra.length > 0 ? [...collection.items, ...extra] : collection.items;
  let regions = 0;
  let pins = 0;
  for (const item of items) {
    if (regionOf(item)) regions++;
    if (placeOf(item, collection)) pins++;
  }
  // A list is a list of regions when most of it is; a stray country code on a
  // list of places does not turn it into a world map.
  if (regions > 0 && regions * 2 >= items.length) return 'regions';
  if (pins > 0) return 'pins';
  return 'none';
}

/** True when the list has a map worth offering a way to. */
export function hasMap(collection: Pick<Collection, 'id' | 'items'>): boolean {
  return mapKindOf(collection) !== 'none';
}
