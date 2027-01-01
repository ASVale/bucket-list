/**
 * A group's list and a person's own list of the same things.
 *
 * They are two lists. On the person's device each is a collection with a tracker,
 * and a group's list may be linked to one of their own (`personalId`): things are
 * matched by item id. What is done on one reaches the other by these rules and
 * no others:
 *
 *  - A tick on the group's list means "we did it", so it ticks the linked list too.
 *    Each tick is told to it once (`passedOn`), so one taken off there stays off.
 *  - A tick on a person's own list never ticks the group's.
 *  - Un-ticking on the group's takes back only a tick that came from there (`viaGroup`).
 *  - A note, a rating, a picture or a later visit is the person's, and is on both. The
 *    group sees the notes and ratings, and never the pictures or visits: see `told.ts`.
 *  - A Private list gets all that and gives nothing: a tick on the group's still ticks it,
 *    and nothing written on it reaches the group's. Making a list Private takes back what
 *    came from it and leaves what was written on the group's.
 *  - Taking a thing off the group's list takes it from everybody's view of that list, and nobody's
 *    words with it: whatever a member wrote about it there, or gave it, is kept on their own.
 *  - A thing done is counted once. A tick with `passedOn` is counted on the other list,
 *    or nowhere if it was taken off there: see `ownProgress`.
 *
 * Pure: the list store and the tests' stand-in for it both use these.
 */
import { listOrder, untickInPlace } from '../schedule/rounds';
import { withShortlistDates } from '../shortlist';
import { addItem, allItems, reconcile, setDoneAt, tick, untick } from '../tracker';
import type { Collection, CollectionId, Entry, HeldBack, ItemId, Sentiment, Tracker, Visibility } from '../types';
import { answerHeld, CROSSING, heldOf, isCopy, isTold, markWords, stopHolding, tell, unasked, type Crossing, type Telling } from './told';
import { LIMITS } from './validate';
import { canTellGroups } from './visibility';

/** What is known of whose a list is. The list store's `ListMeta` has all of it. */
export interface Sharing {
  visibility: Visibility;
  /** Set exactly when `visibility` is "group": the list is then that group's. */
  groupId?: string;
  /** The list it was made from: a ready-made list's id, or that of the list somebody put in the group. Missing: itself. */
  originId?: CollectionId;
  /** On a group's list, the person's own list it is linked to. Null: they chose to keep the two apart. Missing: they have none. */
  personalId?: CollectionId | null;
  /** On a person's own list, what they have taken off it. That is final: no group's list puts one of these back. */
  tookOff?: readonly ItemId[];
}

/** The lists on a device, or as much of them as these rules read. */
export interface Shelf {
  lists: Record<CollectionId, Collection>;
  trackers: Record<CollectionId, Tracker>;
  meta: Record<CollectionId, Sharing>;
}
type Trackers = Shelf['trackers'];

/** How a tick got onto a group's list, when it was not pressed here. */
export interface Arrived {
  /** Somebody else pressed it, or took it off. */
  byAnother?: boolean;
  /** It does not count for the person: see `countsForMember`. */
  notMine?: boolean;
  /** It was there before they joined, so their own list is not told. */
  early?: boolean;
}

/** A tick on a group's list that ticked the person's own list as well. */
export interface AlsoTicked {
  listId: CollectionId;
  title: string;
  itemId: ItemId;
}

const isDone = (entry: Entry | undefined): entry is Entry => entry?.status === 'done';
const counts = (entry: Entry | undefined): boolean => isDone(entry) && !entry.from && !entry.passedOn;
/** Something of the person's is on it, or it counts for them. */
const isTheirs = (entry: Entry): boolean =>
  counts(entry) || (!entry.from && Boolean(entry.note || entry.pictures?.length || entry.visits?.length || entry.sentiment));
const has = (record: object, id: string) => Object.hasOwn(record, id);
const idsOn = (collection: Collection, tracker: Tracker) => new Set(allItems(collection, tracker).map(({ id }) => id));

export const isGroupList = (meta: Sharing | undefined): boolean => meta?.visibility === 'group';
export const originOf = (meta: Shelf['meta'], id: CollectionId): CollectionId => (has(meta, id) && meta[id].originId) || id;

/** The person's own list that a group's list is linked to, if there is one. */
export function personalOf({ lists, meta }: Pick<Shelf, 'lists' | 'meta'>, groupListId: CollectionId): CollectionId | null {
  const link = has(meta, groupListId) && isGroupList(meta[groupListId]) ? meta[groupListId].personalId : null;
  return link && has(lists, link) && !isGroupList(meta[link]) ? link : null;
}

/** A list of the person's own made from the same list, to link a group's to without asking. */
export function personalCopyOf({ lists, meta }: Pick<Shelf, 'lists' | 'meta'>, originId: CollectionId): CollectionId | null {
  if (has(lists, originId) && !isGroupList(meta[originId])) return originId;
  return Object.keys(lists).find((id) => originOf(meta, id) === originId && !isGroupList(meta[id])) ?? null;
}

/** How many things two lists have in common. They can be linked when it is more than none. */
export function inCommon(one: [Collection, Tracker], other: [Collection, Tracker]): number {
  const ids = idsOn(...one);
  return allItems(...other).filter(({ id }) => ids.has(id)).length;
}

/**
 * Does a tick on a group's list count for this member? Their own always does. One
 * by another means everybody did it, on a list to look back on; on one of errands it
 * is only for whoever saw to it. Nothing from before they joined counts.
 * @param since when they joined, or when ticks began to mean this, whichever is later
 */
export const countsForMember = (tick: { by: string; at: string }, myId: string, since: string, looksBack: boolean): boolean =>
  tick.by === myId || (looksBack && Date.parse(tick.at) > Date.parse(since));

/** Whether what is on this list of the person's own may reach a group's. */
const tellsGroups = (meta: Shelf['meta'], ownId: CollectionId): boolean => has(meta, ownId) && canTellGroups(meta[ownId].visibility);

// --- One item --------------------------------------------------------------------

/** Tick, remembering where it was on a list that starts again. */
export function tickOn(collection: Collection, tracker: Tracker, itemId: ItemId, at: Date): Tracker {
  const next = tick(tracker, itemId, at);
  return next !== tracker && collection.kind === 'checklist' ? { ...next, order: listOrder(collection, tracker) } : next;
}

export const untickOn = (collection: Collection, tracker: Tracker, itemId: ItemId): Tracker =>
  collection.kind === 'checklist' ? untickInPlace(tracker, collection, itemId) : untick(tracker, itemId);

function patch(tracker: Tracker, itemId: ItemId, change: Partial<Entry>): Tracker {
  const entry: Entry = { ...(tracker.entries[itemId] ?? { itemId, status: 'todo' }), ...change };
  for (const key of Object.keys(change) as (keyof Entry)[]) if (entry[key] === undefined) delete entry[key];
  return { ...tracker, entries: { ...tracker.entries, [itemId]: entry } };
}

/** Tick a person's own list because of the group's. Something they had already done keeps its date. */
function giveTick(collection: Collection, own: Tracker, itemId: ItemId, { doneAt, from }: Entry, groupListId: CollectionId): Tracker {
  const old = own.entries[itemId];
  // An example's tick gives way to a real one, and so do its note and the rest, which nobody wrote.
  if (isDone(old) && (!old.from || from)) return own;
  const clear = !isDone(old) ? own
    : patch(untickOn(collection, own, itemId), itemId, { note: undefined, pictures: undefined, visits: undefined });
  return patch(tickOn(collection, clear, itemId, new Date(doneAt ?? 0)), itemId, { viaGroup: groupListId, from });
}

/** The group took a tick back: so does the person's own list, if it came from there and from nowhere else. */
function takeTick(shelf: Shelf, own: Tracker, itemId: ItemId, was: Entry, groupListId: CollectionId, ownId: CollectionId, byAnother: boolean): Tracker {
  const entry = own.entries[itemId];
  if (!isDone(entry) || entry.viaGroup !== groupListId) return own;
  // Another of their groups did it too.
  const other = groupListsOf(shelf, ownId).find((id) => id !== groupListId && isDone(shelf.trackers[id].entries[itemId]));
  if (other) {
    const { doneAt } = shelf.trackers[other].entries[itemId];
    return patch(own, itemId, { viaGroup: other, ...(entry.doneAt === was.doneAt && { doneAt }) });
  }
  // Somebody else cannot take a rating away. It is the person's own tick from now on.
  if (byAnother && entry.sentiment) return patch(own, itemId, { viaGroup: undefined });
  return untickOn(shelf.lists[ownId], own, itemId);
}

const groupListsOf = (shelf: Shelf, ownId: CollectionId): CollectionId[] =>
  Object.keys(shelf.meta).filter((id) => has(shelf.trackers, id) && personalOf(shelf, id) === ownId);

// --- What is the person's own, on both ----------------------------------------------

const WRITTEN = ['note', 'pictures', 'visits'] as const;
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Give an item a rating, or none, placed among the others as it is on the list it comes from. */
function setSentiment(tracker: Tracker, itemId: ItemId, sentiment: Sentiment | undefined, like: Tracker['ratings']): Tracker {
  const without = (ids: ItemId[]) => ids.filter((id) => id !== itemId);
  const ratings = { loved: without(tracker.ratings.loved), liked: without(tracker.ratings.liked), meh: without(tracker.ratings.meh) };
  if (sentiment) {
    const band = ratings[sentiment];
    const worse = new Set(like[sentiment].slice(like[sentiment].indexOf(itemId) + 1));
    const at = band.findIndex((id) => worse.has(id));
    ratings[sentiment] = at === -1 ? [...band, itemId] : [...band.slice(0, at), itemId, ...band.slice(at)];
  }
  return { ...patch(tracker, itemId, { sentiment }), ratings };
}

const markOn = (tracker: Tracker, itemId: ItemId, field: Crossing, copy: boolean, heldBack?: HeldBack): Tracker =>
  ({ ...tracker, entries: { ...tracker.entries, [itemId]: markWords(tracker.entries[itemId], field, copy, heldBack) } });

/** Put one thing written on `from` on the other list too, or take it off there, and say that it is a copy. */
function copyWord(from: Tracker, to: Tracker, itemId: ItemId, field: Crossing): Tracker {
  const entry = from.entries[itemId];
  const next = field === 'sentiment' ? setSentiment(to, itemId, entry?.sentiment, from.ratings) : patch(to, itemId, { [field]: entry?.[field] });
  return markOn(next, itemId, field, true, heldOf(entry, field));
}

/**
 * `itemId` was changed on one list: change it on the other, unless something else is
 * written there. A group's list is given only what was written on the person's own: what
 * they wrote in another group stays with that one.
 */
function shareWords(was: Tracker, now: Tracker, other: Tracker, itemId: ItemId, toGroup: boolean): Tracker {
  const before = was.entries[itemId];
  const after = now.entries[itemId];
  const stays = (field: Crossing) => toGroup && isCopy(after, field);
  let next = other;
  for (const field of WRITTEN) {
    if (same(before?.[field], after?.[field]) || stays(field)) continue;
    const there = next.entries[itemId]?.[field];
    if (there === undefined ? after?.[field] !== undefined : same(there, before?.[field])) next = copyWord(now, next, itemId, field);
  }
  const theirs = next.entries[itemId];
  if (!isDone(before) || !isDone(after) || !isDone(theirs) || stays('sentiment')) return next;
  const rated = before.sentiment !== after.sentiment || (after.sentiment && was.ratings !== now.ratings);
  if (rated && (!theirs.sentiment || theirs.sentiment === before.sentiment)) next = copyWord(now, next, itemId, 'sentiment');
  return next;
}

/** Whatever is written on one list and blank on the other. What came with an example is not the person's. */
function fillWords(from: Tracker, to: Tracker, itemId: ItemId, toGroup: boolean): Tracker {
  const entry = from.entries[itemId];
  if (!entry || entry.from) return to;
  const goes = (field: Crossing) => entry[field] !== undefined && !(toGroup && isCopy(entry, field));
  let next = to;
  for (const field of WRITTEN) {
    if (goes(field) && next.entries[itemId]?.[field] === undefined) next = copyWord(from, next, itemId, field);
  }
  const there = next.entries[itemId];
  return isDone(entry) && goes('sentiment') && isDone(there) && !there.sentiment ? copyWord(from, next, itemId, 'sentiment') : next;
}

/** A group's list without what came to it from the person's own. */
function takeBack(group: Tracker): Tracker {
  let next = group;
  for (const [itemId, entry] of Object.entries(group.entries)) {
    for (const field of CROSSING) {
      if (!isCopy(entry, field)) continue;
      next = field === 'sentiment' ? setSentiment(next, itemId, undefined, next.ratings) : patch(next, itemId, { [field]: undefined });
      next = markOn(next, itemId, field, false);
    }
  }
  return next;
}

// --- After a change ------------------------------------------------------------------

function changedItems(was: Tracker, now: Tracker): ItemId[] {
  if (was.entries === now.entries) return [];
  return [...new Set([...Object.keys(was.entries), ...Object.keys(now.entries)])].filter((id) => was.entries[id] !== now.entries[id]);
}

function fromGroupList(shelf: Shelf, id: CollectionId, was: Tracker, touched: ItemId[], now: Date, how: Arrived): Trackers {
  const ownId = personalOf(shelf, id);
  if (!ownId) return shelf.trackers;
  const { lists, trackers } = shelf;
  let group = trackers[id];
  let own = trackers[ownId];
  const tells = tellsGroups(shelf.meta, ownId);
  const onOwn = idsOn(lists[ownId], own);
  const onGroup = idsOn(lists[id], group);
  for (const itemId of touched) {
    // Taking a thing off the list does not say that it was never done.
    if (!onOwn.has(itemId) || !onGroup.has(itemId)) continue;
    const before = was.entries[itemId];
    const after = group.entries[itemId];
    const ticked = isDone(after) && !isDone(before) && !after.passedOn;
    // One that was not theirs is, once they have rated it or written about it.
    const claimed = isDone(after) && isDone(before) && before.from && !after.from;
    if (ticked || claimed) {
      if (!how.early) own = giveTick(lists[ownId], own, itemId, after, id);
      group = patch(group, itemId, { passedOn: true });
      if (tells) group = fillWords(own, group, itemId, true);
    } else if (isDone(before) && !isDone(after)) {
      own = takeTick(shelf, own, itemId, before, id, ownId, how.byAnother === true);
    } else if (isDone(before) && isDone(after) && before.doneAt !== after.doneAt && after.doneAt) {
      const there = own.entries[itemId];
      if (there?.viaGroup === id && there.doneAt === before.doneAt) own = setDoneAt(own, itemId, new Date(after.doneAt));
    }
    own = shareWords(was, group, own, itemId, false);
  }
  if (own === trackers[ownId]) return group === trackers[id] ? trackers : { ...trackers, [id]: group };
  own = withShortlistDates(lists[ownId], trackers[ownId], own, now);
  const next = { ...shelf, trackers: { ...trackers, [id]: group, [ownId]: own } };
  return fromOwnList(next, ownId, trackers[ownId], changedItems(trackers[ownId], own));
}

/** Only what is written, and only onto what is there: never a tick. From a Private list, nothing. */
function fromOwnList(shelf: Shelf, id: CollectionId, was: Tracker, touched: ItemId[]): Trackers {
  let { trackers } = shelf;
  let own = trackers[id];
  const tells = tellsGroups(shelf.meta, id);
  const onOwn = idsOn(shelf.lists[id], own);
  for (const groupListId of groupListsOf(shelf, id)) {
    let group = trackers[groupListId];
    const onGroup = idsOn(shelf.lists[groupListId], group);
    for (const itemId of touched) {
      if (!onOwn.has(itemId) || !onGroup.has(itemId)) continue;
      if (isDone(own.entries[itemId]) && !isDone(was.entries[itemId])) own = fillWords(group, own, itemId, false);
      if (tells) group = shareWords(was, own, group, itemId, true);
    }
    if (group !== trackers[groupListId]) trackers = { ...trackers, [groupListId]: group };
  }
  return own === trackers[id] ? trackers : { ...trackers, [id]: own };
}

/** Where lists made from the same one are not linked, the first with a thing done counts it and the rest do not. */
function countOnce(shelf: Shelf, id: CollectionId, items: readonly ItemId[]): Trackers {
  const { meta } = shelf;
  let { trackers } = shelf;
  const origin = originOf(meta, id);
  const family = Object.keys(meta).filter((one) => has(trackers, one) && originOf(meta, one) === origin);
  const apart = family.filter((one) => isGroupList(meta[one]) && !personalOf(shelf, one));
  if (family.length < 2 || apart.length === 0) return trackers;
  const others = family.filter((one) => !isGroupList(meta[one]));
  for (const itemId of items) {
    let counted = others.some((one) => counts(trackers[one].entries[itemId]));
    for (const one of apart) {
      const entry = trackers[one].entries[itemId];
      if (!isDone(entry) || entry.from) continue;
      if (Boolean(entry.passedOn) !== counted) trackers = { ...trackers, [one]: patch(trackers[one], itemId, { passedOn: counted || undefined }) };
      counted = true;
    }
  }
  return trackers;
}

/**
 * One list has changed, from `was`: every tracker as it should be after that. Gives
 * back the same object when nothing else has to change, which is nearly always.
 */
export function follow(shelf: Shelf, id: CollectionId, was: Tracker, now: Date, how: Arrived = {}): Trackers {
  if (!Object.values(shelf.meta).some(isGroupList)) return shelf.trackers;
  const touched = changedItems(was, shelf.trackers[id]);
  if (touched.length === 0) return shelf.trackers;
  const trackers = isGroupList(shelf.meta[id])
    ? fromGroupList(shelf, id, was, touched, now, how)
    : fromOwnList(shelf, id, was, touched);
  return countOnce({ ...shelf, trackers }, id, touched);
}

// --- Linking ---------------------------------------------------------------------------

/**
 * A group's list has just been linked to one of the person's own, as `meta` says. What the group did that counts for them is ticked there; what it had done
 * before they joined is not. Both then have whatever they had written on either, but
 * nothing of a Private list's is on the group's.
 */
function joinUp(shelf: Shelf, groupListId: CollectionId, now: Date): Trackers {
  const ownId = personalOf(shelf, groupListId);
  const { lists, trackers } = shelf;
  if (!ownId) return countOnce(shelf, groupListId, Object.keys(trackers[groupListId].entries));
  let group = trackers[groupListId];
  let own = trackers[ownId];
  const tells = tellsGroups(shelf.meta, ownId);
  const onOwn = idsOn(lists[ownId], own);
  for (const itemId of idsOn(lists[groupListId], group)) {
    if (!onOwn.has(itemId)) continue;
    const entry = group.entries[itemId];
    if (isDone(entry) && !entry.passedOn) {
      if (!entry.from) own = giveTick(lists[ownId], own, itemId, entry, groupListId);
      group = patch(group, itemId, { passedOn: true });
    }
    own = fillWords(group, own, itemId, false);
    if (tells) group = fillWords(own, group, itemId, true);
  }
  own = withShortlistDates(lists[ownId], trackers[ownId], own, now);
  return { ...trackers, [groupListId]: group, [ownId]: own };
}

/** A group's list and one of the person's part company. What they had taken off their own was not their doing, so it is not on the group's either. */
function notTheirs(group: Tracker, own: Tracker): Tracker {
  return Object.values(group.entries).reduce(
    (next, { itemId, passedOn }) => (passedOn && !counts(own.entries[itemId]) ? patch(next, itemId, { passedOn: undefined, from: 'shared' }) : next), group);
}

/** Link a group's list to one of the person's own, or to none from now on. What is ticked on either stays; what was written on the one it was linked to stays there and goes from the group's. */
export function link<S extends Shelf>(shelf: S, groupListId: CollectionId, personalId: CollectionId | null, now: Date): S {
  const before = personalOf(shelf, groupListId);
  const trackers = !before || before === personalId ? shelf.trackers
    : { ...shelf.trackers, [groupListId]: takeBack(notTheirs(shelf.trackers[groupListId], shelf.trackers[before])) };
  const next = { ...shelf, trackers, meta: { ...shelf.meta, [groupListId]: { ...shelf.meta[groupListId], personalId } } };
  return { ...next, trackers: joinUp(next, groupListId, now) };
}

/**
 * The person says who can see a list of their own. Made Private, everything that came from
 * it is taken off the groups' lists. Made anything else, what is written on it goes there
 * again, and to a group they had kept it apart from too: it says that all of them see it.
 */
export function setWhoSees<S extends Shelf>(shelf: S, id: CollectionId, visibility: Exclude<Visibility, 'group'>, now: Date): S {
  if (!has(shelf.meta, id) || isGroupList(shelf.meta[id])) return shelf;
  const told = tellsGroups(shelf.meta, id);
  let next: S = { ...shelf, meta: { ...shelf.meta, [id]: { ...shelf.meta[id], visibility } } };
  if (told === canTellGroups(visibility)) return next;
  const linked = groupListsOf(next, id);
  if (told) return { ...next, trackers: { ...next.trackers, ...Object.fromEntries(linked.map((one) => [one, takeBack(next.trackers[one])])) } };
  for (const one of linked) next = { ...next, trackers: joinUp(next, one, now) };
  for (const one of Object.keys(next.meta)) {
    const { personalId } = next.meta[one];
    if (isGroupList(next.meta[one]) && personalId === null && has(next.trackers, one) && personalCopyOf(next, originOf(next.meta, one)) === id) next = link(next, one, id, now);
  }
  return next;
}

/** What a group is told that the person wrote about this thing, or how they rated it: `wordsForGroup`, of one. */
function toldTo(shelf: Shelf, id: CollectionId, itemId: ItemId, field: Telling): string | undefined {
  const own = personalOf(shelf, id);
  const entries = [id, ...(own && tellsGroups(shelf.meta, own) ? [own] : [])].map((one) => shelf.trackers[one]?.entries[itemId]);
  return entries.find((entry) => isTold(entry, field))?.[field];
}

/**
 * Who is told of what is written about a thing on one list, or of its rating. For a group's
 * list that is the group; for the person's own, every group whose list is linked to it.
 * Null: there is nothing to tell. "example": it came with the list and is nobody's to tell.
 * "none" as well when no group has it.
 */
export function whoIsTold(shelf: Shelf, id: CollectionId, itemId: ItemId, field: Telling): 'all' | 'some' | 'none' | 'example' | null {
  const entry = shelf.trackers[id]?.entries[itemId];
  const written = entry?.[field];
  if (written === undefined) return null;
  if (entry.from) return 'example';
  const groups = isGroupList(shelf.meta[id]) ? [id] : groupListsOf(shelf, id);
  const told = groups.filter((one) => toldTo(shelf, one, itemId, field) === written).length;
  return told === 0 ? 'none' : told === groups.length ? 'all' : 'some';
}

/** The person says that they may be told of this one after all. */
export function letBeTold<S extends Shelf>(shelf: S, id: CollectionId, itemId: ItemId, field: Telling): S {
  const own = isGroupList(shelf.meta[id]) ? personalOf(shelf, id) : null;
  const trackers = { ...shelf.trackers };
  for (const one of [id, ...(own ? [own] : groupListsOf(shelf, id))]) if (has(trackers, one)) trackers[one] = stopHolding(trackers[one], itemId, field);
  const next = { ...shelf, trackers };
  return whoIsTold(next, id, itemId, field) === 'all' ? next : { ...next, trackers: { ...trackers, [id]: tell(trackers[id], itemId, field) } };
}

/** What was written before groups could see it and has not been asked about, on every list that is not Private. */
export function olderWords(shelf: Pick<Shelf, 'trackers' | 'meta'>): { notes: number; ratings: number } {
  const all = Object.keys(shelf.trackers).filter((id) => shelf.meta[id]?.visibility !== 'private').map((id) => unasked(shelf.trackers[id]));
  return { notes: all.reduce((sum, { notes }) => sum + notes, 0), ratings: all.reduce((sum, { ratings }) => sum + ratings, 0) };
}

/**
 * They have been asked, once. A no is for every list, for good. A yes is only for those it
 * was asked of: `public.answer_older_words` in the database does the same.
 */
export const answerOlder = ({ trackers, meta }: Pick<Shelf, 'trackers' | 'meta'>, share: boolean): Trackers =>
  Object.fromEntries(Object.entries(trackers).map(([id, tracker]) =>
    [id, share && meta[id]?.visibility === 'private' ? tracker : answerHeld(tracker, share)]));

/** Run after a list has gone or changed hands: whatever was made from the same one may be counted elsewhere now. */
function recount<S extends Shelf>(shelf: S, originId: CollectionId): S {
  const family = Object.keys(shelf.meta).filter((id) => has(shelf.trackers, id) && originOf(shelf.meta, id) === originId);
  if (family.length === 0) return shelf;
  const items = new Set(family.flatMap((id) => Object.keys(shelf.trackers[id].entries)));
  return { ...shelf, trackers: countOnce(shelf, family[0], [...items]) };
}

/**
 * Without one list. If it was the person's own, what a group did and it had counted is
 * counted on the group's list again, and what they had taken off it is not.
 */
export function withoutList<S extends Shelf>(shelf: S, id: CollectionId): S {
  const originId = originOf(shelf.meta, id);
  const { [id]: _list, ...lists } = shelf.lists;
  const { [id]: gone, ...trackers } = shelf.trackers;
  const { [id]: _meta, ...meta } = shelf.meta;
  for (const groupListId of groupListsOf(shelf, id)) {
    trackers[groupListId] = notTheirs(trackers[groupListId], gone);
    for (const [itemId, entry] of Object.entries(trackers[groupListId].entries)) {
      if (entry.passedOn) trackers[groupListId] = patch(trackers[groupListId], itemId, { passedOn: undefined });
    }
    const { personalId: _link, ...rest } = meta[groupListId];
    meta[groupListId] = rest;
  }
  return recount({ ...shelf, lists, trackers, meta }, originId);
}

/** A group's list becomes a private one of the person's, where it is and with all that is on it. */
export function release<S extends Shelf>(shelf: S, id: CollectionId): S {
  const originId = originOf(shelf.meta, id);
  const { groupId: _group, personalId: _link, ...rest } = shelf.meta[id];
  const meta: Shelf['meta'] = { ...shelf.meta, [id]: { ...rest, visibility: 'private' } };
  const others = Object.keys(meta).filter((one) => one !== id && !isGroupList(meta[one]) && originOf(meta, one) === originId && has(shelf.trackers, one));
  let tracker = shelf.trackers[id];
  for (const [itemId, entry] of Object.entries(tracker.entries)) {
    if (entry.passedOn && !others.some((one) => counts(shelf.trackers[one].entries[itemId]))) tracker = patch(tracker, itemId, { passedOn: undefined });
  }
  return recount({ ...shelf, trackers: { ...shelf.trackers, [id]: tracker }, meta }, originId);
}

/**
 * What was written on a group's list, put to what is written on the person's own, where both have
 * something and neither is a copy of the other: both were written before they were linked. Some of it was for
 * that group, so no other is told of it.
 */
function putBeside(own: Tracker, itemId: ItemId, entry: Entry): Tracker {
  const there = own.entries[itemId];
  let next = own;
  if (entry.note && there?.note && !isCopy(entry, 'note') && !there.note.includes(entry.note)) {
    const note = `${there.note}\n\n${entry.note}`;
    if (note.length <= LIMITS.note) next = markOn(patch(next, itemId, { note }), itemId, 'note', true, heldOf(there, 'note') ?? heldOf(entry, 'note'));
  }
  for (const field of ['pictures', 'visits'] as const) {
    const mine: readonly { id: string }[] = there?.[field] ?? [];
    const more = (entry[field] ?? []).filter((one) => !mine.some(({ id }) => id === one.id));
    if (mine.length > 0 && more.length > 0) next = patch(next, itemId, { [field]: [...mine, ...more] });
  }
  return next;
}

/** Before a linked list of a group's goes: whatever of the person's was only there, onto their own list. */
function bringHome(shelf: Shelf, id: CollectionId, ownId: CollectionId, now: Date): Trackers {
  const { lists, trackers } = shelf;
  const group = trackers[id];
  let own = trackers[ownId];
  const onOwn = idsOn(lists[ownId], own);
  for (const item of allItems(lists[id], group)) {
    const entry = group.entries[item.id];
    if (!onOwn.has(item.id)) {
      if (!entry || !isTheirs(entry)) continue;
      own = addItem(own, item);
      if (counts(entry)) own = giveTick(lists[ownId], own, item.id, entry, id);
    } else if (entry && !entry.from) {
      own = putBeside(own, item.id, entry);
    }
    own = fillWords(group, own, item.id, false);
  }
  return { ...trackers, [ownId]: withShortlistDates(lists[ownId], trackers[ownId], own, now) };
}

/** Whether what is written in this field about this thing is meant. */
export type Which = (itemId: ItemId, field: Crossing) => boolean;

/**
 * These things are about to go from a group's list, for everybody. What the person wrote about them there, and
 * how they rated them, is kept on their own list that it is linked to. One that list does not have is put on it, with its
 * tick, unless they took it off themselves. What their own list says already stays as it is.
 * `private.keep_from_thing` in the database does the same for every member.
 * @param fills what may go where their own list says nothing
 * @param joins what may be put to something else that is written there
 */
export function keepWritten<S extends Shelf>(
  shelf: S, groupListId: CollectionId, itemIds: Iterable<ItemId>, now: Date, { fills = () => true, joins = fills }: { fills?: Which; joins?: Which } = {},
): S {
  const ownId = personalOf(shelf, groupListId);
  if (!ownId) return shelf;
  const { lists } = shelf;
  const group = shelf.trackers[groupListId];
  const was = shelf.trackers[ownId];
  let trackers = shelf.trackers;
  let own = was;
  const items = new Map(allItems(lists[groupListId], group).map((item) => [item.id, item]));
  const onOwn = idsOn(lists[ownId], own);
  for (const itemId of itemIds) {
    const [item, entry] = [items.get(itemId), group.entries[itemId]];
    if (!item || !entry || entry.from === 'example') continue;
    /** Only what is theirs and was written there. What came from their own list is on it. */
    const only = (which: Which): Entry => {
      const { from: _whose, ...said } = entry;
      for (const field of CROSSING) if (isCopy(entry, field) || !which(itemId, field)) delete said[field];
      return said;
    };
    const said = only(fills);
    if (!CROSSING.some((field) => said[field] !== undefined)) continue;
    if (onOwn.has(itemId)) {
      own = putBeside(own, itemId, only(joins));
      // A rating goes with its tick, which may not have reached their own list yet.
      if (said.sentiment && counts(entry)) own = giveTick(lists[ownId], own, itemId, entry, groupListId);
    } else {
      if (shelf.meta[ownId].tookOff?.includes(itemId)) continue;
      own = addItem(own, item);
      // It may have been done in another of their groups too, and is counted here from now on.
      for (const id of [groupListId, ...groupListsOf(shelf, ownId).filter((one) => one !== groupListId)]) {
        const ticked = trackers[id].entries[itemId];
        if (!counts(ticked)) continue;
        own = giveTick(lists[ownId], own, itemId, ticked, id);
        trackers = { ...trackers, [id]: patch(trackers[id], itemId, { passedOn: true }) };
      }
    }
    own = fillWords({ ...group, entries: { [itemId]: said } }, own, itemId, false);
  }
  return own === was ? shelf : { ...shelf, trackers: { ...trackers, [ownId]: withShortlistDates(lists[ownId], was, own, now) } };
}

/** The person took these off a list of their own, and no group's list is to put them back on it. */
export function rememberOff<S extends Shelf>(shelf: S, id: CollectionId, itemIds: readonly ItemId[]): S {
  const meta = has(shelf.meta, id) ? shelf.meta[id] : undefined;
  if (!meta || isGroupList(meta)) return shelf;
  return { ...shelf, meta: { ...shelf.meta, [id]: { ...meta, tookOff: [...new Set([...(meta.tookOff ?? []), ...itemIds])] } } };
}

/**
 * A group's list goes from the person's lists: they left, or it was taken out. Their own
 * list, if it is linked, stays with everything ticked. Without one they keep this as a
 * private list of their own: always when they leave, and when it was taken out only if
 * there is something of theirs on it.
 * @returns the lists as they are then, and the one of theirs that has it all, if any
 */
export function letGo<S extends Shelf>(shelf: S, id: CollectionId, now: Date, always: boolean): { shelf: S; keptAs: CollectionId | null } {
  const ownId = personalOf(shelf, id);
  if (ownId) {
    const left = withoutList({ ...shelf, trackers: bringHome(shelf, id, ownId, now) }, id);
    return { shelf: left, keptAs: ownId };
  }
  const keep = always || Object.values(shelf.trackers[id].entries).some(isTheirs);
  return keep ? { shelf: release(shelf, id), keptAs: id } : { shelf: withoutList(shelf, id), keptAs: null };
}

/**
 * The person's own copy of a group's list: the same things, and everything on it as
 * it stands, theirs from then on. `original` is the ready-made list it comes from,
 * when the copy is to be that list: what the group added to it goes with what is typed in.
 * What they wrote on the group's was for that group, so on this it is a copy.
 */
export function personalCopy(
  group: Collection, tracker: Tracker, id: CollectionId, original?: Collection,
): { list: Collection; tracker: Tracker } {
  const { sharedWith: _theirs, ...rest } = group;
  const list: Collection = original ? { ...original, title: group.title, formId: group.formId, id } : { ...rest, id };
  const shipped = new Set(list.items.map((item) => item.id));
  const customItems = allItems(group, tracker).filter((item) => !shipped.has(item.id));
  const entries = Object.fromEntries(Object.entries(tracker.entries).map(([itemId, { passedOn: _counted, ...entry }]) => {
    const theirs = entry.from ? entry : CROSSING.reduce((next: Entry, field) => markWords(next, field, true, heldOf(next, field)), entry);
    return [itemId, isDone(theirs) ? { ...theirs, viaGroup: group.id } : theirs];
  }));
  const { target: _target, rounds: _rounds, ...progress } = tracker;
  return { list, tracker: reconcile(list, { ...progress, collectionId: id, entries, customItems }) };
}

/**
 * Every tracker with what each device works out for itself: which ticks on a group's list
 * are counted on another, and whose doing those are that came to the person's own. For
 * lists that have just come from the server, which passes the ticks on itself.
 */
export function settle(shelf: Shelf): Trackers {
  let { trackers } = shelf;
  for (const id of Object.keys(shelf.meta)) {
    if (!isGroupList(shelf.meta[id]) || !has(trackers, id)) continue;
    const ownId = personalOf(shelf, id);
    const onOwn = ownId ? idsOn(shelf.lists[ownId], trackers[ownId]) : null;
    const was = trackers[id];
    let group = was;
    for (const [itemId, entry] of Object.entries(was.entries)) {
      const passedOn = (isDone(entry) && onOwn?.has(itemId)) || undefined;
      if (entry.passedOn !== passedOn) group = patch(group, itemId, { passedOn });
    }
    trackers = { ...trackers, [id]: group };
    if (!ownId) trackers = countOnce({ ...shelf, trackers }, id, Object.keys(group.entries));
    else {
      let own = trackers[ownId];
      for (const [itemId, entry] of Object.entries(own.entries)) {
        if (entry.viaGroup !== id || !isDone(entry) || !isDone(group.entries[itemId])) continue;
        // What they have written about is theirs, whoever did it first.
        const theirs = entry.note || entry.sentiment || entry.pictures?.length || entry.visits?.length;
        const from = !theirs && group.entries[itemId].from === 'shared' ? 'shared' : undefined;
        if (entry.from !== from) own = patch(own, itemId, { from });
      }
      trackers = { ...trackers, [ownId]: own };
    }
    if (same(trackers[id].entries, was.entries)) trackers = { ...trackers, [id]: was };
  }
  return trackers;
}

/** These things have just been ticked on a group's list, or the list just linked: both then have what was written on either. */
export function shareWritten(shelf: Shelf, groupListId: CollectionId, items: Iterable<ItemId>): Trackers {
  const ownId = personalOf(shelf, groupListId);
  if (!ownId) return shelf.trackers;
  let { [groupListId]: group, [ownId]: own } = shelf.trackers;
  const onOwn = idsOn(shelf.lists[ownId], own);
  for (const itemId of items) {
    if (!onOwn.has(itemId)) continue;
    own = fillWords(group, own, itemId, false);
    if (tellsGroups(shelf.meta, ownId)) group = fillWords(own, group, itemId, true);
  }
  return { ...shelf.trackers, [groupListId]: group, [ownId]: own };
}

/** Everything done on a group's list is counted on the person's own list. */
export function allPassedOn(tracker: Tracker): Tracker {
  return Object.entries(tracker.entries).reduce(
    (next, [itemId, entry]) => (isDone(entry) && !entry.passedOn ? patch(next, itemId, { passedOn: true }) : next), tracker);
}

/** What somebody has done themselves on their own list, and when. A group is told of it unless the list is Private. */
export function doneThemselves(tracker: Tracker): Record<ItemId, string> {
  return Object.fromEntries(Object.entries(tracker.entries).flatMap(([itemId, entry]) =>
    isDone(entry) && !entry.from && !entry.viaGroup && entry.doneAt ? [[itemId, entry.doneAt]] : []));
}
