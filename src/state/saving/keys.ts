/**
 * Where the lists are on the device.
 *
 *  - bucket-list/lists: the index. Which lists there are, in what order, and
 *    which writing of each is the one that counts.
 *  - bucket-list/list/<id>/<n>: a list as it was at the nth writing.
 *  - bucket-list/list/<id>/<n>-<i>: the ith part of one too long for one key.
 *
 * Nothing under a list's keys is ever written over: a change is a new key, and
 * the old one goes once the index no longer needs it.
 */
export const INDEX_KEY = 'bucket-list/lists';
const LIST_KEYS = 'bucket-list/list/';
/** The lists as they were just before they first went to an account: see `src/services/sync/copy.ts`. */
export const COPY_KEYS = 'bucket-list/list-copy/';
/** Everything together, as it was kept until 29 December 2026. Read once, and then removed. */
export const LEGACY_KEY = 'bucket-list/trackers';

export const headKey = (id: string, gen: number) => `${LIST_KEYS}${id}/${gen}`;
export const partKey = (id: string, name: string) => `${LIST_KEYS}${id}/${name}`;

export interface ListKey {
  key: string;
  id: string;
  gen: number;
  /** Null for a head. */
  part: number | null;
}

/** An id may have a slash in it, so what comes after the last one is what counts. */
export function parseKey(key: string): ListKey | null {
  if (!key.startsWith(LIST_KEYS)) return null;
  const at = key.lastIndexOf('/');
  const id = key.slice(LIST_KEYS.length, at);
  const [, gen, part] = /^(\d+)(?:-(\d+))?$/.exec(key.slice(at + 1)) ?? [];
  if (!id || gen === undefined) return null;
  return { key, id, gen: Number(gen), part: part === undefined ? null : Number(part) };
}

/** The key holds lists, or says something about them. */
export const isListKey = (key: string) =>
  key === INDEX_KEY || key === LEGACY_KEY || key.startsWith(LIST_KEYS) || key.startsWith(COPY_KEYS);
