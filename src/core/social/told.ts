/**
 * What somebody writes about a thing, where it was written, and what a group is told.
 *
 * A note and a rating on a group's list are for its members to see, and so are those on
 * a person's own list that is linked to it, unless that list is Private. Pictures and
 * later visits cross between the two lists as well, but no group is ever told of them.
 *
 * The same words are often on both lists. Where they are a copy they say so (`copied`),
 * and a group is told of them only from the list they were written on. So a list made
 * Private takes back exactly what came from it, and what was written in one group is
 * not told to another. `private.group_words` in the database gives the same answers.
 */
import { scoreOf } from '../rating';
import type { Entry, HeldBack, ItemId, Sentiment, Tracker } from '../types';

/** What goes from one of two linked lists to the other. */
export const CROSSING = ['note', 'sentiment', 'pictures', 'visits'] as const;
export type Crossing = (typeof CROSSING)[number];
/** What a group is told of. */
export type Telling = Extract<Crossing, 'note' | 'sentiment'>;

/** What a person thought of one thing, as their group sees it. */
export interface Words {
  note?: string;
  sentiment?: Sentiment;
  /** Out of 10, as on the list it was rated on. */
  score?: number;
}

export const isCopy = (entry: Entry | undefined, field: Crossing): boolean => entry?.copied?.includes(field) === true;
const heldIn = (entry: Entry | undefined, field: Crossing): HeldBack | undefined =>
  field === 'note' || field === 'sentiment' ? entry?.held?.[field] : undefined;

/** Say of one thing written on an entry whether it is a copy, and whether it is held back. */
export function markWords(entry: Entry, field: Crossing, copy: boolean, heldBack?: HeldBack): Entry {
  const { copied = [], held = {}, ...rest } = entry;
  const there = entry[field] !== undefined;
  const copies = copied.filter((one) => one !== field).concat(copy && there ? [field] : []);
  const { [field as Telling]: _was, ...others } = held;
  const holds = heldBack && there ? { ...others, [field]: heldBack } : others;
  return { ...rest, ...(copies.length > 0 && { copied: copies }), ...(Object.keys(holds).length > 0 && { held: holds }) };
}

/** The marks that go with a field when it is copied from `entry`. */
export const heldOf = heldIn;

/**
 * The person changed `before` into `after` themselves: what they changed was written here,
 * and is no copy. A new rating is for whoever the page said would see it. An old note that
 * they add to stays held back, because what was there still is.
 * @param again they gave it a rating, though it may be the one it had
 */
export function writtenHere(before: Entry | undefined, after: Entry, again = false): Entry {
  if (!after.copied && !after.held) return after;
  let entry = after;
  for (const field of CROSSING) {
    const changed = before?.[field] !== after[field] || (field === 'sentiment' && again);
    if (changed) entry = markWords(entry, field, false, field === 'note' ? heldIn(after, field) : undefined);
  }
  return entry;
}

/** An example has become the person's by what they changed on it. The words that came with it are not theirs to tell anybody. */
export const exampleWords = (before: Entry, after: Entry, again = false): Entry =>
  (['note', 'sentiment'] as const).reduce((entry, field) =>
    (before[field] === after[field] && !(field === 'sentiment' && again) ? markWords(entry, field, isCopy(entry, field), 'kept') : entry), after);

/** The same marks on an entry made anew from `before`, for whatever of it is still there. */
export const keepMarks = (before: Entry, entry: Entry): Entry => (!before.copied && !before.held ? entry
  : CROSSING.reduce((next, field) => markWords(next, field, isCopy(before, field), heldIn(before, field)), entry));

/** Whether a group may be told of this from the list this entry is on. What came with an example is nobody's. */
export const isTold = (entry: Entry | undefined, field: Telling): entry is Entry =>
  entry !== undefined && entry[field] !== undefined && !entry.from && !isCopy(entry, field) && !heldIn(entry, field);

/**
 * What a group is told that one member thought.
 * @param group the group's list, as that member has it
 * @param own their own list that it is linked to; null if they have none, or it is Private
 */
export function wordsForGroup(group: Tracker, own: Tracker | null): Record<ItemId, Words> {
  const from = (field: Telling, id: ItemId) => [group, own].find((one) => isTold(one?.entries[id], field)) ?? null;
  const ids = new Set([...Object.keys(group.entries), ...Object.keys(own?.entries ?? {})]);
  return Object.fromEntries([...ids].flatMap((id): [ItemId, Words][] => {
    const note = from('note', id)?.entries[id].note;
    const rated = from('sentiment', id);
    const score = rated ? scoreOf(rated.ratings, id) : undefined;
    if (!note && !rated) return [];
    return [[id, { ...(note && { note }), ...(rated && { sentiment: rated.entries[id].sentiment, ...(score !== undefined && { score }) }) }]];
  }));
}

/** Notes and ratings written while the app still said that nobody saw them, and not yet asked about. A copy is not counted twice. */
export function unasked(tracker: Tracker): { notes: number; ratings: number } {
  const all = Object.values(tracker.entries).filter((entry) => entry.held);
  return {
    notes: all.filter((entry) => entry.note && entry.held?.note === 'unasked' && !isCopy(entry, 'note')).length,
    ratings: all.filter((entry) => entry.sentiment && entry.held?.sentiment === 'unasked' && !isCopy(entry, 'sentiment')).length,
  };
}

function mapEntries(tracker: Tracker, change: (entry: Entry) => Entry): Tracker {
  let changed = false;
  const entries = Object.fromEntries(Object.entries(tracker.entries).map(([id, entry]) => {
    const next = change(entry);
    changed ||= next !== entry;
    return [id, next];
  }));
  return changed ? { ...tracker, entries } : tracker;
}

/** For lists from before 31 December 2026: every note and rating on them was promised to nobody. */
export const holdBack = (tracker: Tracker): Tracker => mapEntries(tracker, (entry) => {
  if (entry.from === 'example' || entry.held || !(entry.note || entry.sentiment)) return entry;
  return { ...entry, held: { ...(entry.note && { note: 'unasked' }), ...(entry.sentiment && { sentiment: 'unasked' }) } };
});

/** For two linked lists from before then: what is the same on both is taken to have been written on the person's own. */
export const markCopies = (group: Tracker, own: Tracker): Tracker => mapEntries(group, (entry) =>
  CROSSING.reduce((next, field) => (entry[field] !== undefined && JSON.stringify(entry[field]) === JSON.stringify(own.entries[entry.itemId]?.[field])
    ? markWords(next, field, true, heldIn(entry, field)) : next), entry));

/** They have been asked: share what was held back, or keep it to themselves for good. */
export const answerHeld = (tracker: Tracker, share: boolean): Tracker => mapEntries(tracker, (entry) => {
  if (!entry.held || !Object.values(entry.held).includes('unasked')) return entry;
  const { held, ...rest } = entry;
  const left = Object.entries(held).flatMap(([field, how]) => (how === 'kept' || !share ? [[field, 'kept']] : []));
  return left.length > 0 ? { ...rest, held: Object.fromEntries(left) } : rest;
});

/** No longer held back. A copy is still a copy. */
export const stopHolding = (tracker: Tracker, itemId: ItemId, field: Telling): Tracker => mapEntries(tracker, (entry) =>
  entry.itemId === itemId && heldIn(entry, field) ? markWords(entry, field, isCopy(entry, field)) : entry);

/** Told from this list from now on, as if it had been written here. */
export const tell = (tracker: Tracker, itemId: ItemId, field: Telling): Tracker => mapEntries(tracker, (entry) =>
  entry.itemId === itemId && (isCopy(entry, field) || heldIn(entry, field)) ? markWords(entry, field, false) : entry);
