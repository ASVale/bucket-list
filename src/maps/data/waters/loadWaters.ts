import type { Feature, MultiLineString, MultiPolygon, Polygon } from 'geojson';
import { feature as toFeature, mesh } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';

import { WATERS, type Water } from './index';

/**
 * The outlines of the waters: Natural Earth (public domain), thinned and
 * packed by `scripts/waters/build.mjs`. Read once, with a dynamic `import()`,
 * and only when a map asks for them.
 *
 * They are wound for `d3-geo` and may cross the antimeridian or hold a pole,
 * like the land in `../../world`. Draw the seas, then the land, then lakes,
 * lagoons and reservoirs. The seas' shores are rougher than the land's coasts,
 * and islands under a few thousand km² are not cut out of them.
 */
export interface WaterShape extends Water {
  feature: Feature<Polygon | MultiPolygon>;
}

export interface WaterShapes {
  /** In the order to draw them: the Great Barrier Reef lies on top of the Coral Sea; no others overlap. */
  shapes: WaterShape[];
  byId: ReadonlyMap<string, WaterShape>;
  /**
   * Where one sea stops and the next begins: every line two of them share,
   * once each, and none of their shores. For the pecked lines of a chart.
   */
  limits: MultiLineString;
  /**
   * The same lines, but only those with one of the given waters on one side
   * and a water that is not among them on the other: where a tide would stop.
   */
  between(ids: ReadonlySet<string>): MultiLineString;
}

let pending: Promise<WaterShapes> | null = null;

export function loadWaters(): Promise<WaterShapes> {
  if (!pending) {
    pending = build();
    // A failed load (a dropped connection to the dev server) can be retried.
    pending.catch(() => { pending = null; });
  }
  return pending;
}

function unwrap(module: unknown): Topology {
  return (module && typeof module === 'object' && 'default' in module ? module.default : module) as Topology;
}

async function build(): Promise<WaterShapes> {
  return readWaters(await Promise.all([import('./seas.topo.json'), import('./lakes.topo.json')]));
}

/** The files, unpacked. Apart from `loadWaters` because Jest cannot run `import()`. */
export function readWaters(files: unknown[]): WaterShapes {
  const topologies = files.map(unwrap);
  const lines = topologies.flatMap(
    (topology) => mesh(topology, topology.objects.waters as GeometryCollection, (a, b) => a !== b).coordinates,
  );
  const features = new Map(
    topologies.flatMap((topology) =>
      toFeature(topology, topology.objects.waters as GeometryCollection).features.map(
        (feature) => [String(feature.id), feature as Feature<Polygon | MultiPolygon>] as const,
      ),
    ),
  );
  const shapes = WATERS.flatMap((water) => {
    const feature = features.get(water.id);
    return feature ? [{ ...water, feature }] : [];
  });
  const between = (ids: ReadonlySet<string>): MultiLineString => ({
    type: 'MultiLineString',
    coordinates:
      ids.size === 0
        ? []
        : topologies.flatMap(
            (topology) =>
              mesh(topology, topology.objects.waters as GeometryCollection, (a, b) => a !== b && ids.has(String(a.id)) !== ids.has(String(b.id))).coordinates,
          ),
  });
  return { shapes, byId: new Map(shapes.map((shape) => [shape.id, shape])), limits: { type: 'MultiLineString', coordinates: lines }, between };
}
