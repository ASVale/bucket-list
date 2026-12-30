/** What of the lists is written to the device, before it is cut up into keys. */
import type { Collection, CollectionId, Item, ItemId, Tracker } from '@/core';

import type { ListMeta } from '../store';

/** What the person changed about an example. The rest comes with the app, so improvements to it still arrive. */
export type SampleChange = Partial<Pick<Collection, 'title' | 'formId' | 'kind' | 'ranked' | 'wording'>> & {
  /** Its items that were changed, as they are now. */
  edited?: Item[];
  /** Its items that were taken off. */
  gone?: ItemId[];
};

export interface Saved {
  trackers: Record<CollectionId, Tracker>;
  /** Lists the user made or saved from the community, in full. */
  lists: Record<CollectionId, Collection>;
  samples: Record<CollectionId, SampleChange>;
  /** Sample lists the user deleted. */
  removed: CollectionId[];
  meta: Record<CollectionId, ListMeta>;
  order: CollectionId[];
}

/** Everything about one list. It is read, written and lost on its own. */
export interface Piece {
  meta?: ListMeta;
  list?: Collection;
  sample?: SampleChange;
  tracker?: Tracker;
}

const PARTS = [['meta', 'meta'], ['lists', 'list'], ['samples', 'sample'], ['trackers', 'tracker']] as const;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function split(saved: Partial<Saved>): Map<CollectionId, Piece> {
  const pieces = new Map<CollectionId, Piece>();
  for (const [from, to] of PARTS) {
    const all = saved[from];
    if (!isRecord(all)) continue;
    for (const [id, value] of Object.entries(all)) {
      // An old file may hold anything. What is not a record is no part of a list.
      if (id === '__proto__' || !isRecord(value)) continue;
      pieces.set(id, { ...pieces.get(id), [to]: value });
    }
  }
  return pieces;
}

export function join(pieces: ReadonlyMap<CollectionId, Piece>, order: CollectionId[], removed: CollectionId[]): Saved {
  const saved: Saved = { trackers: {}, lists: {}, samples: {}, removed, meta: {}, order };
  for (const [id, piece] of pieces) {
    for (const [to, from] of PARTS) if (piece[from]) (saved[to] as Record<string, unknown>)[id] = piece[from];
  }
  return saved;
}

export const samePiece = (a: Piece | undefined, b: Piece): boolean =>
  a !== undefined && a.meta === b.meta && a.list === b.list && a.sample === b.sample && a.tracker === b.tracker;
