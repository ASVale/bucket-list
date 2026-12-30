import type { ItemId, ItemView } from './types';

/**
 * Which items "pick for me" may choose from. `todo` is the shortlist, or
 * everything still to do when nothing on the shortlist qualifies; `undone` is
 * everything still to do, shortlisted or not; `both` is everything there is.
 * On a list with no shortlist of its own `todo` and `undone` are the same.
 */
export type PickPool = 'todo' | 'undone' | 'done' | 'both';

export interface PickOptions {
  /** Default 'todo': what you mean to do. */
  pool?: PickPool;
  /** Extra narrowing, e.g. the filters currently applied to the list. */
  filter?: (item: ItemView) => boolean;
  /** Ids already offered in this session; they are not offered again… */
  seen?: Iterable<ItemId>;
  /** …until every candidate has been offered, when the cycle starts over. */
  rng?: () => number;
}

export interface PickResult {
  /** The chosen item, or null when nothing matches the pool and filter. */
  item: ItemView | null;
  /** How many items matched the pool and filter. */
  candidates: number;
  /** The `seen` set to pass to the next roll. */
  seen: ItemId[];
  /** True when every candidate had been seen and the cycle started over. */
  wrapped: boolean;
}

export function candidatesFor(views: readonly ItemView[], options: PickOptions = {}): ItemView[] {
  const pool = options.pool ?? 'todo';
  const status = pool === 'undone' ? 'todo' : pool;
  const candidates = views.filter(
    (view) => (status === 'both' || view.status === status) && (options.filter?.(view) ?? true),
  );
  if (pool !== 'todo') return candidates;
  const chosen = candidates.filter((view) => view.shortlisted);
  return chosen.length > 0 ? chosen : candidates;
}

/**
 * Pick one item at random. Rolling again with the returned `seen` never
 * repeats an item until all candidates have come up; when the cycle starts
 * over, the item offered last is not offered first (unless it is the only one).
 */
export function pick(views: readonly ItemView[], options: PickOptions = {}): PickResult {
  const rng = options.rng ?? Math.random;
  const candidates = candidatesFor(views, options);
  if (candidates.length === 0) {
    return { item: null, candidates: 0, seen: [], wrapped: false };
  }

  const candidateIds = new Set(candidates.map((view) => view.id));
  // Forget seen ids that no longer qualify (ticked off, filtered out).
  const seen = [...new Set(options.seen ?? [])].filter((id) => candidateIds.has(id));

  let fresh = candidates.filter((view) => !seen.includes(view.id));
  let wrapped = false;
  let carried: ItemId[] = seen;
  if (fresh.length === 0) {
    wrapped = true;
    const last = seen[seen.length - 1];
    // Counted by item: in a hat, one thing may have several slips.
    fresh = candidateIds.size > 1 ? candidates.filter((view) => view.id !== last) : candidates;
    carried = [];
  }

  const index = Math.min(fresh.length - 1, Math.max(0, Math.floor(rng() * fresh.length)));
  const item = fresh[index];
  return { item, candidates: candidates.length, seen: [...carried, item.id], wrapped };
}
