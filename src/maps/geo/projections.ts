import { centreOf } from './bounds';
import { clamp, DEG, EARTH_RADIUS_M, RAD, wrapLng, type LngLat, type Point } from './math';

/**
 * The two flat projections the maps use, as plain numbers so they can be
 * tested, cached and handed to worklets. `d3-geo` draws the shapes with the
 * same parameters (see world/shapes.ts); the formulas here match its
 * `geoAzimuthalEqualArea` and `geoNaturalEarth1` exactly.
 *
 * - azimuthal: Lambert azimuthal equal-area centred on the places. Right for
 *   anything from one town to a continent: shapes near the centre are true.
 * - naturalEarth: the whole world on one sheet.
 */
export type Projection =
  | { kind: 'azimuthal'; lng0: number; lat0: number; scale: number; tx: number; ty: number }
  | { kind: 'naturalEarth'; lng0: number; scale: number; tx: number; ty: number };

export interface Size {
  width: number;
  height: number;
}

export interface Padding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const NO_PADDING: Padding = { top: 0, right: 0, bottom: 0, left: 0 };

function naturalEarthRaw(lambda: number, phi: number): [number, number] {
  const phi2 = phi * phi;
  const phi4 = phi2 * phi2;
  return [
    lambda *
      (0.8707 - 0.131979 * phi2 + phi4 * (-0.013791 + phi4 * (0.003971 * phi2 - 0.001529 * phi4))),
    phi * (1.007226 + phi2 * (0.015085 + phi4 * (-0.044475 + 0.028874 * phi2 - 0.005916 * phi4))),
  ];
}

function naturalEarthInvert(x: number, y: number): [number, number] {
  let phi = y;
  let i = 25;
  let delta: number;
  do {
    const phi2 = phi * phi;
    const phi4 = phi2 * phi2;
    delta =
      (phi * (1.007226 + phi2 * (0.015085 + phi4 * (-0.044475 + 0.028874 * phi2 - 0.005916 * phi4))) -
        y) /
      (1.007226 +
        phi2 * (0.015085 * 3 + phi4 * (-0.044475 * 7 + 0.028874 * 9 * phi2 - 0.005916 * 11 * phi4)));
    phi -= delta;
  } while (Math.abs(delta) > 1e-6 && --i > 0);
  const phi2 = phi * phi;
  return [
    x /
      (0.8707 +
        phi2 * (-0.131979 + phi2 * (-0.013791 + phi2 * phi2 * phi2 * (0.003971 - 0.001529 * phi2)))),
    phi,
  ];
}

/** Half-width and half-height of the Natural Earth sheet at scale 1. */
export const NATURAL_EARTH_HALF = {
  x: naturalEarthRaw(Math.PI, 0)[0],
  y: naturalEarthRaw(0, Math.PI / 2)[1],
};

function azimuthalRaw(lambda: number, phi: number, phi0: number): [number, number] | null {
  const cosPhi = Math.cos(phi);
  const cosC = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * cosPhi * Math.cos(lambda);
  // The point opposite the centre has no place on the sheet.
  if (cosC <= -1 + 1e-9) return null;
  const k = Math.sqrt(2 / (1 + cosC));
  return [
    k * cosPhi * Math.sin(lambda),
    k * (Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * cosPhi * Math.cos(lambda)),
  ];
}

/** Place a longitude and latitude (degrees) on the sheet. Null if it cannot be shown. */
export function project(projection: Projection, lng: number, lat: number): Point | null {
  const lambda = wrapLng(lng - projection.lng0) * RAD;
  const phi = lat * RAD;
  const raw =
    projection.kind === 'azimuthal'
      ? azimuthalRaw(lambda, phi, projection.lat0 * RAD)
      : naturalEarthRaw(lambda, phi);
  if (!raw) return null;
  return {
    x: projection.tx + projection.scale * raw[0],
    y: projection.ty - projection.scale * raw[1],
  };
}

/** The longitude and latitude under a point of the sheet, or null if off the Earth. */
export function unproject(projection: Projection, x: number, y: number): LngLat | null {
  const rx = (x - projection.tx) / projection.scale;
  const ry = -(y - projection.ty) / projection.scale;
  if (projection.kind === 'naturalEarth') {
    if (Math.abs(ry) > NATURAL_EARTH_HALF.y) return null;
    const [lambda, phi] = naturalEarthInvert(rx, ry);
    if (Math.abs(lambda) > Math.PI || Math.abs(phi) > Math.PI / 2) return null;
    return [wrapLng(lambda * DEG + projection.lng0), phi * DEG];
  }
  const rho = Math.hypot(rx, ry);
  if (rho > 2) return null;
  if (rho < 1e-12) return [projection.lng0, projection.lat0];
  const c = 2 * Math.asin(rho / 2);
  const sinC = Math.sin(c);
  const cosC = Math.cos(c);
  const phi0 = projection.lat0 * RAD;
  const phi = Math.asin(clamp(cosC * Math.sin(phi0) + (ry * sinC * Math.cos(phi0)) / rho, -1, 1));
  const lambda = Math.atan2(rx * sinC, rho * Math.cos(phi0) * cosC - ry * Math.sin(phi0) * sinC);
  return [wrapLng(lambda * DEG + projection.lng0), phi * DEG];
}

/** Metres on the ground per point on the sheet, at the centre of the projection. */
export function metresPerPoint(projection: Projection): number {
  return EARTH_RADIUS_M / projection.scale;
}

export interface FitOptions {
  padding?: Padding;
  /**
   * The least ground the sheet may show across its narrower side, in km. Stops
   * a single place, or places a street apart, being blown up to nothing.
   */
  minSpanKm?: number;
}

/**
 * An azimuthal sheet centred on the places and scaled so that all of them sit
 * inside `size` less `padding`. With no places it shows the British Isles.
 */
export function fitPlaces(
  places: readonly LngLat[],
  size: Size,
  { padding = NO_PADDING, minSpanKm = 3 }: FitOptions = {},
): Projection {
  const centre = centreOf(places) ?? [-2.5, 54.5];
  const unit: Projection = { kind: 'azimuthal', lng0: centre[0], lat0: centre[1], scale: 1, tx: 0, ty: 0 };

  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const [lng, lat] of places) {
    const point = project(unit, lng, lat);
    if (!point) continue;
    if (point.x < x0) x0 = point.x;
    if (point.x > x1) x1 = point.x;
    if (point.y < y0) y0 = point.y;
    if (point.y > y1) y1 = point.y;
  }
  if (!Number.isFinite(x0)) {
    // Nothing to frame: 1,200 km of ground, roughly Britain and Ireland.
    x0 = y0 = -0.094;
    x1 = y1 = 0.094;
  }

  const innerW = Math.max(1, size.width - padding.left - padding.right);
  const innerH = Math.max(1, size.height - padding.top - padding.bottom);
  // Radians of ground across each side, never less than the minimum span.
  const minSpan = (minSpanKm * 1000) / EARTH_RADIUS_M;
  const spanX = Math.max(x1 - x0, 1e-9);
  const spanY = Math.max(y1 - y0, 1e-9);
  const fitScale = Math.min(innerW / spanX, innerH / spanY);
  const scale = Math.min(fitScale, Math.min(innerW, innerH) / minSpan);

  const midX = (x0 + x1) / 2;
  const midY = (y0 + y1) / 2;
  return {
    ...unit,
    scale,
    tx: padding.left + innerW / 2 - scale * midX,
    // Sheet y runs down, so the raw mid-point is added, not subtracted.
    ty: padding.top + innerH / 2 - scale * midY,
  };
}

/**
 * The whole world on a Natural Earth sheet, as large as fits `size` less
 * `padding`, centred on longitude `lng0` (10° east keeps the Pacific at the
 * edges without cutting Alaska from the rest of America's coast).
 */
export function fitWorld(size: Size, padding: Padding = NO_PADDING, lng0 = 10): Projection {
  const innerW = Math.max(1, size.width - padding.left - padding.right);
  const innerH = Math.max(1, size.height - padding.top - padding.bottom);
  const scale = Math.min(innerW / (2 * NATURAL_EARTH_HALF.x), innerH / (2 * NATURAL_EARTH_HALF.y));
  return {
    kind: 'naturalEarth',
    lng0,
    scale,
    tx: padding.left + innerW / 2,
    ty: padding.top + innerH / 2,
  };
}

/** The box a projection's content occupies on its sheet, for pan limits. */
export function sheetExtent(projection: Projection): { x0: number; y0: number; x1: number; y1: number } {
  if (projection.kind === 'naturalEarth') {
    const halfW = projection.scale * NATURAL_EARTH_HALF.x;
    const halfH = projection.scale * NATURAL_EARTH_HALF.y;
    return {
      x0: projection.tx - halfW,
      x1: projection.tx + halfW,
      y0: projection.ty - halfH,
      y1: projection.ty + halfH,
    };
  }
  // An azimuthal sheet is drawn out to 60° from its centre (see world/shapes.ts).
  const reach = projection.scale * 2 * Math.sin((60 * RAD) / 2);
  return {
    x0: projection.tx - reach,
    x1: projection.tx + reach,
    y0: projection.ty - reach,
    y1: projection.ty + reach,
  };
}
