/** Comparing two people's progress on the same list. */
import type { ItemId, Status } from '../types';

/** Anything with entries: a `Tracker`, or a friend's shared progress. */
export interface Progress {
  entries: Record<ItemId, { status: Status }>;
}

export interface Overlap {
  /** Item ids in list order. */
  both: ItemId[];
  onlyA: ItemId[];
  onlyB: ItemId[];
  neither: ItemId[];
}

/**
 * Compare two people over the items of a list. Items either of them typed in
 * for themselves are not in `items`, so they are left out.
 */
export function overlap(items: readonly { id: ItemId }[], a: Progress, b: Progress): Overlap {
  const result: Overlap = { both: [], onlyA: [], onlyB: [], neither: [] };
  for (const { id } of items) {
    const doneA = a.entries[id]?.status === 'done';
    const doneB = b.entries[id]?.status === 'done';
    result[doneA ? (doneB ? 'both' : 'onlyA') : doneB ? 'onlyB' : 'neither'].push(id);
  }
  return result;
}

/**
 * The comparison in words, where A is the reader and B is `name`. Lines that
 * would say "0" are left out.
 */
export function overlapLines(result: Overlap, name: string): string[] {
  const lines: string[] = [];
  if (result.both.length > 0) lines.push(`You've both done ${result.both.length}`);
  if (result.onlyB.length > 0) lines.push(`${name} has done ${result.onlyB.length} you haven't`);
  if (result.onlyA.length > 0) lines.push(`You've done ${result.onlyA.length} ${name} hasn't`);
  if (result.neither.length > 0) lines.push(`Neither of you has done ${result.neither.length}`);
  return lines;
}
