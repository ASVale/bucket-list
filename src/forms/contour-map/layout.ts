import { Platform } from 'react-native';

import type { Box, View, ViewLimits } from '@/maps/geo/view';
import { grown, PAINTED } from '@/ui/a11y/textScale';

import { spotOf, UNITS_KM } from './place';

/** From this width there is room for more than a phone's worth. */
export const REGULAR = 600;

export interface Layout {
  width: number;
  height: number;
  /** The index lies beside the map (an iPad on its side), or under it. */
  beside: boolean;
  /** The map has the page to itself, and the index is away. */
  full: boolean;
  /** The part of the room the sheet takes, from the top left. */
  map: { w: number; h: number };
  drawer: { x: number; y: number; w: number; h: number; /** Pulled up to read. */ tall: number };
  /** The line round the map, inside the margin of the paper. */
  frame: Box;
  /** Points to a unit with the whole sheet showing, and where 55° N 3° W is. */
  s: number;
  origin: { x: number; y: number };
  cartouche: { x: number; y: number; w: number; h: number; big: boolean };
  /** Left off a small sheet, where it would lie over a name. */
  scaleBar: { x: number; y: number } | null;
  compass: { x: number; y: number; size: number };
  tools: { x: number; y: number };
  chrome: { top: number };
  limits: ViewLimits;
  home: View;
  fontScale: number;
}

const north = spotOf(58.78, -3.6).y;
const south = spotOf(49.32, -5).y;
const west = -292 * UNITS_KM;
const east = 334 * UNITS_KM;
/** Most points to a kilometre: enough for a park to fill a phone. */
const CLOSEST = 9;

/** The index as it opens on a phone: its tabs, how a thing is ticked off, one heading, and four names. */
const FOUR = 48 + 5 + 40 + 28 + 4 * 56 + 4;
/** The slip under the compass that says what it is for. */
const PICK_H = 17;

export function layoutSheet(width: number, height: number, inset: { top: number; bottom: number }, fontScale = 1, full = false): Layout {
  const beside = !full && width >= REGULAR && height < 1000;
  const regular = width >= REGULAR;
  const text = grown(fontScale, PAINTED);
  // Its tabs hang over the edge of the map, so the map runs on a little way under it.
  const under = beside || full ? 0 : 47;
  const across = beside ? Math.min(352, Math.round(width * 0.42)) : width;
  // On a phone, as much as shows the first four by name; but never so much that the map is only a strip.
  const rest = full ? 0 : Math.round(regular ? Math.min(height * 0.5, height * 0.34 * text) + inset.bottom : Math.min(height * 0.56, FOUR * text + inset.bottom));
  const map = beside ? { w: width - across, h: height } : { w: width, h: height - rest + under };
  const drawer = beside
    ? { x: width - across, y: inset.top, w: across, h: height - inset.top, tall: height - inset.top }
    : { x: 0, y: height - rest, w: width, h: rest, tall: height - inset.top - Math.max(56, height * 0.09) };

  const edge = regular ? 14 : 9;
  const frame: Box = {
    x0: edge, y0: inset.top + edge,
    x1: map.w - edge, y1: map.h - edge - (beside || full ? inset.bottom : under),
  };
  const strip = 7;
  const [innerW, innerH] = [frame.x1 - frame.x0 - strip * 2, frame.y1 - frame.y0 - strip * 2];
  const s = Math.min(innerW / (east - west), innerH / (south - north));
  const origin = {
    x: (frame.x0 + frame.x1) / 2 - ((east + west) / 2) * s,
    y: (frame.y0 + frame.y1) / 2 - ((north + south) / 2) * s,
  };
  const big = map.w >= 440 && map.h >= 560;
  const small = map.h - under < 370;
  const w = big ? 196 : small ? 112 : 138;
  const h = big ? 88 : small ? 50 : 62;
  const compass = big ? 104 : small ? 58 : 70;
  const limits: ViewLimits = {
    minK: 1, maxK: Math.max(8, CLOSEST / (s * UNITS_KM)),
    content: { x0: 0, y0: 0, x1: map.w, y1: map.h },
    width: map.w, height: map.h,
    edge: { top: 0, right: 0, bottom: 0, left: 0 },
  };
  return {
    width, height, beside, full, map, drawer, frame, s, origin, limits,
    cartouche: { x: frame.x1 - strip - w - 6, y: frame.y0 + strip + (small ? 38 : 42), w, h, big },
    // Under the title, where there is always open sea: the foot of the sheet is full.
    scaleBar: map.h - under < 470 ? null : { x: frame.x1 - strip - 40 - 100 * UNITS_KM * s, y: frame.y0 + strip + (small ? 38 : 42) + h + 9 },
    compass: { x: frame.x1 - compass - (big ? 12 : 3), y: frame.y1 - compass - (big ? 14 : 5) - Math.round(PICK_H * text), size: compass },
    tools: { x: frame.x0 + strip - 1, y: frame.y1 - strip - 2 },
    chrome: { top: inset.top + edge + strip },
    home: { k: 1, tx: 0, ty: 0 },
    fontScale: text,
  };
}

/** What `view` shows on one sheet, on another of a different size: every place where it was in the room. */
export function carriedTo(view: View, from: Layout, to: Layout): View {
  const k = (view.k * from.s) / to.s;
  return { k, tx: view.tx + view.k * from.origin.x - k * to.origin.x, ty: view.ty + view.k * from.origin.y - k * to.origin.y };
}

/** The view with one site in the middle, as large as it goes with room for its name. */
export function closeTo(layout: Layout, spot: { x: number; y: number }, half: readonly [number, number], most = Infinity): View {
  const { s, origin, limits, map } = layout;
  // Not counting what the tabs lie over.
  const h = map.h - (layout.beside ? 0 : layout.full ? 200 : 44);
  const room = { w: map.w - 56, h: h - Math.min(130, h * 0.28) };
  const k = Math.min(limits.maxK, most, room.w / (half[0] * 2 * s), room.h / (half[1] * 2 * s));
  const [x, y] = [origin.x + spot.x * s, origin.y + spot.y * s];
  return { k: Math.max(1, k), tx: map.w / 2 - x * k, ty: h / 2 - Math.min(16, h * 0.035) - y * k };
}

/**
 * The drawer hangs below the foot of the screen, and on the web a box that is only `hidden` is
 * scrolled to show whatever is chosen down there, map and all. A clipped one stays where it is.
 */
export const SHUT = Platform.OS === 'web' ? ('clip' as 'hidden') : 'hidden';
