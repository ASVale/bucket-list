import type { ItemView, Sentiment } from '../types';

export interface RatingSpread {
  counts: Record<Sentiment, number>;
  rated: number;
  /** Done but never rated. */
  unrated: number;
}

/** How many were loved, liked and meh. Null when nothing has been rated. */
export function ratingSpread(items: readonly ItemView[]): RatingSpread | null {
  const done = items.filter((item) => item.status === 'done');
  const counts: Record<Sentiment, number> = { loved: 0, liked: 0, meh: 0 };
  for (const { sentiment } of done) if (sentiment) counts[sentiment] += 1;
  const rated = counts.loved + counts.liked + counts.meh;
  return rated === 0 ? null : { counts, rated, unrated: done.length - rated };
}

const rated = (items: readonly ItemView[]) =>
  items.filter((item) => item.status === 'done' && item.score !== undefined);

export interface ScoreColumn {
  /** The middle of the column: 7.5 holds scores that round to it. */
  at: number;
  items: ItemView[];
}

/** Fewer scores than this do not make a spread. */
export const MIN_FOR_SPREAD = 4;

/** Scores gathered to the nearest half, lowest first. Only columns with something in them. */
export function scoreColumns(items: readonly ItemView[]): ScoreColumn[] {
  const scored = rated(items);
  if (scored.length < MIN_FOR_SPREAD) return [];
  const columns = new Map<number, ItemView[]>();
  for (const item of scored) {
    const at = Math.round((item.score as number) * 2) / 2;
    columns.set(at, [...(columns.get(at) ?? []), item]);
  }
  return [...columns].sort(([a], [b]) => a - b).map(([at, list]) => ({ at, items: list }));
}

/**
 * The best few and the worst few, best first in both. The two never overlap:
 * there is no bottom until there are enough scores to have one.
 */
export function extremes(
  items: readonly ItemView[],
  count = 3,
): { top: ItemView[]; bottom: ItemView[] } | null {
  const order = rated(items).sort((a, b) => (b.score as number) - (a.score as number));
  if (order.length < 2) return null;
  const top = order.slice(0, count);
  return { top, bottom: order.length >= count * 2 ? order.slice(-count) : [] };
}
