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
 *  - A note, a rating, a picture or a later visit is the person's, and is on both. All
 *    of it stays on their device: nothing here goes to the group.
 *  - A thing done is counted once. A tick with `passedOn` is counted on the other list,
 *    or nowhere if it was taken off there: see `ownProgress`.
 *
 * Pure: the list store and the tests' stand-in for it both use these.
 */
import { listOrder, untickInPlace } from '../schedule/rounds';
import { withShortlistDates } from '../shortlist';
import { addItem, allItems, reconcile, setDoneAt, tick, untick } from '../tracker';
import type { Collection, CollectionId, Entry, ItemId, Sentiment, Tracker, Visibility } from '../types';
import { LIMITS } from './validate';

/** What is known of whose a list is. The list store's `ListMeta` has all of it. */
export interface Sharing {
  visibility: Visibility;
  /** Set exactly when `visibility` is "group": the list is then that group's. */
  groupId?: string;
  /** The list it was made from: a ready-made list's id, or that of the list somebody put in the group. Missing: itself. */
  originId?: CollectionId;
  /** On a group's list, the person's own list it is linked to. Null: they chose to keep the two apart. Missing: they have none. */
  personalId?: CollectionId | null;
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
  // An example's tick gives way to a real one.
  if (isDone(old) && (!old.from || from)) return own;
  const clear = isDone(old) ? untickOn(collection, own, itemId) : own;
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

/** `itemId` was changed on one list: change it on the other, unless something else is written there. */
function shareWords(was: Tracker, now: Tracker, other: Tracker, itemId: ItemId): Tracker {
  const before = was.entries[itemId];
  const after = now.entries[itemId];
  let next = other;
  for (const field of WRITTEN) {
    if (same(before?.[field], after?.[field])) continue;
    const there = next.entries[itemId]?.[field];
    if (there === undefined || same(there, before?.[field])) next = patch(next, itemId, { [field]: after?.[field] });
  }
  const theirs = next.entries[itemId];
  if (!isDone(before) || !isDone(after) || !isDone(theirs)) return next;
  const rated = before.sentiment !== after.sentiment || (after.sentiment && was.ratings !== now.ratings);
  if (rated && (!theirs.sentiment || theirs.sentiment === before.sentiment)) next = setSentiment(next, itemId, after.sentiment, now.ratings);
  return next;
}

/** Whatever is written on one list and blank on the other. What came with an example is not the person's. */
function fillWords(from: Tracker, to: Tracker, itemId: ItemId): Tracker {
  const entry = from.entries[itemId];
  if (!entry || entry.from) return to;
  let next = to;
  for (const field of WRITTEN) {
    if (entry[field] !== undefined && next.entries[itemId]?.[field] === undefined) next = patch(next, itemId, { [field]: entry[field] });
  }
  const there = next.entries[itemId];
  return isDone(entry) && entry.sentiment && isDone(there) && !there.sentiment ? setSentiment(next, itemId, entry.sentiment, from.ratings) : next;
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
      group = fillWords(own, group, itemId);
    } else if (isDone(before) && !isDone(after)) {
      own = takeTick(shelf, own, itemId, before, id, ownId, how.byAnother === true);
    } else if (isDone(before) && isDone(after) && before.doneAt !== after.doneAt && after.doneAt) {
      const there = own.entries[itemId];
      if (there?.viaGroup === id && there.doneAt === before.doneAt) own = setDoneAt(own, itemId, new Date(after.doneAt));
    }
    own = shareWords(was, group, own, itemId);
  }
  if (own === trackers[ownId]) return group === trackers[id] ? trackers : { ...trackers, [id]: group };
  own = withShortlistDates(lists[ownId], trackers[ownId], own, now);
  const next = { ...shelf, trackers: { ...trackers, [id]: group, [ownId]: own } };
  return fromOwnList(next, ownId, trackers[ownId], changedItems(trackers[ownId], own));
}

/** Only what is written, and only onto what is there: never a tick. */
function fromOwnList(shelf: Shelf, id: CollectionId, was: Tracker, touched: ItemId[]): Trackers {
  let { trackers } = shelf;
  let own = trackers[id];
  const onOwn = idsOn(shelf.lists[id], own);
  for (const groupListId of groupListsOf(shelf, id)) {
    let group = trackers[groupListId];
    const onGroup = idsOn(shelf.lists[groupListId], group);
    for (const itemId of touched) {
      if (!onOwn.has(itemId) || !onGroup.has(itemId)) continue;
      if (isDone(own.entries[itemId]) && !isDone(was.entries[itemId])) own = fillWords(group, own, itemId);
      group = shareWords(was, own, group, itemId);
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
 * before they joined is not. Both then have whatever they had written on either.
 */
function joinUp(shelf: Shelf, groupListId: CollectionId, now: Date): Trackers {
  const ownId = personalOf(shelf, groupListId);
  const { lists, trackers } = shelf;
  if (!ownId) return countOnce(shelf, groupListId, Object.keys(trackers[groupListId].entries));
  let group = trackers[groupListId];
  let own = trackers[ownId];
  const onOwn = idsOn(lists[ownId], own);
  for (const itemId of idsOn(lists[groupListId], group)) {
    if (!onOwn.has(itemId)) continue;
    const entry = group.entries[itemId];
    if (isDone(entry) && !entry.passedOn) {
      if (!entry.from) own = giveTick(lists[ownId], own, itemId, entry, groupListId);
      group = patch(group, itemId, { passedOn: true });
    }
    own = fillWords(group, own, itemId);
    group = fillWords(own, group, itemId);
  }
  own = withShortlistDates(lists[ownId], trackers[ownId], own, now);
  return { ...trackers, [groupListId]: group, [ownId]: own };
}

/** A group's list and one of the person's part company. What they had taken off their own was not their doing, so it is not on the group's either. */
function notTheirs(group: Tracker, own: Tracker): Tracker {
  return Object.values(group.entries).reduce(
    (next, { itemId, passedOn }) => (passedOn && !counts(own.entries[itemId]) ? patch(next, itemId, { passedOn: undefined, from: 'shared' }) : next), group);
}

/** Link a group's list to one of the person's own, or to none from now on. What is ticked on either stays. */
export function link<S extends Shelf>(shelf: S, groupListId: CollectionId, personalId: CollectionId | null, now: Date): S {
  const before = personalOf(shelf, groupListId);
  const trackers = !before || before === personalId ? shelf.trackers
    : { ...shelf.trackers, [groupListId]: notTheirs(shelf.trackers[groupListId], shelf.trackers[before]) };
  const next = { ...shelf, trackers, meta: { ...shelf.meta, [groupListId]: { ...shelf.meta[groupListId], personalId } } };
  return { ...next, trackers: joinUp(next, groupListId, now) };
}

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
      const there = own.entries[item.id];
      // Written on both before they were linked.
      if (entry.note && there?.note && !there.note.includes(entry.note)) {
        const note = `${there.note}\n\n${entry.note}`;
        if (note.length <= LIMITS.note) own = patch(own, item.id, { note });
      }
      for (const field of ['pictures', 'visits'] as const) {
        const mine: readonly unknown[] = there?.[field] ?? [];
        const more = (entry[field] ?? []).filter((one) => !mine.some((other) => same(one, other)));
        if (mine.length > 0 && more.length > 0) own = patch(own, item.id, { [field]: [...mine, ...more] });
      }
    }
    own = fillWords(group, own, item.id);
  }
  return { ...trackers, [ownId]: withShortlistDates(lists[ownId], trackers[ownId], own, now) };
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
 */
export function personalCopy(
  group: Collection, tracker: Tracker, id: CollectionId, original?: Collection,
): { list: Collection; tracker: Tracker } {
  const { sharedWith: _theirs, ...rest } = group;
  const list: Collection = original ? { ...original, title: group.title, formId: group.formId, id } : { ...rest, id };
  const shipped = new Set(list.items.map((item) => item.id));
  const customItems = allItems(group, tracker).filter((item) => !shipped.has(item.id));
  const entries = Object.fromEntries(Object.entries(tracker.entries).map(([itemId, { passedOn: _counted, ...entry }]) =>
    [itemId, isDone(entry) ? { ...entry, viaGroup: group.id } : entry]));
  const { target: _target, rounds: _rounds, ...progress } = tracker;
  return { list, tracker: reconcile(list, { ...progress, collectionId: id, entries, customItems }) };
}

/** Everything done on a group's list is counted on the person's own list. */
export function allPassedOn(tracker: Tracker): Tracker {
  return Object.entries(tracker.entries).reduce(
    (next, [itemId, entry]) => (isDone(entry) && !entry.passedOn ? patch(next, itemId, { passedOn: true }) : next), tracker);
}

/** What somebody has done themselves on their own list, and when: the only thing a group is told of it. */
export function doneThemselves(tracker: Tracker): Record<ItemId, string> {
  return Object.fromEntries(Object.entries(tracker.entries).flatMap(([itemId, entry]) =>
    isDone(entry) && !entry.from && !entry.viaGroup && entry.doneAt ? [[itemId, entry.doneAt]] : []));
}
