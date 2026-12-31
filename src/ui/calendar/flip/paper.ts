/**
 * How a sheet goes over the wire, and how it follows a finger. `lift` is how far
 * over it is: 0 lies flat, 1 is gone behind. Every length is a share of the
 * page's height.
 *
 * For most of the way its foot is rolled up over it, and the fold climbs to the
 * wire. For the rest it stands on the wire and falls back behind it.
 */
export const FOLDED = 0.82;
/** The rolled part leans out towards whoever is looking, and lies flatter as it grows. */
export const LEAN = -62;

export const clamp = (value: number, low: number, high: number): number => {
  'worklet';
  return Math.max(low, Math.min(high, value));
};

/** How much of the page is rolled up. The fold is this far from its foot. */
export const rolled = (lift: number): number => {
  'worklet';
  return Math.min(1, lift / FOLDED);
};

export const leaning = (lift: number): number => {
  'worklet';
  return lift <= FOLDED ? LEAN * (1 - lift / FOLDED) : (90 * (lift - FOLDED)) / (1 - FOLDED);
};

/** The paper runs a little ahead of the finger, or a whole page would take a whole screen twice over. */
const AHEAD = 1.2;

/** A foot that has been pulled so far up: how much is rolled, so that the foot is under the finger. */
export const liftOf = (pull: number): number => {
  'worklet';
  if (pull <= 0) return 0;
  const x = (-1.47 + Math.sqrt(2.1609 + 2.12 * pull * AHEAD)) / 1.06;
  return clamp(x * FOLDED, 0, 1);
};

export const pullOf = (lift: number): number => {
  'worklet';
  const x = Math.max(0, lift) / FOLDED;
  return (x * (1.47 + 0.53 * x)) / AHEAD;
};

/** The first of a pull down brings the page before up over the wire; then its fold comes down with the finger. */
const OVER = 0.06;
export const liftComing = (pull: number): number => {
  'worklet';
  if (pull <= OVER) return 1 - (1 - FOLDED) * clamp(pull / OVER, 0, 1);
  return clamp((1 - (pull - OVER) * AHEAD) * FOLDED, 0, 1);
};

/** Past the last page there is nothing to turn to: it gives a little. */
const GIVES = 0.09;

/**
 * Where a finger has it. `from` is where it was taken hold of, `pull` is up from
 * there (down is less than nothing), and `first` and `last` are the ends.
 */
export function heldAt(from: number, pull: number, first: number, last: number): number {
  'worklet';
  const place = Math.floor(from + 1e-4);
  const lift = Math.max(0, from - place);
  if (lift > 1e-3) return place + liftOf(pullOf(lift) + pull);
  if (pull >= 0) return place + (place < last ? liftOf(pull) : GIVES * (1 - Math.exp(-3 * pull)));
  return place > first ? place - 1 + liftComing(-pull) : place;
}

/** Where a finger was, and when, by a clock that is never put back. */
export interface Touch {
  at: number;
  x: number;
  y: number;
}

/** How long before its last movement counts towards how fast it was let go. */
const LATELY = 100;
/** Still for this long and then let go, it was not thrown. */
const PAUSED = 150;

/** With one more movement, and without what is too long ago to matter: one from before then is kept, to measure from. */
export function felt(touches: readonly Touch[], now: Touch): Touch[] {
  'worklet';
  const was = touches[touches.length - 1];
  if (was && was.x === now.x && was.y === now.y) return touches as Touch[];
  const since = touches.filter(({ at }) => at >= now.at - LATELY);
  const older = touches[touches.length - since.length - 1];
  return older ? [older, ...since, now] : [...since, now];
}

/**
 * How fast it was going over the last moments, in points a second: from where it
 * was then to where it ended up, not by any one movement. A phone that is busy
 * tells of few of them, or of all at once, and of the letting go a little late.
 */
export function speedOf(touches: readonly Touch[], letGo: number): { x: number; y: number } {
  'worklet';
  const end = touches[touches.length - 1];
  if (!end || letGo - end.at > PAUSED) return { x: 0, y: 0 };
  let began = touches[0]!;
  for (let i = 1; i < touches.length; i++) {
    const [a, b] = [touches[i - 1]!, touches[i]!];
    if (b.at <= end.at - LATELY) began = b;
    else if (a.at < end.at - LATELY) {
      const part = (end.at - LATELY - a.at) / (b.at - a.at);
      began = { at: end.at - LATELY, x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
      break;
    }
  }
  // Never as if in less than a frame.
  const took = Math.max(16, end.at - began.at) / 1000;
  return { x: (end.x - began.x) / took, y: (end.y - began.y) / took };
}

/** Faster than this is a flick, in points a second. A slow pull is under 150. */
const FLICKED = 180;
/** And it has gone this far, so that a tap that slips is not one. */
const ENOUGH = 24;
/** Pulled this much of a page, and let go gently, it goes on. */
const WELL_OVER = 0.2;

/**
 * Let go: the place it goes on to. `goal` is where it was already going when it
 * was taken hold of, so that each of several flicks counts. `gone` is up, in
 * points, all the way from where the finger came down; `pull` is the same as a
 * share of the page; `speed` is up, in points a second.
 */
export function letGoAt({ from, goal, gone, pull, speed, first, last }: {
  from: number;
  goal: number;
  gone: number;
  pull: number;
  speed: number;
  first: number;
  last: number;
}): number {
  'worklet';
  let to = goal;
  if (Math.abs(speed) >= FLICKED && Math.abs(gone) >= ENOUGH) {
    // Thrown back the way it came, it stays.
    if (speed > 0 === gone > 0) to = goal + (gone > 0 ? 1 : -1);
  } else if (Math.abs(pull) > WELL_OVER) {
    const start = Math.floor(from + 1e-4);
    if (pull > 0) to = start + 1;
    else to = from - start > 1e-3 ? start : start - 1;
  }
  return clamp(to, first, last);
}
