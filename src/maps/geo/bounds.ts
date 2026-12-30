import { DEG, haversineM, RAD, wrapLng, type LngLat } from './math';

/** A box in degrees. `west` may be greater than `east` when it crosses the antimeridian. */
export interface GeoBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

/**
 * The middle of a set of places, found on the sphere (the mean of their
 * directions from the Earth's centre), so a list that straddles the
 * antimeridian or sits near a pole still gets a sensible centre.
 */
export function centreOf(points: readonly LngLat[]): LngLat | null {
  if (points.length === 0) return null;
  let x = 0;
  let y = 0;
  let z = 0;
  for (const [lng, lat] of points) {
    const cosLat = Math.cos(lat * RAD);
    x += cosLat * Math.cos(lng * RAD);
    y += cosLat * Math.sin(lng * RAD);
    z += Math.sin(lat * RAD);
  }
  const length = Math.hypot(x, y, z);
  // Antipodal points cancel out; fall back to the first.
  if (length < 1e-9) return points[0];
  return [Math.atan2(y, x) * DEG, Math.asin(z / length) * DEG];
}

/**
 * The smallest box holding every point. Longitudes are measured from the
 * spherical centre, so the box is the short way round.
 */
export function boundsOf(points: readonly LngLat[]): GeoBounds | null {
  const centre = centreOf(points);
  if (!centre) return null;
  let west = 0;
  let east = 0;
  let south = Infinity;
  let north = -Infinity;
  for (const [lng, lat] of points) {
    const offset = wrapLng(lng - centre[0]);
    if (offset < west) west = offset;
    if (offset > east) east = offset;
    if (lat < south) south = lat;
    if (lat > north) north = lat;
  }
  return { west: wrapLng(centre[0] + west), east: wrapLng(centre[0] + east), south, north };
}

/** Width of a box in degrees of longitude, the short way round. */
export function lngSpan(bounds: GeoBounds): number {
  const span = bounds.east - bounds.west;
  return span < 0 ? span + 360 : span;
}

/** Corner-to-corner distance of a box, in kilometres. */
export function diagonalKm(bounds: GeoBounds): number {
  return haversineM([bounds.west, bounds.south], [bounds.east, bounds.north]) / 1000;
}

/** Grow a box by a number of kilometres on every side. */
export function padBounds(bounds: GeoBounds, km: number): GeoBounds {
  const dLat = km / 111.2;
  const midLat = (bounds.south + bounds.north) / 2;
  const dLng = km / (111.2 * Math.max(0.05, Math.cos(midLat * RAD)));
  return {
    west: wrapLng(bounds.west - dLng),
    east: wrapLng(bounds.east + dLng),
    south: Math.max(-90, bounds.south - dLat),
    north: Math.min(90, bounds.north + dLat),
  };
}

export function containsPoint(bounds: GeoBounds, [lng, lat]: LngLat): boolean {
  if (lat < bounds.south || lat > bounds.north) return false;
  return bounds.west <= bounds.east
    ? lng >= bounds.west && lng <= bounds.east
    : lng >= bounds.west || lng <= bounds.east;
}

export function boundsOverlap(a: GeoBounds, b: GeoBounds): boolean {
  if (a.north < b.south || b.north < a.south) return false;
  const aSpan = lngSpan(a);
  const bSpan = lngSpan(b);
  // Offset of b's west edge from a's west edge, going east.
  const offset = (((b.west - a.west) % 360) + 360) % 360;
  return offset <= aSpan || offset + bSpan >= 360;
}

/**
 * How far apart places can be and still be "one town": past this, a real
 * coastline is worth drawing; under it, coastline data is too coarse to help
 * and the map draws its own ground. Greater London is about 55 km across.
 */
export const CITY_SCALE_KM = 60;

/** True when every place fits inside one town-sized box (or there is only one). */
export function isCityScale(points: readonly LngLat[]): boolean {
  const bounds = boundsOf(points);
  return bounds !== null && diagonalKm(bounds) <= CITY_SCALE_KM;
}

/** Lists that span most of the globe are drawn on the world map instead. */
export const WORLD_SCALE_DEG = 150;

export function isWorldScale(points: readonly LngLat[]): boolean {
  const bounds = boundsOf(points);
  if (!bounds) return false;
  return lngSpan(bounds) > WORLD_SCALE_DEG || bounds.north - bounds.south > 110;
}
