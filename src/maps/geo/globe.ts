import { clamp, DEG, RAD, type LngLat } from './math';

/**
 * The globe is an orthographic view of the sphere: (lam0, phi0), in radians,
 * is the longitude and latitude at the middle of the disc. The same sums are
 * written in SkSL in canvas/globeShader.ts; keep the two in step.
 */

export interface GlobePoint {
  x: number;
  y: number;
  /** How squarely the point faces the viewer: 1 at the middle, 0 on the rim, negative behind. */
  facing: number;
}

export function globeToScreen(
  lng: number,
  lat: number,
  lam0: number,
  phi0: number,
  cx: number,
  cy: number,
  radius: number,
): GlobePoint {
  'worklet';
  const lam = lng * RAD - lam0;
  const phi = lat * RAD;
  const cosPhi = Math.cos(phi);
  const east = cosPhi * Math.sin(lam);
  const north = Math.cos(phi0) * Math.sin(phi) - Math.sin(phi0) * cosPhi * Math.cos(lam);
  const facing = Math.sin(phi0) * Math.sin(phi) + Math.cos(phi0) * cosPhi * Math.cos(lam);
  return { x: cx + radius * east, y: cy - radius * north, facing };
}

/** The place under a screen point, or null when the point is off the disc. */
export function screenToGlobe(
  x: number,
  y: number,
  lam0: number,
  phi0: number,
  cx: number,
  cy: number,
  radius: number,
): LngLat | null {
  'worklet';
  const px = (x - cx) / radius;
  const py = -(y - cy) / radius;
  const d2 = px * px + py * py;
  if (d2 > 1) return null;
  const pz = Math.sqrt(1 - d2);
  const sinPhi0 = Math.sin(phi0);
  const cosPhi0 = Math.cos(phi0);
  // The view vector in a frame whose z axis points at (lam0, 0).
  const gy = py * cosPhi0 + pz * sinPhi0;
  const gz = pz * cosPhi0 - py * sinPhi0;
  const lat = Math.asin(clamp(gy, -1, 1)) * DEG;
  let lng = (lam0 + Math.atan2(px, gz)) * DEG;
  lng = ((((lng + 180) % 360) + 360) % 360) - 180;
  return [lng, lat];
}

/**
 * The longitude to turn to, in radians, that shows `lng` (degrees) by the
 * shortest way round from where the globe is now. The result is not wrapped:
 * the globe's longitude runs on past ±π so a spin never jumps.
 */
export function nearestTurn(currentLam: number, lng: number): number {
  'worklet';
  const target = lng * RAD;
  const turn = Math.PI * 2;
  let delta = (target - currentLam) % turn;
  if (delta > Math.PI) delta -= turn;
  if (delta < -Math.PI) delta += turn;
  return currentLam + delta;
}

/** The globe is not tipped past this, in radians, so north stays up. */
export const MAX_TILT = 72 * RAD;
