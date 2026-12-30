import type { ItemId } from '../types';

export interface DealOptions {
  /** How many to deal, or 'all'. */
  count: number | 'all';
  /** Ids dealt in earlier hands; none comes round again… */
  seen?: Iterable<ItemId>;
  /** …until every one has been dealt, when the pile is shuffled again. */
  rng?: () => number;
}

export interface DealtHand {
  /** What to vote on, in the order it is shown to everyone. */
  ids: ItemId[];
  /** The `seen` to pass to the next deal. */
  seen: ItemId[];
  /** True when the pile ran out during this deal and was shuffled again. */
  reshuffled: boolean;
}

/** Fisher–Yates, on a copy. */
function shuffled<T>(list: readonly T[], rng: () => number): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Deal a hand to vote on. Dealing again with the returned `seen` turns up
 * different items until all of them have been out; a hand that empties the pile
 * is filled up from the reshuffled rest, and never holds the same item twice.
 */
export function dealHand(ids: readonly ItemId[], { count, seen = [], rng = Math.random }: DealOptions): DealtHand {
  const pile = [...new Set(ids)];
  const size = count === 'all' ? pile.length : Math.min(pile.length, Math.max(0, Math.floor(count)));
  const inPile = new Set(pile);
  const before = [...new Set(seen)].filter((id) => inPile.has(id));
  const gone = new Set(before);
  const fresh = shuffled(pile.filter((id) => !gone.has(id)), rng);

  if (fresh.length >= size) {
    const hand = fresh.slice(0, size);
    return { ids: hand, seen: [...before, ...hand], reshuffled: false };
  }
  const hand = [...fresh, ...shuffled(before, rng).slice(0, size - fresh.length)];
  return { ids: hand, seen: hand, reshuffled: true };
}
