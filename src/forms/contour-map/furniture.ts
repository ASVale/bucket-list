import { Skia, type SkPath } from '@shopify/react-native-skia';

import type { Layout } from './layout';
import { groundOf, spotOf, UNITS_KM } from './place';

interface Point {
  x: number;
  y: number;
}

/** Printed round the map: the border with its degrees, the graticule, the names of the seas. In sheet points. */
export interface Furniture {
  sheet: SkPath;
  water: SkPath;
  rules: SkPath;
  ladder: SkPath;
  graticule: SkPath;
  degrees: { text: string; x: number; y: number }[];
  /** Lettered along a curve: from, bending towards, to. */
  seas: { text: string; way: [Point, Point, Point]; size: number }[];
  folds: { light: SkPath; dark: SkPath; worn: { x: number; y: number }[] };
}

export const STRIP = 7;
const make = (d: string) => Skia.Path.MakeFromSVGString(d)!;
const box = (x0: number, y0: number, x1: number, y1: number) => `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;

/** Names, where they go [lat, lng] from and to, how much they sag, and the narrowest sheet they fit on, in km. */
const SEAS: [text: string, from: [number, number], to: [number, number], sag: number, size: number][] = [
  ['North Sea', [55.52, -0.25], [55.4, 1.8], -5, 13],
  ['Irish Sea', [53.72, -5.55], [53.8, -3.75], 4, 11],
  ['Celtic Sea', [50.62, -7.75], [51.0, -5.9], -4, 11],
  ['English Channel', [49.46, -5.5], [49.5, -2.75], 2, 10.5],
  ['Atlantic Ocean', [56.05, -10.4], [58.6, -9.2], -6, 12],
];

/** Where along a line between two points something passes a value. The two ends are on either side of it. */
function crossing(value: number, at: (t: number) => number): number | null {
  let [low, high] = [0, 1];
  const rising = at(1) > at(0);
  if ((value - at(0)) * (value - at(1)) > 0) return null;
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    if (at(middle) < value === rising) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

export function furnish({ frame, s, origin, map, scaleBar }: Layout): Furniture {
  const ground = (x: number, y: number) => groundOf((x - origin.x) / s, (y - origin.y) / s);
  const point = (lat: number, lng: number) => {
    const { x, y } = spotOf(lat, lng);
    return { x: origin.x + x * s, y: origin.y + y * s };
  };
  const inner = { x0: frame.x0 + STRIP, y0: frame.y0 + STRIP, x1: frame.x1 - STRIP, y1: frame.y1 - STRIP };
  const [w, h] = [inner.x1 - inner.x0, inner.y1 - inner.y0];

  // The ladder round the edge: dark and light by turns, each half a degree.
  let ladder = '';
  const degrees: Furniture['degrees'] = [];
  const sides = [
    { of: 'lng' as const, x: (t: number) => inner.x0 + w * t, y: () => inner.y0, flat: true, out: -1 },
    { of: 'lng' as const, x: (t: number) => inner.x0 + w * t, y: () => inner.y1, flat: true, out: 1 },
    { of: 'lat' as const, x: () => inner.x0, y: (t: number) => inner.y0 + h * t, flat: false, out: -1 },
    { of: 'lat' as const, x: () => inner.x1, y: (t: number) => inner.y0 + h * t, flat: false, out: 1 },
  ];
  sides.forEach(({ of, x, y, flat, out }, side) => {
    const at = (t: number) => ground(x(t), y(t))[of];
    const [low, high] = [Math.min(at(0), at(1)), Math.max(at(0), at(1))];
    for (let half = Math.floor(low * 2); half <= high * 2; half++) {
      const from = crossing(half / 2, at);
      const to = crossing((half + 1) / 2, at);
      if (Math.abs(half) % 2 === 0) {
        const [a, b] = [from ?? (at(0) < at(1) ? 0 : 1), to ?? (at(0) < at(1) ? 1 : 0)];
        const [deep, wide] = [STRIP * 0.5, STRIP * 0.5];
        ladder += flat
          ? box(Math.min(x(a), x(b)), out < 0 ? inner.y0 - deep : inner.y1, Math.max(x(a), x(b)), out < 0 ? inner.y0 : inner.y1 + deep)
          : box(out < 0 ? inner.x0 - wide : inner.x1, Math.min(y(a), y(b)), out < 0 ? inner.x0 : inner.x1 + wide, Math.max(y(a), y(b)));
      }
      const degree = half / 2;
      if (from !== null && Number.isInteger(degree) && degree % 2 === 0 && from > 0.04 && from < 0.96 && side !== 1 && side !== 3) {
        degrees.push(flat ? { text: `${Math.abs(degree)}°`, x: x(from) + 2, y: inner.y0 + 8 } : { text: `${degree}°`, x: inner.x0 + 2.5, y: y(from) - 2 });
      }
    }
  });

  let graticule = '';
  for (let lat = 48; lat <= 62; lat += 2) {
    for (let lng = -14; lng <= 8; lng += 1) {
      const { x, y } = point(lat, lng);
      graticule += `${lng === -14 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
  }
  for (let lng = -14; lng <= 8; lng += 2) {
    for (let lat = 48; lat <= 62; lat += 1) {
      const { x, y } = point(lat, lng);
      graticule += `${lat === 48 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
  }

  const print = Math.max(0.55, Math.min(1.5, (s * UNITS_KM) / 0.54));
  const seas = SEAS.flatMap(([text, from, to, sag, size]) => {
    const [a, b] = [point(...from), point(...to)];
    if (Math.min(a.x, b.x) < inner.x0 + 4 || Math.max(a.x, b.x) > inner.x1 - 2) return [];
    if (scaleBar && b.x > scaleBar.x && a.y < scaleBar.y + 22 && a.y > scaleBar.y - 22) return [];
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + sag * 2 * print };
    return [{ text, size: size * print, way: [a, middle, b] as [Point, Point, Point] }];
  });

  // Folded in four across and in half down, for years, in a coat pocket.
  const across = [0.26, 0.51, 0.755].map((t) => map.h * t);
  const down = [map.w * 0.505];
  const lines = (shift: number) =>
    [...across.map((y) => `M0 ${y + shift}H${map.w}`), ...down.map((x) => `M${x + shift} 0V${map.h}`)].join('');

  return {
    sheet: make(box(0, 0, map.w, map.h)),
    water: make(box(inner.x0, inner.y0, inner.x1, inner.y1)),
    rules: make(box(frame.x0, frame.y0, frame.x1, frame.y1) + box(inner.x0, inner.y0, inner.x1, inner.y1) + box(inner.x0 - STRIP / 2, inner.y0 - STRIP / 2, inner.x1 + STRIP / 2, inner.y1 + STRIP / 2)),
    ladder: make(ladder || 'M0 0'),
    graticule: make(graticule),
    degrees, seas,
    folds: { light: make(lines(-0.6)), dark: make(lines(0.6)), worn: across.flatMap((y) => down.map((x) => ({ x, y }))) },
  };
}
