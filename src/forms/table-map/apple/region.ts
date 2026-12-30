import { centredOn, clamp, fromWorld, scaleAt, toWorld, WORLD, type Size } from '../geo';
import type { Camera, Covered, LatLng } from '../provider/types';

/**
 * Apple's map (and `react-native-maps` generally) says where it is looking as a
 * region: a middle, and how many degrees are in view each way. The rest of the
 * form speaks of a camera: a middle and a zoom, as Google does. These turn one
 * into the other.
 *
 * The map is given the covered edges as padding, so a region is always the part
 * of the map that can be seen; a camera is always the whole view, drawer and all.
 */
export interface Region {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

const NONE: Covered = { top: 0, bottom: 0, left: 0, right: 0 };

/** The part of the view nothing is lying over. Never less than a sliver, so nothing divides by zero. */
export function seen(size: Size, covered: Covered = NONE): Size {
  return {
    width: Math.max(40, size.width - covered.left - covered.right),
    height: Math.max(40, size.height - covered.top - covered.bottom),
  };
}

/** The region that shows `place` in the middle of what can be seen, at a zoom. */
export function regionAt(place: LatLng, zoom: number, size: Size, covered: Covered = NONE): Region {
  const room = seen(size, covered);
  const scale = scaleAt(zoom);
  const middle = toWorld(place);
  const north = fromWorld(middle.x, middle.y - room.height / 2 / scale).lat;
  const south = fromWorld(middle.x, middle.y + room.height / 2 / scale).lat;
  return {
    latitude: place.lat,
    longitude: place.lng,
    latitudeDelta: Math.max(north - south, 1e-6),
    longitudeDelta: Math.min(360, Math.max((room.width / (WORLD * scale)) * 360, 1e-6)),
  };
}

/** The region a camera of the whole view shows in the part that can be seen. */
export function regionOf(camera: Camera, size: Size, covered: Covered = NONE): Region {
  const scale = scaleAt(camera.zoom);
  const middle = toWorld(camera);
  // The middle of what can be seen is off the middle of the view by half of what covers it.
  const place = fromWorld(middle.x + (covered.left - covered.right) / 2 / scale, middle.y + (covered.top - covered.bottom) / 2 / scale);
  return regionAt(place, camera.zoom, size, covered);
}

/** The zoom at which a region's width fills what can be seen. */
export function zoomOf(region: Pick<Region, 'longitudeDelta'>, size: Size, covered: Covered = NONE): number {
  const room = seen(size, covered);
  const span = clamp(region.longitudeDelta, 1e-6, 360);
  return clamp(Math.log2((room.width * 360) / (WORLD * span)), 0, 22);
}

/** The camera of the whole view that a region (of the part that can be seen) amounts to. */
export function cameraOf(region: Region, size: Size, covered: Covered = NONE): Camera {
  return centredOn({ lat: region.latitude, lng: region.longitude }, zoomOf(region, size, covered), size, covered);
}
