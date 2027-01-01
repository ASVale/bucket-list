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
import { exampleWords, writtenHere } from './social/told';
import type { TrackerSeed } from './tracker';
import type { Collection, CollectionId, Entry, ItemId, Tracker } from './types';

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
    if (entry !== old && (entry.copied || entry.held)) {
      const now: Tracker['entries'] = entries ?? after.entries;
      const marked = writtenHere(old, now[id], id === itemId && entry.sentiment !== undefined);
      if (marked !== now[id]) entries = { ...now, [id]: marked };
    }
    if (!entry.from || entry === old || !old?.from) continue;
    if (id !== itemId && same(entry, old)) continue;
    entries ??= { ...after.entries };
    const { from, ...theirs } = entries[id];
    entries[id] = from === 'example' ? exampleWords(old, theirs, id === itemId && entry.sentiment !== undefined) : theirs;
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

/** As much as is read here of what a device knows about a list. The list store's `ListMeta` has all of it. */
export interface KeptAs {
  origin: string;
  visibility: string;
  archived: boolean;
}

const alike = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);
/** There is nothing on it, apart from a date to do it by. */
const isBlank = (entry: Entry | undefined): boolean =>
  !entry || (entry.status === 'todo' && Object.entries(entry).every(([key, value]) => key === 'itemId' || key === 'status' || key === 'due' || value === undefined));

/**
 * Whether a list is one of the app's examples and the person has done nothing with it at
 * all, so that it can go, or be left out of their account, and nobody would miss it.
 * Anything that is not plainly as it came counts as touched.
 * @param shipped the same list as it comes with the app: undefined if it does not
 * @param pinned whether they have pinned it to their home page
 */
export function isUntouchedExample(
  here: { collection: Collection; tracker: Tracker; meta: KeptAs }, shipped: { collection: Collection; tracker: Tracker } | undefined, pinned: boolean,
): boolean {
  const { collection, tracker, meta } = here;
  if (!shipped || pinned || meta.origin !== 'sample' || meta.archived !== false || meta.visibility !== 'groups') return false;
  const came = shipped.tracker;
  const sameList = (['id', 'title', 'kind', 'formId', 'ranked', 'sharedWith', 'items'] as const).every((field) => alike(collection[field], shipped.collection[field]))
    && (['done', 'todo', 'noun'] as const).every((word) => collection.wording[word] === shipped.collection.wording[word]);
  if (!sameList) return false;
  const sameProgress = (['queue', 'customItems', 'order', 'target', 'rounds', 'lookBack', 'shortlistedAt'] as const).every((field) => alike(tracker[field], came[field]))
    && (['loved', 'liked', 'meh'] as const).every((band) => alike(tracker.ratings[band], came.ratings[band]))
    && alike([...(tracker.shortlist ?? [])].sort(), [...(came.shortlist ?? [])].sort());
  if (!sameProgress) return false;
  // Whatever they touch loses its mark: see `claim`. When it was done is not compared, as some of the dates move with the day.
  const moved = new Set<string>();
  const untouched = [...new Set([...Object.keys(tracker.entries), ...Object.keys(came.entries)])].every((id) => {
    const [now, then] = [tracker.entries[id], came.entries[id]];
    if (now?.from === 'example') return then?.from === 'example';
    if (!isBlank(now) || !isBlank(then)) return false;
    if (now?.due || then?.due) moved.add(now?.due && then?.due ? `${Date.parse(now.due.on) - Date.parse(then.due.on)}${now.due.at === then.due.at ? '' : ' at another time'}` : 'one only');
    return true;
  });
  // Nor are dates to do things by, which are so long after the day the app was first opened. But they have all moved alike.
  return untouched && (moved.size === 0 || (moved.size === 1 && /^-?\d+$/.test([...moved][0])));
}
