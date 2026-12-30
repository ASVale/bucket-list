/** Small numeric helpers shared by the map maths. All are safe in worklets. */

export const RAD = Math.PI / 180;
export const DEG = 180 / Math.PI;
/** Mean radius of the Earth in metres (IUGG). */
export const EARTH_RADIUS_M = 6371008.8;

export type LngLat = readonly [lng: number, lat: number];

export interface Point {
  x: number;
  y: number;
}

export function clamp(value: number, min: number, max: number): number {
  'worklet';
  return value < min ? min : value > max ? max : value;
}

export function lerp(from: number, to: number, t: number): number {
  'worklet';
  return from + (to - from) * t;
}

/** Wrap a longitude in degrees into [-180, 180). */
export function wrapLng(lng: number): number {
  'worklet';
  return ((((lng + 180) % 360) + 360) % 360) - 180;
}

/** Great-circle distance in metres between two points given in degrees. */
export function haversineM(a: LngLat, b: LngLat): number {
  const dLat = (b[1] - a[1]) * RAD;
  const dLng = (b[0] - a[0]) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function isLngLat(lng: unknown, lat: unknown): boolean {
  return (
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}
