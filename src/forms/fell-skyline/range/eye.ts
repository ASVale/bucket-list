import { BAND_M, COLUMN_M, EXAGGERATION, HEIGHT_STEP_M, type Range } from './model';

/**
 * How the ground is seen: from the air, a little above the tops, looking level.
 * Everything here is plain arithmetic that runs on either thread, because the
 * drawing (every frame, on the UI thread), the names and what a finger lands on
 * (now and then, in JavaScript) must all agree to the pixel.
 *
 * A band of ground `d` metres ahead is drawn at `focal * zoom / d` pixels to
 * the metre. Nearer bands are larger and lower on the page, so they slide past
 * faster as the eye moves sideways: that is all the parallax there is.
 */

/** Nearer than this a band has passed under the eye and is not drawn. */
export const NEAR = 5200;
/** It comes into being over this many metres beyond. */
export const FADE = 2200;
/** The nearest that a band is seen whole: where "the front" is. */
export const FRONT = NEAR + FADE;
/** A ridge of this height in the front band lies `drop` pixels under the horizon. */
const DATUM = 600 * EXAGGERATION;

export interface Eye {
  /** Metres from the left end of the range. */
  x: number;
  /** Metres from its near edge; negative is standing back from all of it. */
  z: number;
  /** The lens: 1 is the widest. */
  zoom: number;
  /** Where the horizon lies, in pixels from the top. */
  horizon: number;
  /** How far under it the front ridge lies, in pixels. */
  drop: number;
}

/** The eye's height, in drawn metres: lower as the lens lengthens, higher as it stands back. */
export function altitude(z: number, zoom: number, drop: number, focal: number): number {
  'worklet';
  const ahead = Math.max(FRONT, BAND_M / 2 - z);
  return DATUM + (drop / (focal * zoom)) * FRONT * Math.pow(ahead / FRONT, 0.6);
}

/** Pixels to the metre for ground `d` metres ahead; 0 when it is not drawn. */
export function scaleAt(d: number, zoom: number, focal: number): number {
  'worklet';
  return d <= NEAR ? 0 : (focal * zoom) / d;
}

/** How much of itself a band that far ahead shows. */
export function presence(d: number): number {
  'worklet';
  return d <= NEAR ? 0 : d >= FRONT ? 1 : (d - NEAR) / FADE;
}

/**
 * The colour of ground that far ahead: bracken and slate close to, then the
 * blues, then nearly the sky. Red, green, blue from 0 to 1.
 */
export function tone(d: number, out: number[]): number[] {
  'worklet';
  const t = 1 - Math.exp(-Math.max(0, d - FRONT) / 15000);
  // near #2B3B3A, middle #55707F, far #B7C7CB
  if (t < 0.45) {
    const u = t / 0.45;
    out[0] = (43 + (85 - 43) * u) / 255;
    out[1] = (59 + (112 - 59) * u) / 255;
    out[2] = (58 + (127 - 58) * u) / 255;
  } else {
    const u = (t - 0.45) / 0.55;
    out[0] = (85 + (183 - 85) * u) / 255;
    out[1] = (112 + (199 - 112) * u) / 255;
    out[2] = (127 + (203 - 127) * u) / 255;
  }
  out[3] = 1;
  return out;
}

export interface Spot {
  x: number;
  y: number;
  /** Pixels to the metre there. */
  scale: number;
  /** 0 to 1: how much of its band is showing. */
  shown: number;
}

/** Where a point of the ground falls on the page. */
export function project(
  eye: Eye, focal: number, width: number, across: number, depth: number, heightM: number,
): Spot {
  'worklet';
  const d = depth - eye.z;
  const scale = scaleAt(d, eye.zoom, focal);
  const up = altitude(eye.z, eye.zoom, eye.drop, focal);
  return {
    x: width / 2 + (across - eye.x) * scale,
    y: eye.horizon + (up - heightM * EXAGGERATION) * scale,
    scale,
    shown: presence(d),
  };
}

/**
 * Whether a point is behind nearer ground. `slack` pixels of grace, so that a
 * top that only just shows still counts.
 */
export function hidden(range: Range, eye: Eye, focal: number, width: number, band: number, spot: Spot, slack = 3): boolean {
  const up = altitude(eye.z, eye.zoom, eye.drop, focal);
  for (let nearer = band - 1; nearer >= 0; nearer--) {
    const d = (nearer + 0.5) * BAND_M - eye.z;
    if (d <= NEAR + FADE * 0.5) break;
    const scale = scaleAt(d, eye.zoom, focal);
    const column = (eye.x + (spot.x - width / 2) / scale) / COLUMN_M - 0.5;
    if (column < 0 || column > range.columns - 1) continue;
    const low = Math.floor(column);
    const ridge = range.ridges[nearer];
    const high = Math.min(range.columns - 1, low + 1);
    const height = (ridge[low] + (ridge[high] - ridge[low]) * (column - low)) * HEIGHT_STEP_M;
    if (eye.horizon + (up - height * EXAGGERATION) * scale < spot.y - slack) return true;
  }
  return false;
}
