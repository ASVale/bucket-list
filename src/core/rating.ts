import type { ItemId, Sentiment } from './types';

/**
 * Rating works in two steps:
 *  1. "How was it?" puts the item in a band (loved / liked / meh).
 *  2. "Better or worse than X?" questions place it among the other items in
 *     that band by binary search, so it never takes more than
 *     `maxComparisons(n)` questions.
 * A score out of 10 is then read off the item's position. Nobody types a number.
 */

export type Ratings = Record<Sentiment, ItemId[]>;

/** Score range of each band as [low, high]. An item's score is > low and <= high. */
export const BANDS: Record<Sentiment, readonly [number, number]> = {
  loved: [7, 10],
  liked: [4, 7],
  meh: [1, 4],
};

export const SENTIMENTS: readonly Sentiment[] = ['loved', 'liked', 'meh'];

/** An in-progress placement of one item inside a band. */
export interface Comparison {
  itemId: ItemId;
  sentiment: Sentiment;
  /** The band's other items, best first, frozen when the rating began. */
  others: ItemId[];
  /** The item belongs somewhere in others[lo..hi], i.e. at an index lo..hi. */
  lo: number;
  hi: number;
}

export type Verdict = 'better' | 'worse';

export function beginRating(ratings: Ratings, itemId: ItemId, sentiment: Sentiment): Comparison {
  const others = ratings[sentiment].filter((id) => id !== itemId);
  return { itemId, sentiment, others, lo: 0, hi: others.length };
}

/** The item to compare against next, or null when the placement is settled. */
export function opponent(comparison: Comparison): ItemId | null {
  if (comparison.lo >= comparison.hi) return null;
  return comparison.others[Math.floor((comparison.lo + comparison.hi) / 2)];
}

/** Record whether the item being rated is better or worse than `opponent()`. */
export function answer(comparison: Comparison, verdict: Verdict): Comparison {
  if (comparison.lo >= comparison.hi) return comparison;
  const mid = Math.floor((comparison.lo + comparison.hi) / 2);
  return verdict === 'better' ? { ...comparison, hi: mid } : { ...comparison, lo: mid + 1 };
}

export function isSettled(comparison: Comparison): boolean {
  return comparison.lo >= comparison.hi;
}

/**
 * Write the placement into the ratings. Works at any point: an unsettled
 * comparison (the user skipped the rest) lands at the best position it could
 * still have reached. The item is removed from any band it was in before.
 */
export function commitRating(ratings: Ratings, comparison: Comparison): Ratings {
  const without: Ratings = {
    loved: ratings.loved.filter((id) => id !== comparison.itemId),
    liked: ratings.liked.filter((id) => id !== comparison.itemId),
    meh: ratings.meh.filter((id) => id !== comparison.itemId),
  };
  // Rebuild the band from the frozen order, keeping any ids added since.
  const current = without[comparison.sentiment];
  const frozen = comparison.others.filter((id) => current.includes(id));
  const added = current.filter((id) => !frozen.includes(id));
  // The item goes directly above the first opponent it is known to beat that
  // still exists. (`lo` indexes the frozen list as it was when rating began,
  // and items may have been removed from the band since.)
  const below = comparison.others.slice(comparison.lo).find((id) => frozen.includes(id));
  const index = below === undefined ? frozen.length : frozen.indexOf(below);
  const band = [...frozen.slice(0, index), comparison.itemId, ...frozen.slice(index), ...added];
  return { ...without, [comparison.sentiment]: band };
}

/** Remove an item's rating entirely. */
export function clearRating(ratings: Ratings, itemId: ItemId): Ratings {
  return {
    loved: ratings.loved.filter((id) => id !== itemId),
    liked: ratings.liked.filter((id) => id !== itemId),
    meh: ratings.meh.filter((id) => id !== itemId),
  };
}

export function sentimentOf(ratings: Ratings, itemId: ItemId): Sentiment | undefined {
  return SENTIMENTS.find((sentiment) => ratings[sentiment].includes(itemId));
}

/**
 * Score out of 10, to one decimal place, or undefined if the item is unrated.
 * The best item in a band scores the top of the band; the rest are spaced
 * evenly down towards (never reaching) the bottom of the band.
 */
export function scoreOf(ratings: Ratings, itemId: ItemId): number | undefined {
  const sentiment = sentimentOf(ratings, itemId);
  if (!sentiment) return undefined;
  const band = ratings[sentiment];
  const [low, high] = BANDS[sentiment];
  const index = band.indexOf(itemId);
  const score = high - ((high - low) * index) / band.length;
  // Rounding must not push a score down onto the band's low bound, which
  // belongs to the band below. (One decimal place gives a 3-point band 30
  // distinct values, so in bands of more than 30 items neighbours can tie.)
  return Math.max(Math.round(score * 10) / 10, Math.round((low + 0.1) * 10) / 10);
}

/** The most questions needed to place an item among `others` existing items. */
export function maxComparisons(others: number): number {
  return others <= 0 ? 0 : Math.ceil(Math.log2(others + 1));
}
