import { memo, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import type { Collection, ItemView } from '@/core';

import type { LngLat } from '../geo/math';
import { fitPlaces, fitWorld, project, type Padding, type Projection, type Size } from '../geo/projections';
import { placeOf } from '../kind';
import { buildModel } from '../model';
import { localOutlines, worldOutlines } from '../world/shapes';
import { useWorld } from '../world/useWorld';

/** The colours of a pocket map: ink on a card, and one highlighter. */
export interface PocketTint {
  sea: string;
  land: string;
  coast: string;
  border: string;
  /** What the places are marked in, and the line round them. */
  mark: string;
  edge: string;
  frame: string;
}

const CARD: PocketTint = {
  sea: '#ECE8DD',
  land: '#FFFDF8',
  coast: '#6F6A60',
  border: '#C9C3B4',
  mark: '#FFE14D',
  edge: '#1B1B1B',
  frame: '#1B1B1B',
};
const PAD: Padding = { top: 16, right: 22, bottom: 16, left: 22 };
/** Places further apart than this, in degrees, are shown on the whole world. */
const WIDE = { lng: 90, lat: 62 };

const EDGE: Padding = { top: 5, right: 5, bottom: 5, left: 5 };
/** The most a sheet of the whole world is enlarged to bring far-flung places closer. */
const CLOSEST = 3.4;

/**
 * A sheet of the world, enlarged about some places as far as keeps all of them
 * on it: a year in Mexico and in Europe shows the Atlantic, not the Pacific.
 */
function closeIn(whole: Projection, points: readonly LngLat[], size: Size): Projection {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const [lng, lat] of points) {
    const point = project(whole, lng, lat);
    if (!point) continue;
    x0 = Math.min(x0, point.x);
    x1 = Math.max(x1, point.x);
    y0 = Math.min(y0, point.y);
    y1 = Math.max(y1, point.y);
  }
  if (!Number.isFinite(x0) || whole.kind !== 'naturalEarth') return whole;
  const roomX = size.width - PAD.left - PAD.right;
  const roomY = size.height - PAD.top - PAD.bottom;
  const by = Math.max(1, Math.min(CLOSEST, roomX / Math.max(x1 - x0, 1), roomY / Math.max(y1 - y0, 1)));
  // A sheet is its scale times the unit sheet, moved: enlarge about the middle of the places.
  return {
    ...whole,
    scale: whole.scale * by,
    tx: size.width / 2 - by * ((x0 + x1) / 2 - whole.tx),
    ty: size.height / 2 - by * ((y0 + y1) / 2 - whole.ty),
  };
}

/**
 * A small map of some of a list's places: the page of a pocket atlas they fall
 * on, with each one gone over in highlighter. It draws only as much of the
 * world as holds them, so a year spent in one corner of Europe shows that
 * corner, and a year all over shows the lot.
 */
export default memo(function YearMap(props: {
  collection: Pick<Collection, 'id' | 'items'>;
  /** The things to mark. */
  items: readonly ItemView[];
  height: number;
  /** Said for it by a screen reader. */
  label: string;
  tint?: PocketTint;
}) {
  const { collection, items, height, label, tint = CARD } = props;
  const [width, setWidth] = useState(0);
  const measure = (event: LayoutChangeEvent) => setWidth(Math.round(event.nativeEvent.layout.width));
  // Read against the whole list, so that a year of one country is still a map of countries.
  const model = useMemo(() => buildModel({ id: collection.id, items: collection.items }, items), [collection.id, collection.items, items]);
  const state = useWorld(width > 0 && !model.town ? (model.kind === 'regions' ? '110m' : '50m') : null);
  const world = state.world;

  const drawn = useMemo(() => {
    if (width <= 0) return null;
    const size = { width, height };
    const points: LngLat[] = [];
    for (const item of items) {
      const at = placeOf(item, collection);
      if (at) points.push(at);
    }
    let west = Infinity;
    let east = -Infinity;
    let south = Infinity;
    let north = -Infinity;
    for (const [lng, lat] of points) {
      west = Math.min(west, lng);
      east = Math.max(east, lng);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    }
    const wide = points.length === 0 || east - west > WIDE.lng || north - south > WIDE.lat;
    const projection = wide
      ? closeIn(fitWorld(size, EDGE), points, size)
      : fitPlaces(points, size, { padding: PAD, minSpanKm: model.kind === 'regions' ? 2600 : 60 });
    const outlines = !world
      ? null
      : wide
        ? worldOutlines(world, projection)
        : localOutlines(world, projection, { x0: 0, y0: 0, x1: width, y1: height });
    let marked = '';
    if (world && outlines) {
      for (const shape of world.shapes) {
        if (shape.iso2 && model.regions.has(shape.iso2)) marked += outlines.shapes.get(shape.key) ?? '';
      }
    }
    // Pins, and the countries too small to have a shape of their own.
    const spots = model.places.flatMap(({ at }) => {
      const point = project(projection, at[0], at[1]);
      return point && point.x > 2 && point.x < width - 2 && point.y > 2 && point.y < height - 2 ? [point] : [];
    });
    return { land: outlines?.land ?? '', borders: outlines?.borders ?? '', marked, spots, areas: model.regions.size > 0 };
  }, [collection, height, items, model, width, world]);

  return (
    <View onLayout={measure} accessible accessibilityRole="image" accessibilityLabel={label} style={[styles.card, { height, backgroundColor: tint.sea, borderColor: tint.frame }]}>
      {drawn ? (
        <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          {drawn.land ? <Path d={drawn.land} fill={tint.land} stroke={tint.coast} strokeWidth={0.7} strokeLinejoin="round" /> : null}
          {drawn.borders ? <Path d={drawn.borders} fill="none" stroke={tint.border} strokeWidth={0.5} /> : null}
          {drawn.marked ? <Path d={drawn.marked} fill={tint.mark} stroke={tint.edge} strokeWidth={0.8} strokeLinejoin="round" /> : null}
          {drawn.spots.map((spot, index) => (
            <Circle key={index} cx={spot.x} cy={spot.y} r={drawn.areas ? 2.4 : 3.4} fill={tint.mark} stroke={tint.edge} strokeWidth={drawn.areas ? 0.8 : 1} />
          ))}
          {/* A map's double neatline. */}
          <Rect x={2.5} y={2.5} width={Math.max(0, width - 5)} height={Math.max(0, height - 5)} fill="none" stroke={tint.frame} strokeWidth={0.5} opacity={0.55} />
        </Svg>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  card: { overflow: 'hidden', borderWidth: 1, borderRadius: 1.5 },
});
