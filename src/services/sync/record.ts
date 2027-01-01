/**
 * Writing down what is changed on this device, as it is changed: which part of which
 * thing, and when. What it was changed to is read off the list when it is sent.
 *
 * It is kept with the list, so the two are always saved together, and only for lists that
 * are in somebody's account. Without the server there are none, and this does nothing.
 */
import { isGroupList, keepWritten, personalOf, rememberOff, type CollectionId, type Entry, type Item, type ItemId, type Which } from '@/core';

import { changedKeys, itemOn, keyOf, lookedUp, partsOf, same } from './fields';
import type { Key, Lists, Meta, One, Synced } from './types';

/** The time by the server's clock, as near as this device can tell. Never the same twice over. */
export class Clock {
  constructor(private readonly device: () => number = Date.now, public offset = 0, public last = 0) {}

  now(): number {
    return Math.floor(this.device() + this.offset);
  }
  next(): number {
    this.last = Math.max(this.now(), this.last + 1);
    return this.last;
  }
  heard(server: number): void {
    this.offset = server - this.device();
    // A clock that was ahead must not hold back what is done from now on.
    this.last = Math.min(this.last, Math.floor(server));
  }
}

const get = <T>(record: Record<string, T>, id: string): T | undefined => (Object.hasOwn(record, id) ? record[id] : undefined);
export function oneOf({ lists, trackers, meta }: Pick<Lists, 'lists' | 'trackers' | 'meta'>, id: CollectionId): One | null {
  const [list, tracker, about] = [get(lists, id), get(trackers, id), get(meta, id)];
  return list && tracker && about ? { list, tracker, meta: about } : null;
}

const isAbout = (key: Key, item: string) => {
  const parts = partsOf(key);
  return parts.item === item && parts.kind !== 'list' && parts.kind !== 'me';
};

/** With these changed at `stamp`. */
export function withDirty(sync: Synced, keys: Iterable<Key>, stamp: number): Synced {
  const dirty = { ...sync.dirty };
  const { refused: was, ...rest } = sync;
  const refused = { ...was };
  for (const key of keys) {
    const { kind, field, id } = partsOf(key);
    if (kind === 'item' && field === 'gone') {
      // Nothing else about it matters now.
      for (const kept of [dirty, refused]) for (const other of Object.keys(kept)) if (isAbout(other, id)) delete kept[other];
    } else if (kind === 'item' && field === 'new') delete dirty[keyOf('item', 'gone', id)];
    else if (kind === 'visit' && field === 'new') delete dirty[keyOf('visit', 'gone', id)];
    else if (kind === 'visit' && field === 'gone') for (const other of ['new', 'at', 'note']) delete dirty[keyOf('visit', other, id)];
    // Something said and not sent yet keeps its time, with a copy in its place.
    dirty[key] = stamp < 0 && dirty[key]! > 0 ? dirty[key]! : stamp;
    delete refused[key];
  }
  return { ...rest, dirty, ...(Object.keys(refused).length > 0 && { refused }) };
}

/** What each part of an entry that goes from one list to another is a part of. */
const COPIED: Record<string, readonly NonNullable<Entry['copied']>[number][]> = {
  'note.note': ['note'], 'rated.rated': ['sentiment'], 'own.pics': ['pictures'], 'own.cp': ['pictures', 'visits'], 'visit.new': ['visits'],
};
/** Whether what this is about came with an example, and is as it came. Those are nobody's words, so they give way to any of the person's. */
export function isAsItCame(one: One, came: Pick<One, 'list' | 'tracker'>, key: Key): boolean {
  const { kind, field, item } = partsOf(key);
  const [before, after] = [get(came.tracker.entries, item), get(one.tracker.entries, item)];
  return before?.from === 'example' && (COPIED[`${kind}.${field}`] ?? []).some((word) => before[word] !== undefined && same(before[word], after?.[word]));
}
/**
 * What was looked up for a thing and put where it said nothing: the fact `looked` names it. Nobody
 * said that either, so it may take nothing that somebody did say on another device.
 */
function isLookup(was: Item | undefined, now: Item | undefined, field: 'facts' | 'sub'): boolean {
  if (!was || !now || was.title !== now.title) return false;
  const [before, after] = [lookedUp(was.facts), lookedUp(now.facts)];
  if (field === 'sub') return was.subtitle === undefined && after.has('subtitle') && !before.has('subtitle');
  const rest = Object.entries(was.facts ?? {}).filter(([key]) => key !== 'looked');
  return after.size > before.size && [...before].every((key) => after.has(key)) && rest.every(([key, value]) => now.facts?.[key] === value)
    && Object.keys(now.facts ?? {}).every((key) => key === 'looked' || was.facts?.[key] !== undefined || after.has(key));
}
/** A copy, by the app, of what is on the list this one is linked to, where nothing was. The person said it there and not here. */
export function isLookedUp(was: Pick<One, 'list' | 'tracker'>, now: One, key: Key): boolean {
  const { kind, field, item } = partsOf(key);
  return kind === 'item' && (field === 'facts' || field === 'sub') && isLookup(itemOn(was, item), itemOn(now, item), field);
}
function isFiller(was: One, now: One, key: Key): boolean {
  if (isAsItCame(now, was, key)) return true;
  const { kind, field, item } = partsOf(key);
  if (kind === 'item') return isLookedUp(was, now, key);
  const [before, after] = [get(was.tracker.entries, item), get(now.tracker.entries, item)];
  return (COPIED[`${kind}.${field}`] ?? []).some((word) => after?.copied?.includes(word) && (before?.[word] === undefined || before.from === 'example'));
}
/** Whether what this is about is on `own` as a copy of what is on `from`. */
export function isCopyOf(own: One, from: One, key: Key): boolean {
  const { kind, field, item } = partsOf(key);
  const [there, here] = [get(own.tracker.entries, item), get(from.tracker.entries, item)];
  return (COPIED[`${kind}.${field}`] ?? []).some((word) => there?.copied?.includes(word) && same(there[word], here?.[word]));
}

/**
 * `next`, with whatever is different from `before` written down on the lists that are in the account.
 * A copy that fills a blank has its time below nothing, by which the server knows to let
 * anything that was really said there stand, whichever comes first.
 */
export function noteChanges(before: Lists, next: Lists, stamp: () => number): Lists {
  if (before.lists === next.lists && before.trackers === next.trackers && before.meta === next.meta) return next;
  let { meta } = next;
  // One moment for everything in one change: a group's tick and the one it makes on
  // somebody's own list are the same tick, and the server knows them by that.
  let at: number | null = null;
  for (const id of Object.keys(next.meta)) {
    const sync = next.meta[id]!.sync;
    if (!sync) continue;
    const [was, now] = [oneOf(before, id), oneOf(next, id)];
    if (!was || !now || (was.list === now.list && was.tracker === now.tracker && was.meta === now.meta)) continue;
    const keys = changedKeys(was, now);
    if (keys.size === 0) continue;
    at ??= stamp();
    if (meta === next.meta) meta = { ...meta };
    const fillers = [...keys].filter((key) => isFiller(was, now, key));
    for (const key of fillers) keys.delete(key);
    meta[id] = { ...now.meta, sync: withDirty(withDirty(sync, keys, at), fillers, -at) };
  }
  return meta === next.meta ? next : { ...next, meta };
}

// --- Taking things off ---------------------------------------------------------------------

/** What was written here about these things and has not been sent, or was refused, and when. */
function unsentWords({ sync }: Meta, itemIds: ReadonlySet<ItemId>): Map<Key, number> {
  const all = [...Object.entries(sync?.refused ?? {}).map(([key, { s }]) => [key, s] as const), ...Object.entries(sync?.dirty ?? {})];
  return new Map(all.filter(([key, at]) => at > 0 && itemIds.has(partsOf(key).item) && /^(note|rated|visit|own\.pics)[.:]/.test(key)));
}

/**
 * These things are about to go from a list, and what has to be seen to first. Off a group's list, the person's own
 * is given what they wrote about them there (`keepWritten`), with that written down to be sent. Off their own, it is remembered.
 *
 * In an account the server does the first for every member, and knows when each thing was said. So what it has been sent is
 * only shown here meanwhile, and gives way to anything it says. What it has not been sent is known to this device alone: that
 * goes onto the person's own list with the time it was said.
 * @param isGone somebody else took them off, and the server has done its part: only what was not sent matters
 */
export function beforeGoing(lists: Lists, id: CollectionId, itemIds: readonly ItemId[], clock: Pick<Clock, 'now' | 'next'>, isGone = false): Lists {
  const group = oneOf(lists, id);
  if (!group) return lists;
  if (!isGroupList(group.meta)) return rememberOff(lists, id, itemIds);
  const ownId = personalOf(lists, id);
  const own = ownId ? oneOf(lists, ownId) : null;
  if (!ownId || !own) return lists;
  const going = new Set(itemIds);
  const isKnown = group.meta.sync !== undefined && own.meta.sync !== undefined;
  const unsent = unsentWords(group.meta, going);
  const old = own.meta.sync?.dirty ?? {};
  const waiting = new Map<string, number>();
  for (const [key, at] of unsent) {
    for (const field of COPIED[key.slice(0, key.indexOf(':'))] ?? ['visits']) waiting.set(`${field} ${partsOf(key).item}`, at);
  }
  const isUnsent: Which = (item, field) => waiting.has(`${field} ${item}`);
  const kept = keepWritten(lists, id, itemIds, new Date(clock.now()), !isKnown ? {} : {
    fills: isGone ? isUnsent : () => true,
    // Of two that are different the later one counts, and only the server knows when those it has were written.
    joins: (item, field) => isUnsent(item, field) && waiting.get(`${field} ${item}`)! > (old[keyOf('note', 'note', item)] ?? 0),
  });
  if (!isKnown) return noteChanges(lists, kept, () => clock.next());
  const now = oneOf(kept, ownId)!;
  const dirty = { ...old };
  const said = (key: Key) => Math.max(unsent.get(key)!, old[key] ?? 0);
  let at: number | null = null;
  for (const key of kept === lists ? [] : changedKeys(own, now)) {
    if (key.startsWith('item.new:')) dirty[key] = 0;
    // A tick of the group's. Whatever else has been said of it is later.
    else if (key.startsWith('entry.done:')) dirty[key] = 1;
    else if (unsent.has(key)) dirty[key] = said(key);
    else dirty[key] = isFiller(own, now, key) ? -1 : (at ??= clock.next());
  }
  // A copy may have gone there when it was written, as one that gives way to anything. The person did say it, and then.
  for (const key of unsent.keys()) if (!(dirty[key]! > 0) && isCopyOf(now, group, key)) dirty[key] = said(key);
  if (kept === lists && same(dirty, old)) return lists;
  return { ...kept, meta: { ...kept.meta, [ownId]: { ...now.meta, sync: { ...now.meta.sync!, dirty } } } };
}

/**
 * These were put on a group's list a moment ago, and that is undone, with all that came with them. The server may have
 * them by now, and would keep what came with them on the person's own list as their words. So that list says it does not want them.
 */
export function neverAdded(lists: Lists, id: CollectionId, itemIds: readonly ItemId[], clock: Pick<Clock, 'next'>): Lists {
  const own = personalOf(lists, id);
  const one = own ? oneOf(lists, own) : null;
  const ids = one?.meta.sync ? itemIds.filter((itemId) => !itemOn(one, itemId)) : [];
  if (!own || !one?.meta.sync || ids.length === 0) return lists;
  return { ...lists, meta: { ...lists.meta, [own]: { ...one.meta, sync: withDirty(one.meta.sync, ids.map((itemId) => keyOf('item', 'gone', itemId)), clock.next()) } } };
}

// --- For the list store -------------------------------------------------------------------

export const clock = new Clock();
/**
 * What the store's own actions change, with that written down. What comes from the account
 * goes in by `useStore.setState`, past this, because it is not to be sent back.
 */
export function noticed<S extends Lists>(before: S, change: Partial<S>): Partial<S> {
  if (!(change.lists || change.trackers || change.meta)) return change;
  const { lists, trackers, meta, order } = { ...before, ...change };
  const next = noteChanges(before, { lists, trackers, meta, order }, () => clock.next());
  return next.meta === meta ? change : { ...change, meta: next.meta as S['meta'] };
}

let deleted: (id: CollectionId, was: One) => void = () => {};
/** The person deleted a list. Not the same as one that is not here: signing out, erasing, or a device that cannot read it. */
export const noteDeletion = (id: CollectionId, was: One): void => deleted(id, was);
export const onDeletion = (listener: typeof deleted): void => {
  deleted = listener;
};
