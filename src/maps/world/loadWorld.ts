import { geoBounds } from 'd3-geo';
import type { Feature, MultiLineString, MultiPolygon, Polygon } from 'geojson';
import { feature as toFeature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';

import type { GeoBounds } from '../geo/bounds';
import { iso2ForShape } from '../geo/iso';

/**
 * The shape data: Natural Earth countries from `world-atlas` (public domain).
 * - `110m` (1:110 million, 177 shapes, about 8,000 points) for the world.
 * - `50m` (1:50 million, 241 shapes, about 80,000 points) for maps of a
 *   country or a continent, where the coast needs to look like the coast.
 *
 * Both are loaded with a dynamic `import()` and read once. (This file and the
 * rest of the drawing code are themselves behind the route's lazy import, so
 * none of it is touched until a map is opened.)
 */
export type Detail = '110m' | '50m';

export interface WorldShape {
  /** Unique within a world: the shape's position in the data. */
  key: string;
  /** Natural Earth's name for it ("United Kingdom", "Dem. Rep. Congo"). */
  name: string;
  /** The listed country this land belongs to; undefined for Antarctica and the like. */
  iso2?: string;
  feature: Feature<Polygon | MultiPolygon>;
  bounds: GeoBounds;
}

export interface World {
  detail: Detail;
  shapes: WorldShape[];
  /** Every border between two countries, each drawn once. */
  borders: MultiLineString;
  /** All land as one shape, for coasts. */
  land: Feature<Polygon | MultiPolygon>;
}

const cache = new Map<Detail, Promise<World>>();

export function loadWorld(detail: Detail): Promise<World> {
  let pending = cache.get(detail);
  if (!pending) {
    pending = build(detail);
    // A failed load (a dropped connection to the dev server) can be retried.
    pending.catch(() => cache.delete(detail));
    cache.set(detail, pending);
  }
  return pending;
}

function unwrap<T>(module: T | { default: T }): T {
  return module && typeof module === 'object' && 'default' in module
    ? (module as { default: T }).default
    : (module as T);
}

async function build(detail: Detail): Promise<World> {
  const atlas =
    detail === '110m'
      ? await import('world-atlas/countries-110m.json')
      : await import('world-atlas/countries-50m.json');
  const topology = unwrap<Topology>(atlas);
  const countries = topology.objects.countries as GeometryCollection<{ name: string }>;

  const collection = toFeature(topology, countries);
  const shapes: WorldShape[] = collection.features.map((feature, index) => {
    const name = feature.properties?.name ?? '';
    const [[west, south], [east, north]] = geoBounds(feature);
    return {
      key: `${detail}-${index}`,
      name,
      iso2: iso2ForShape(feature.id, name),
      feature: feature as Feature<Polygon | MultiPolygon>,
      bounds: { west, south, east, north },
    };
  });

  return {
    detail,
    shapes,
    borders: mesh(topology, countries, (a, b) => a !== b),
    land: toFeature(topology, topology.objects.land) as Feature<Polygon | MultiPolygon>,
  };
}
