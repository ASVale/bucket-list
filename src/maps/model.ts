import type { Collection, ItemView } from '@/core';

import { isCityScale, isWorldScale } from './geo/bounds';
import { isDotCountry, numericFor } from './geo/iso';
import type { LngLat } from './geo/math';
import { mapKindOf, placeOf, regionOf, type MapKind } from './kind';

export type Filter = 'all' | 'done' | 'todo';

/** An item with a point on the map. */
export interface Place {
  item: ItemView;
  at: LngLat;
}

/**
 * A list read as a map: which items are areas, which are points, and which
 * cannot be shown at all (those are listed beneath the map, never dropped).
 */
export interface MapModel {
  kind: MapKind;
  /** Pins. On a map of regions these are the countries too small to have a shape. */
  places: Place[];
  /** Regions with a shape, by ISO alpha-2 code. */
  regions: Map<string, ItemView>;
  /** Items with nowhere to draw them. */
  offMap: ItemView[];
  /** Pins close enough together to be one town: the map draws its own ground. */
  town: boolean;
  /** Pins so far apart that only the whole world will hold them. */
  worldwide: boolean;
}

export function buildModel(collection: Pick<Collection, 'id' | 'items'>, items: readonly ItemView[]): MapModel {
  const kind = mapKindOf({ id: collection.id, items: items as ItemView[] });
  const places: Place[] = [];
  const regions = new Map<string, ItemView>();
  const offMap: ItemView[] = [];

  for (const item of items) {
    const at = placeOf(item, collection);
    if (kind === 'regions') {
      const iso2 = regionOf(item);
      if (iso2 && numericFor(iso2) && !isDotCountry(iso2)) regions.set(iso2, item);
      else if (at) places.push({ item, at });
      else offMap.push(item);
    } else if (at) {
      places.push({ item, at });
    } else {
      offMap.push(item);
    }
  }

  const points = places.map((place) => place.at);
  return {
    kind,
    places,
    regions,
    offMap,
    town: kind === 'pins' && isCityScale(points),
    worldwide: kind === 'pins' && isWorldScale(points),
  };
}

export function passes(filter: Filter, item: ItemView): boolean {
  return filter === 'all' || item.status === filter;
}
