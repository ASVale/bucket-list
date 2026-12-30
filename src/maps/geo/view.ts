import { clamp, lerp } from './math';

/**
 * The view of a flat map: screen = map × k + (tx, ty). Everything here is a
 * worklet so gestures can use it on the UI thread, and pure so it is tested.
 */
export interface View {
  k: number;
  tx: number;
  ty: number;
}

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface ViewLimits {
  minK: number;
  maxK: number;
  /** The part of the sheet worth looking at; the middle of the screen stays inside it. */
  content: Box;
  width: number;
  height: number;
  /**
   * For a sheet with an edge of its own (the whole world): the margins its
   * content keeps to. It fills the screen between them or, while it is
   * smaller, sits still in the middle, so no drag shows what is beyond it.
   */
  edge?: { top: number; right: number; bottom: number; left: number };
  /** With `edge`: a sheet with room to spare sits below this, clear of the buttons. */
  clearTop?: number;
}

/** How far `t` may go along one side of the screen for a sheet that has an edge. */
function edgeRange(k: number, from: number, to: number, start: number, end: number, clear: number): [number, number] {
  'worklet';
  const length = (to - from) * k;
  const lowest = end - to * k;
  const highest = start - from * k;
  if (length >= end - start) return [lowest, highest];
  // In the middle of the clear part, or as near as it fits.
  const still = Math.min(lowest, (Math.max(start, clear) + end) / 2 - ((from + to) / 2) * k);
  return [still, still];
}

/** The least and most that tx and ty may be at a zoom. */
export function panRange(k: number, limits: ViewLimits): { tx: [number, number]; ty: [number, number] } {
  'worklet';
  const { content, width, height, edge } = limits;
  if (edge) {
    return {
      tx: edgeRange(k, content.x0, content.x1, edge.left, width - edge.right, 0),
      ty: edgeRange(k, content.y0, content.y1, edge.top, height - edge.bottom, limits.clearTop ?? 0),
    };
  }
  return {
    tx: [width / 2 - k * content.x1, width / 2 - k * content.x0],
    ty: [height / 2 - k * content.y1, height / 2 - k * content.y0],
  };
}

/** Keep the zoom in range, and the middle of the screen over the content (or the sheet to its edges). */
export function clampView(view: View, limits: ViewLimits): View {
  'worklet';
  const k = clamp(view.k, limits.minK, limits.maxK);
  const range = panRange(k, limits);
  return {
    k,
    tx: clamp(view.tx, range.tx[0], range.tx[1]),
    ty: clamp(view.ty, range.ty[0], range.ty[1]),
  };
}

/** Zoom by `factor`, keeping the map point under the screen point (fx, fy) where it is. */
export function zoomAbout(
  view: View,
  factor: number,
  fx: number,
  fy: number,
  limits: ViewLimits,
): View {
  'worklet';
  const k = clamp(view.k * factor, limits.minK, limits.maxK);
  const ratio = k / view.k;
  return clampView({ k, tx: fx - (fx - view.tx) * ratio, ty: fy - (fy - view.ty) * ratio }, limits);
}

/** The view that puts map point (x, y) in the middle of the screen at zoom k. */
export function centreOn(x: number, y: number, k: number, limits: ViewLimits): View {
  'worklet';
  const zoom = clamp(k, limits.minK, limits.maxK);
  return clampView(
    { k: zoom, tx: limits.width / 2 - zoom * x, ty: limits.height / 2 - zoom * y },
    limits,
  );
}

/**
 * The view that frames a box of the map inside the screen less a margin
 * (given per side, so a card or panel covering part of the map is allowed for).
 */
export function frameBox(
  box: Box,
  limits: ViewLimits,
  margin: { top: number; right: number; bottom: number; left: number },
  maxK = limits.maxK,
): View {
  'worklet';
  const innerW = Math.max(1, limits.width - margin.left - margin.right);
  const innerH = Math.max(1, limits.height - margin.top - margin.bottom);
  const spanX = Math.max(box.x1 - box.x0, 1e-6);
  const spanY = Math.max(box.y1 - box.y0, 1e-6);
  const k = clamp(Math.min(innerW / spanX, innerH / spanY), limits.minK, Math.min(maxK, limits.maxK));
  const midX = (box.x0 + box.x1) / 2;
  const midY = (box.y0 + box.y1) / 2;
  return clampView(
    {
      k,
      tx: margin.left + innerW / 2 - k * midX,
      ty: margin.top + innerH / 2 - k * midY,
    },
    limits,
  );
}

/**
 * A point on a flight from one view to another, t from 0 to 1. The middle of
 * the screen travels in a straight line over the map while the zoom dips, the
 * further the journey the deeper, so a long hop pulls back to show where it is
 * going and a short one barely moves.
 */
export function flightAt(from: View, to: View, t: number, limits: ViewLimits): View {
  'worklet';
  const cx = limits.width / 2;
  const cy = limits.height / 2;
  // Map points under the middle of the screen at each end.
  const ax = (cx - from.tx) / from.k;
  const ay = (cy - from.ty) / from.k;
  const bx = (cx - to.tx) / to.k;
  const by = (cy - to.ty) / to.k;
  const travel = Math.hypot(bx - ax, by - ay) * Math.min(from.k, to.k);
  const screens = travel / Math.max(1, Math.min(limits.width, limits.height));
  const dip = Math.min(1.6, Math.log2(1 + screens) * 0.55);
  const level = lerp(Math.log2(from.k), Math.log2(to.k), t) - dip * Math.sin(Math.PI * t);
  const k = Math.max(limits.minK, 2 ** level);
  const x = lerp(ax, bx, t);
  const y = lerp(ay, by, t);
  return { k, tx: cx - k * x, ty: cy - k * y };
}

export function toScreen(view: View, x: number, y: number): { x: number; y: number } {
  'worklet';
  return { x: x * view.k + view.tx, y: y * view.k + view.ty };
}

export function toMap(view: View, sx: number, sy: number): { x: number; y: number } {
  'worklet';
  return { x: (sx - view.tx) / view.k, y: (sy - view.ty) / view.k };
}
