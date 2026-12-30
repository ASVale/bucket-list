import {
  geoAzimuthalEqualArea,
  geoContains,
  geoEquirectangular,
  geoGraticule,
  geoNaturalEarth1,
  geoPath,
  type GeoPermissibleObjects,
  type GeoProjection,
} from 'd3-geo';

import { boundsOf, boundsOverlap, containsPoint, padBounds, type GeoBounds } from '../geo/bounds';
import type { LngLat } from '../geo/math';
import { unproject, type Projection } from '../geo/projections';
import type { Box } from '../geo/view';
import type { World, WorldShape } from './loadWorld';

/**
 * Turning shapes into outlines. Everything here is done once per sheet (a
 * projection at a size) and kept: panning, zooming and spinning never come
 * back here, they only move what was drawn.
 */

/** How far from its centre an azimuthal sheet is drawn, in degrees. */
export const AZIMUTHAL_REACH = 60;

/** The `d3-geo` projection with the same numbers as one of ours. */
export function d3Projection(projection: Projection, clip?: Box, precision = 0): GeoProjection {
  const base =
    projection.kind === 'naturalEarth'
      ? geoNaturalEarth1().rotate([-projection.lng0, 0])
      : geoAzimuthalEqualArea().rotate([-projection.lng0, -projection.lat0]).clipAngle(AZIMUTHAL_REACH);
  base.scale(projection.scale).translate([projection.tx, projection.ty]);
  // The data is already dense; resampling every edge would only cost time.
  // (The frame and the graticule are long plain lines, and do need it.)
  base.precision(precision);
  if (clip) base.clipExtent([[clip.x0, clip.y0], [clip.x1, clip.y1]]);
  return base;
}

/** A plate carrée sheet `width` wide, for the globe's textures. */
export function d3Equirectangular(width: number): GeoProjection {
  return geoEquirectangular()
    .scale(width / (2 * Math.PI))
    .translate([width / 2, width / 4])
    .precision(0);
}

const signature = (projection: Projection, clip?: Box) =>
  JSON.stringify([projection, clip].map((part) => (part ? Object.values(part).map((v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v)) : null)));

export interface Outliner {
  /** SVG path data for a shape on this sheet ('' if it is off the sheet). */
  path(object: GeoPermissibleObjects): string;
}

function outliner(projection: GeoProjection, digits = 2): Outliner {
  const draw = geoPath(projection).digits(digits);
  return { path: (object) => draw(object) ?? '' };
}

// One set of outlines per world per sheet. Sheets change only when the window does.
const sheets = new WeakMap<World, Map<string, WorldOutlines>>();

export interface WorldOutlines {
  /** Path data per shape key. */
  shapes: Map<string, string>;
  borders: string;
  land: string;
  sphere: string;
  graticule: string;
}

/** Lines of latitude and longitude every 20°, stopping short of the poles. */
const GRATICULE = geoGraticule().step([20, 20]).extentMinor([[-180, -80.01], [180, 80.01]])();

function build(world: World, draw: Outliner, wanted: (shape: WorldShape) => boolean, curved: Outliner = draw): WorldOutlines {
  const shapes = new Map<string, string>();
  for (const shape of world.shapes) {
    if (!wanted(shape)) continue;
    const d = draw.path(shape.feature);
    if (d) shapes.set(shape.key, d);
  }
  return {
    shapes,
    borders: draw.path(world.borders),
    land: draw.path(world.land),
    sphere: curved.path({ type: 'Sphere' }),
    graticule: curved.path(GRATICULE),
  };
}

function remember(world: World, key: string, make: () => WorldOutlines): WorldOutlines {
  let known = sheets.get(world);
  if (!known) {
    known = new Map();
    sheets.set(world, known);
  }
  let outlines = known.get(key);
  if (!outlines) {
    outlines = make();
    // A phone has one sheet per orientation; do not hoard more than a few.
    if (known.size >= 4) known.delete(known.keys().next().value as string);
    known.set(key, outlines);
  }
  return outlines;
}

/** The whole world on a Natural Earth sheet. */
export function worldOutlines(world: World, projection: Projection): WorldOutlines {
  return remember(world, `flat${signature(projection)}`, () =>
    build(world, outliner(d3Projection(projection)), () => true, outliner(d3Projection(projection, undefined, 0.4))),
  );
}

/**
 * Lay the whole world out on a Natural Earth sheet a little at a time, a few
 * milliseconds in each turn, so that `worldOutlines` has it ready when asked.
 * For the fine shapes, which would hold a frame up for most of a second if
 * they were drawn in one go. Stops when `live` says so.
 */
export function warmWorldOutlines(world: World, projection: Projection, live: () => boolean = () => true): Promise<void> {
  const key = `flat${signature(projection)}`;
  if (sheets.get(world)?.has(key)) return Promise.resolve();
  const draw = outliner(d3Projection(projection));
  const shapes = new Map<string, string>();
  let next = 0;
  let borders: string | null = null;
  let land: string | null = null;
  return new Promise((resolve) => {
    const turn = () => {
      if (!live()) {
        resolve();
        return;
      }
      const until = Date.now() + 7;
      while (next < world.shapes.length && Date.now() < until) {
        const shape = world.shapes[next++];
        const d = draw.path(shape.feature);
        if (d) shapes.set(shape.key, d);
      }
      if (next >= world.shapes.length) {
        if (borders === null) borders = draw.path(world.borders);
        else if (land === null) land = draw.path(world.land);
        else {
          const curved = outliner(d3Projection(projection, undefined, 0.4));
          const made: WorldOutlines = { shapes, borders, land, sphere: curved.path({ type: 'Sphere' }), graticule: curved.path(GRATICULE) };
          remember(world, key, () => made);
          resolve();
          return;
        }
      }
      setTimeout(turn, 0);
    };
    turn();
  });
}

/** The whole world on a plate carrée sheet, for the globe's textures. */
export function textureOutlines(world: World, width: number): WorldOutlines {
  return remember(world, `tex${width}`, () => build(world, outliner(d3Equirectangular(width), 1), () => true));
}

/** The longitudes and latitudes a box of a sheet covers. */
export function geoBoundsOfBox(projection: Projection, box: Box): GeoBounds | null {
  const corners: LngLat[] = [];
  for (let i = 0; i <= 4; i++) {
    for (let j = 0; j <= 4; j++) {
      const place = unproject(
        projection,
        box.x0 + ((box.x1 - box.x0) * i) / 4,
        box.y0 + ((box.y1 - box.y0) * j) / 4,
      );
      if (place) corners.push(place);
    }
  }
  return boundsOf(corners);
}

/**
 * The part of the world around some places: only the shapes that reach into
 * `clip` are drawn, and they are cut off at its edge.
 */
export function localOutlines(world: World, projection: Projection, clip: Box): WorldOutlines {
  return remember(world, `local${signature(projection, clip)}`, () => {
    const covered = geoBoundsOfBox(projection, clip);
    const reach = covered ? padBounds(covered, 50) : null;
    return build(
      world,
      outliner(d3Projection(projection, clip)),
      (shape) => !reach || boundsOverlap(reach, shape.bounds),
    );
  });
}

/** The shape under a longitude and latitude, if any. */
export function shapeAt(world: World, place: LngLat): WorldShape | undefined {
  const point: [number, number] = [place[0], place[1]];
  return world.shapes.find(
    (shape) => containsPoint(shape.bounds, place) && geoContains(shape.feature, point),
  );
}
