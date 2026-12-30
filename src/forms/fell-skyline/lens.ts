import { FRONT } from './range/eye';
import { depthOf, widthOf, type Range } from './range/model';

/** The room the picture has, and how far the eye may go in it. Plain numbers: nothing here moves. */
export interface Lens {
  width: number;
  height: number;
  /** Pixels to the metre, times metres ahead, with the lens at its widest. */
  focal: number;
}

export interface Bounds {
  x: [number, number];
  z: [number, number];
  zoom: [number, number];
}

export const focalFor = (width: number, height: number) => Math.min(900, 1.32 * width, 0.98 * height);

/** How far the eye may stand back from the near edge of it all. */
const BACK = 26000;
const ZOOM: [number, number] = [1, 2.6];
/** Metres on for each pixel a finger moves down the page. */
export const ON_PER_PIXEL = 30;

export function boundsOf(range: Range | null): Bounds {
  if (!range) return { x: [0, 1], z: [-BACK, 0], zoom: ZOOM };
  return {
    x: [-1500, widthOf(range) + 1500],
    // As far in as leaves the last two ridges to look at.
    z: [-BACK, Math.max(-BACK + 1, depthOf(range.bands - 2) - FRONT)],
    zoom: ZOOM,
  };
}

