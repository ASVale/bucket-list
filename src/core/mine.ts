/**
 * Whose doing is it? The example lists arrive with ticks, ratings and notes so
 * that they look alive, and in a group somebody else may see to an errand, or have
 * done a thing before the person joined. None
 * of that is the person's own, so nothing they are credited with counts it.
 *
 * A thing done with a group may be on two of the person's lists: the group's and their
 * own. It is counted on their own, so on the group's list it carries `passedOn` and is
 * left out here too (`social/groupLists.ts`).
 *
 * The rule: such an entry carries `from`. Any change the person makes to it (a
 * rating, a note, a picture, a date, un-ticking) makes the whole entry theirs, for good.
 */
import type { TrackerSeed } from './tracker';
import type { CollectionId, Entry, ItemId, Tracker } from './types';

const isDone = (entry: Entry | undefined): entry is Entry => entry?.status === 'done';

/** The same tracker with each done entry that `when` picks marked as not theirs. */
function mark(tracker: Tracker, from: NonNullable<Entry['from']>, when: (entry: Entry) => boolean): Tracker {
  const entries = { ...tracker.entries };
  let marked = false;
  for (const [id, entry] of Object.entries(entries)) {
    if (!isDone(entry) || entry.from || !when(entry)) continue;
    entries[id] = { ...entry, from };
    marked = true;
  }
  return marked ? { ...tracker, entries } : tracker;
}

/** Everything done on it came with the example. For a list as it ships. */
export const asExample = (tracker: Tracker): Tracker => mark(tracker, 'example', () => true);

/** This one was ticked by somebody else in a group. */
export const tickedByAnother = (tracker: Tracker, itemId: ItemId): Tracker =>
  mark(tracker, 'shared', (entry) => entry.itemId === itemId);

/**
 * For lists saved before examples were marked: an entry that is still exactly
 * as it shipped is an example. One rated, noted or dated since is not.
 */
export function markUntouched(tracker: Tracker, { done = [] }: TrackerSeed): Tracker {
  const shipped = new Map(done.map((one) => [one.itemId, one]));
  return mark(tracker, 'example', ({ itemId, doneAt, sentiment, note }) => {
    const seed = shipped.get(itemId);
    return seed !== undefined && seed.doneAt === doneAt && seed.sentiment === sentiment && seed.note === note;
  });
}

const same = (a: Entry, b: Entry) =>
  a.status === b.status && a.doneAt === b.doneAt && a.sentiment === b.sentiment &&
  a.note === b.note && a.pictures?.[0]?.id === b.pictures?.[0]?.id && a.visits === b.visits && a.due?.on === b.due?.on && a.due?.at === b.due?.at;

/**
 * The person changed `before` into `after`: whatever they touched is theirs
 * now. `itemId` says which one they meant, for a change that leaves it looking
 * the same, such as giving it the rating it had.
 */
export function claim(before: Tracker, after: Tracker, itemId?: ItemId): Tracker {
  if (after.entries === before.entries) return after;
  let entries: Tracker['entries'] | null = null;
  for (const [id, entry] of Object.entries(after.entries)) {
    const old = before.entries[id];
    if (entry.viaGroup && old?.viaGroup && entry.doneAt !== old.doneAt) {
      const { viaGroup: _ours, ...theirs } = entry;
      entries ??= { ...after.entries };
      entries[id] = theirs;
    }
    if (!entry.from || entry === old || !old?.from) continue;
    if (id !== itemId && same(entry, old)) continue;
    entries ??= { ...after.entries };
    const { from: _notTheirs, ...theirs } = entries[id];
    entries[id] = theirs;
  }
  return entries ? { ...after, entries } : after;
}

/** How many things on a list were done before the person ever saw it. */
export const examplesOn = (tracker: Tracker | undefined): number =>
  Object.values(tracker?.entries ?? {}).filter((entry) => isDone(entry) && entry.from === 'example').length;

type Kept = WeakMap<object, unknown>;
const caches: Record<'own' | 'withExamples', Kept> = { own: new WeakMap(), withExamples: new WeakMap() };

function once<T extends object>(cache: Kept, key: T, make: () => T): T {
  let made = cache.get(key) as T | undefined;
  if (!made) cache.set(key, (made = make()));
  return made;
}

/**
 * A list with only what the person did themselves. The same tracker always
 * gives the same answer, and gives itself when it is all theirs. The rankings
 * are left whole, so a score reads as it does on the list.
 * @param withExamples count the examples too (the demo history switch)
 */
export function ownProgress(tracker: Tracker, withExamples = false): Tracker {
  return once(caches[withExamples ? 'withExamples' : 'own'], tracker, () => {
    const all = Object.entries(tracker.entries);
    const own = all.filter(
      ([, entry]) => !isDone(entry) || (!entry.passedOn && (!entry.from || (withExamples && entry.from === 'example'))),
    );
    return own.length === all.length ? tracker : { ...tracker, entries: Object.fromEntries(own) };
  });
}

/** The same for every list at once. */
export function ownTrackers(
  trackers: Record<CollectionId, Tracker>,
  withExamples = false,
): Record<CollectionId, Tracker> {
  return once(caches[withExamples ? 'withExamples' : 'own'], trackers, () =>
    Object.fromEntries(Object.entries(trackers).map(([id, tracker]) => [id, ownProgress(tracker, withExamples)])),
  );
}
