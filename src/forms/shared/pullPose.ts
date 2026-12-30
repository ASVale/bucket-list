/**
 * Where everything is while something is pulled out: plain arithmetic, so that
 * it can be tested without drawing. `PullOut.tsx` draws it.
 *
 * The thing is a box seen from its narrow side. Its edge and its front meet at
 * one upright (or, for `over`, one level) line, the hinge, and each is turned
 * about that line, so the two stay joined all the way round.
 */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * How it comes round to face you.
 *  - `side`: it stands upright, and turns about its height (a spine on a shelf, a tape).
 *  - `over`: it lies flat, and its top tips towards you (a parcel, a folded scarf).
 *  - `stand`: it lies flat with its name along it, and is stood up as it comes,
 *    then turned (a book from a pile).
 */
export type PullTurn = 'side' | 'over' | 'stand';

export interface Track {
  over: boolean;
  /** The front, as it is when it has come to rest. */
  width: number;
  height: number;
  /** The middle of the thing in its row, and of the front at rest. */
  from: { x: number; y: number };
  to: { x: number; y: number };
  /** The edge as the form draws it, before `edgeScale`. */
  edge: { width: number; height: number };
  edgeScale: number;
  /** How deep the thing is, at the front's size. */
  depth: number;
  /** Degrees it is leaning, or lying, at the start. */
  roll: number;
  /** How far it comes up out of the row before it sets off. */
  lift: number;
}

export interface Pose {
  x: number;
  y: number;
  scale: number;
  roll: number;
  /** 0 edge on, 90 facing you. */
  angle: number;
  /** The hinge, from the middle of the thing: across, or down for `over`. */
  hinge: number;
}

/** The sides of a thing leaning by `tilt`, given the upright box that holds it. */
export function untilted({ x, y, width, height }: Rect, tilt: number): Rect {
  const lean = Math.abs((tilt * Math.PI) / 180);
  const [c, s] = [Math.cos(lean), Math.sin(lean)];
  const share = c * c - s * s;
  // Near 45 degrees the box says nothing about the sides.
  if (tilt === 0 || share < 0.2) return { x, y, width, height };
  const [w, h] = [(width * c - height * s) / share, (height * c - width * s) / share];
  if (w <= 0 || h <= 0) return { x, y, width, height };
  return { x: x + (width - w) / 2, y: y + (height - h) / 2, width: w, height: h };
}

export function trackOf(box: Rect, tilt: number, turn: PullTurn, front: Rect): Track {
  const rect = untilted(box, tilt);
  const { width, height } = front;
  const over = turn === 'over';
  const along = over ? width : height;
  const edgeScale = along / Math.max(1, turn === 'side' ? rect.height : rect.width);
  return {
    over, width, height, edgeScale,
    from: { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 },
    to: { x: front.x + width / 2, y: front.y + height / 2 },
    edge: { width: rect.width, height: rect.height },
    depth: (turn === 'side' ? rect.width : rect.height) * edgeScale,
    roll: tilt - (turn === 'stand' ? 90 : 0),
    lift: Math.min(26, Math.max(8, rect.height * 0.16)),
  };
}

/** The pose at `t`, from 0 in the row to 1 at rest facing you. */
export function poseAt(track: Track, t: number): Pose {
  'worklet';
  const part = (from: number, to: number) => {
    const at = Math.min(1, Math.max(0, (t - from) / (to - from)));
    return at * at * (3 - 2 * at);
  };
  const up = part(0, 0.3);
  const go = part(0.12, 1);
  const angle = 90 * part(0.26, 0.94);
  const turned = (angle * Math.PI) / 180;
  const hinge = (track.depth * Math.cos(turned) - (track.over ? track.height : track.width) * Math.sin(turned)) / 2;
  const small = 1 / track.edgeScale;
  return {
    x: track.from.x + (track.to.x - track.from.x) * go,
    y: track.from.y + (track.to.y - track.from.y) * go - track.lift * up * (1 - go),
    scale: (small + (1 - small) * go) * (1 + 0.06 * up * (1 - go)),
    roll: track.roll * (1 - part(0.08, 0.6)),
    angle,
    // Above the edge and not beside it, for one that tips over.
    hinge: track.over ? -hinge : hinge,
  };
}
