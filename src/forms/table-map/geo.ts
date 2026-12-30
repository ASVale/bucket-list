import type { Camera, Covered, LatLng } from './provider/types';

/**
 * Web Mercator, the projection Google's and Apple's maps use, so that a zoom
 * and a centre mean the same thing on all three maps. The world is 256 units
 * across at zoom 0 and doubles with each step.
 */
export const WORLD = 256;

const RAD = Math.PI / 180;
/** Mercator runs out before the poles. */
const MAX_LAT = 85.05112878;

export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** A place in world units (0 to 256 each way, y down from the north). */
export function toWorld({ lat, lng }: LatLng): { x: number; y: number } {
  const sin = Math.sin(clamp(lat, -MAX_LAT, MAX_LAT) * RAD);
  return {
    x: ((lng + 180) / 360) * WORLD,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * WORLD,
  };
}

export function fromWorld(x: number, y: number): LatLng {
  const n = Math.PI - (2 * Math.PI * y) / WORLD;
  return { lat: Math.atan(Math.sinh(n)) / RAD, lng: (x / WORLD) * 360 - 180 };
}

/** Screen points to one world unit at a zoom. */
export const scaleAt = (zoom: number) => 2 ** zoom;

/** Metres to one screen point, at a latitude and zoom. */
export function metresPerPoint(lat: number, zoom: number): number {
  return (40_075_016.686 * Math.cos(lat * RAD)) / (WORLD * scaleAt(zoom));
}

/** Metres between two places, near enough for a town (a flat approximation). */
export function metresBetween(a: LatLng, b: LatLng): number {
  const perLat = 111_194.9;
  const perLng = perLat * Math.cos(((a.lat + b.lat) / 2) * RAD);
  return Math.hypot((a.lng - b.lng) * perLng, (a.lat - b.lat) * perLat);
}

export interface Box {
  south: number;
  west: number;
  north: number;
  east: number;
}

export function boxOf(places: readonly LatLng[]): Box | null {
  if (places.length === 0) return null;
  let [south, north, west, east] = [90, -90, 180, -180];
  for (const { lat, lng } of places) {
    south = Math.min(south, lat);
    north = Math.max(north, lat);
    west = Math.min(west, lng);
    east = Math.max(east, lng);
  }
  return { south, west, north, east };
}

export const inBox = (box: Box, { lat, lng }: LatLng) =>
  lat >= box.south && lat <= box.north && lng >= box.west && lng <= box.east;

export interface Size {
  width: number;
  height: number;
}

const NONE: Covered = { top: 0, bottom: 0, left: 0, right: 0 };

/**
 * The camera that shows every one of some places in the part of the map nothing
 * is lying over, with `margin` points to spare. One place alone is shown at `closest`.
 */
export function fit(
  places: readonly LatLng[],
  size: Size,
  options: { covered?: Covered; margin?: number; closest?: number; widest?: number } = {},
): Camera | null {
  const box = boxOf(places);
  if (!box) return null;
  const { covered = NONE, margin = 48, closest = 15, widest = 0 } = options;
  const a = toWorld({ lat: box.north, lng: box.west });
  const b = toWorld({ lat: box.south, lng: box.east });
  const room = {
    width: Math.max(40, size.width - covered.left - covered.right - margin * 2),
    height: Math.max(40, size.height - covered.top - covered.bottom - margin * 2),
  };
  const spanX = Math.max(b.x - a.x, 1e-9);
  const spanY = Math.max(b.y - a.y, 1e-9);
  const zoom = clamp(Math.log2(Math.min(room.width / spanX, room.height / spanY)), widest, closest);
  return centredOn(fromWorld((a.x + b.x) / 2, (a.y + b.y) / 2), zoom, size, covered);
}

/**
 * The camera that puts a place in the middle of what can be seen: the map's own
 * middle is moved the other way by half of whatever is lying over it.
 */
export function centredOn(place: LatLng, zoom: number, size: Size, covered: Covered = NONE): Camera {
  void size;
  const world = toWorld(place);
  const scale = scaleAt(zoom);
  const dx = (covered.right - covered.left) / 2 / scale;
  const dy = (covered.bottom - covered.top) / 2 / scale;
  return { ...fromWorld(world.x + dx, world.y + dy), zoom };
}

/** Where a place falls on a screen whose middle is the camera. */
export function toScreen(place: LatLng, camera: Camera, size: Size): { x: number; y: number } {
  const scale = scaleAt(camera.zoom);
  const at = toWorld(place);
  const centre = toWorld(camera);
  return { x: (at.x - centre.x) * scale + size.width / 2, y: (at.y - centre.y) * scale + size.height / 2 };
}

/** The place under a point of the screen. */
export function fromScreen(x: number, y: number, camera: Camera, size: Size): LatLng {
  const scale = scaleAt(camera.zoom);
  const centre = toWorld(camera);
  return fromWorld(centre.x + (x - size.width / 2) / scale, centre.y + (y - size.height / 2) / scale);
}

/** The middle of what can be seen, as a place. */
export function seenCentre(camera: Camera, size: Size, covered: Covered = NONE): LatLng {
  return fromScreen(
    covered.left + (size.width - covered.left - covered.right) / 2,
    covered.top + (size.height - covered.top - covered.bottom) / 2,
    camera,
    size,
  );
}
