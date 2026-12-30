/**
 * What things are worth. The rules, in words:
 *
 * - Points come only from doing things and thinking about them afterwards.
 *   Making lists, adding items and making friends are worth badges, not points.
 * - A thing scores once. Unticking takes its points back; re-ticking returns
 *   them, no more.
 * - The first ten things recorded in a day score in full. After that each is
 *   worth three: filling in a lifetime of countries still climbs several
 *   levels, but slower than living through it.
 */
export const POINTS = {
  tick: 10,
  /** Each tick after the first `FULL_TICKS_A_DAY` recorded in one day. */
  tickInBulk: 3,
  rating: 4,
  note: 5,
  pick: 5,
  dueDate: 5,
  /** Finishing a checklist, once a day for each. Its ticks score nothing. */
  checklist: 10,
  quest: 10,
} as const;

export const FULL_TICKS_A_DAY = 10;
/** Randomiser picks, and due dates met, that score in one day. */
export const SCORING_PICKS_A_DAY = 3;
/** Lists shorter than this do not count as finished. */
export const SMALLEST_LIST = 3;

/** Worth of the nth tick recorded in a day (n counts from 1). */
export function tickPoints(nthToday: number): number {
  return nthToday <= FULL_TICKS_A_DAY ? POINTS.tick : POINTS.tickInBulk;
}

/** Bonus for finishing a list of `size` items: 25 plus 2 each, 300 at most. */
export function finishPoints(size: number): number {
  return size < SMALLEST_LIST ? 0 : Math.min(300, 25 + size * 2);
}
