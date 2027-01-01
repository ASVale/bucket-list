/**
 * One round of keeping a device's lists and an account the same: ask what there is, send
 * what was changed here, take in what was changed elsewhere. Everything it touches is
 * handed in, so that the tests can run several devices against the real database.
 */
import { addItem, allItems, createTracker, isGroupList, letGo, looksBack, personalCopy, settle, shareWritten, withoutList, type CollectionId, type ItemId } from '@/core';

import { changedKeys, changesFor, keyOf, orderOf, BANDS, partsOf, putTogether, same } from './fields';
import { joined } from './join';
import { movedIn, placed } from './order';
import { beforeGoing, isAsItCame, isCopyOf, isLookedUp, noteChanges, oneOf, type Clock } from './record';
import type { Change, Key, Lists, Look, Meta, One, Reply, Shelf, ShelfRow, Synced } from './types';

/** Kept on the device beside the lists. */
export interface Kept {
  /** Whose account the lists here are in. */
  who: string;
  /** Lists deleted here that the account has not been told of, and when. */
  gone: Record<CollectionId, number>;
  /** What had not been sent of those. A list that somebody used later on another device stays, and then this belongs on it. */
  last?: Record<CollectionId, Last>;
  /** Deletions this device knows of, so that an example that was put back afterwards is not taken off again. */
  buried: Record<CollectionId, number>;
  /** The order of the lists as last agreed. */
  home: { s: number; ids: CollectionId[] };
  /** How far this device's clock is from the server's. */
  offset: number;
}

interface Last {
  /** Its `trackers` row, and how much of it was here. */
  t: string;
  since: number;
  changes: Change[];
}

export interface Needs {
  call(name: string, args: Record<string, unknown>): Promise<unknown>;
  clock: Clock;
  lists(): Lists;
  /** Not to be written down as something to send. */
  change(next: Lists): void;
  /** A list as it comes with the app. */
  shipped(id: CollectionId): Pick<One, 'list' | 'tracker'> | undefined;
  /** Whether the app itself has a list of this name, among the examples or in Discover. */
  readyMade(id: CollectionId): boolean;
  /** The examples that nothing was done with. */
  untouched(): readonly CollectionId[];
  /** Null until it is known. */
  pinned(): readonly CollectionId[] | null;
  pin(ids: CollectionId[]): void;
  read(): Promise<Kept | null>;
  write(kept: Kept): Promise<void>;
  /** Before the lists here first meet an account. Rejects if it could not be kept. */
  keepCopy(who: string, lists: Lists): Promise<void>;
}

/** Why something was not done: `offline` and `failed` are tried again, and `refused` would be refused again. */
export class CallError extends Error {
  /** @param waitMs how long the server said to wait, if it did */
  constructor(readonly kind: 'offline' | 'failed' | 'refused' | 'signed-out' | 'stopped', readonly why = '', readonly waitMs = 0) {
    super(`${kind} ${why}`.trim());
  }
}

/** What could not be saved, for telling the person. */
export interface Refused {
  listId: CollectionId;
  /** Null for the list itself. */
  itemId: ItemId | null;
  why: string;
}

const MOST_AT_ONCE = 400;
const MOST_LETTERS = 1_500_000;
/** After a list as a whole was refused, before it is tried again. */
const REST_MS = 600_000;

const TURN = { list: 0, me: 1, item: 2, own: 3, entry: 4, rated: 5, note: 6, visit: 7 } as const;

/** Keys in the order they are to go in: things before what is said of them, places from the top down, and who may see it last. */
function inTurn(one: One, keys: Key[]): Key[] {
  const items = new Map(allItems(one.list, one.tracker).map(({ id }, at) => [id, at]));
  let order: Map<ItemId, number> | null = null;
  let ratings: Map<ItemId, number> | null = null;
  const rank = (key: Key): [number, number] => {
    const { kind, field, item } = partsOf(key);
    if (field === 'see') return [one.meta.visibility === 'private' ? -1 : 9, 0];
    if (field === 'pos') return [4.5, (order ??= new Map(orderOf(one).map((id, at) => [id, at]))).get(item) ?? 0];
    if (kind === 'rated') return [5, (ratings ??= new Map(BANDS.flatMap((band) => one.tracker.ratings[band]).map((id, at) => [id, at]))).get(item) ?? 0];
    return [TURN[kind], items.get(item) ?? 0];
  };
  return keys.map((key) => ({ key, at: rank(key) })).sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1]).map(({ key }) => key);
}

/** Everything on a list that the account has nothing of yet. What came with the app is marked as that, so that improvements to it still arrive. */
export function allOf(one: One, came: Pick<One, 'list' | 'tracker'> | undefined, stamp: number): Synced['dirty'] {
  const dirty = Object.fromEntries([...changedKeys(null, one)].map((key) => [key, stamp]));
  if (!came) return dirty;
  for (const key of Object.keys(dirty)) if (isAsItCame(one, came, key)) dirty[key] = -stamp;
  const here = new Set(allItems(one.list, one.tracker).map(({ id }) => id));
  for (const { id } of came.list.items) {
    if (here.has(id)) dirty[keyOf('item', 'new', id)] = 0;
    else dirty[keyOf('item', 'gone', id)] = stamp;
  }
  for (const key of changedKeys({ ...one, ...came }, one)) {
    const { kind, field } = partsOf(key);
    if (kind === 'item' && field !== 'new' && field !== 'gone') dirty[key] = isLookedUp(came, one, key) ? -stamp : stamp;
  }
  return dirty;
}

const withList = ({ lists, trackers, meta, order }: Lists, id: CollectionId, one: One): Lists => ({
  lists: lists[id] === one.list ? lists : { ...lists, [id]: one.list },
  trackers: trackers[id] === one.tracker ? trackers : { ...trackers, [id]: one.tracker },
  meta: { ...meta, [id]: one.meta },
  order: order.includes(id) ? order : [id, ...order],
});
const without = (lists: Lists, id: CollectionId): Lists => ({ ...lists, ...withoutList(lists, id), order: lists.order.filter((one) => one !== id) });
const unsynced = ({ sync: _gone, ...meta }: Meta): Meta => meta;
const withMeta = (lists: Lists, id: CollectionId, change: Partial<Meta>): Lists => ({ ...lists, meta: { ...lists.meta, [id]: { ...lists.meta[id]!, ...change } } });
const isWaiting = (sync: Synced | undefined): boolean => sync !== undefined && Object.keys(sync.dirty).length > 0;

const withGone = (kept: Kept, id: CollectionId, at: number, last: Last | null): Kept => ({
  ...kept, gone: { ...kept.gone, [id]: at }, last: { ...kept.last, ...(last && { [id]: last }) },
});
/** What was not sent of a list that is being deleted, except copies of what is on another, and showing it to more people. */
function lastOf(one: One): Last | null {
  const { id: t, at: since, dirty } = one.meta.sync!;
  const keys = inTurn(one, Object.keys(dirty)).filter((key) => dirty[key]! >= 0);
  const changes = changesFor(one, dirty, keys).filter(({ f }) => f.see === undefined || f.see === 'private');
  return changes.length > 0 ? { t, since, changes } : null;
}

export function createEngine(needs: Needs) {
  const { clock } = needs;
  let kept: Kept | null = null;
  /** Goes up whenever it is started or stopped: what was asked for before that is not to be acted on. */
  let turn = 0;
  let shelf: Shelf | null = null;
  let seen: string | null = null;
  let making: CollectionId | null = null;
  /** Lists deleted before it was started: the app is open for some seconds before it is known who is here. */
  const early = new Map<CollectionId, { at: number; last: Last | null }>();
  /** They signed out. What is deleted then is only not wanted on this device. */
  let isLeft = false;
  /** The pins as last agreed. */
  let pins = new Set<CollectionId>();
  /** Lists that were refused whole. */
  const resting = new Map<CollectionId, { why: string; until: number }>();
  /** Ticks that arrived on groups' lists, whose words are still to be shared with the person's own. */
  const arrived = new Map<CollectionId, Set<ItemId>>();
  /** Groups' lists that something was taken off, whoever did it. Their own list that goes with one may have been given words by the server. */
  const lost = new Set<CollectionId>();
  /** Lists that came whole from the account to a device that had nothing of them. What was to be shared with a group's was, where that was done. */
  const whole = new Set<CollectionId>();

  const now = needs.lists;
  const synced = (lists = now()) => Object.keys(lists.meta).filter((id) => lists.meta[id]!.sync && oneOf(lists, id));
  const byTracker = (tracker: string, lists = now()) => synced(lists).find((id) => lists.meta[id]!.sync!.id === tracker);
  const save = async () => {
    const mine = turn;
    if (kept) await needs.write({ ...kept, offset: clock.offset });
    if (mine !== turn) throw new CallError('stopped');
  };

  async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
    const mine = turn;
    if (!kept) throw new CallError('stopped');
    let answer: unknown;
    try {
      answer = await needs.call(name, args);
    } catch (error) {
      if (mine !== turn) throw new CallError('stopped');
      throw error;
    }
    if (mine !== turn) throw new CallError('stopped');
    return answer as T;
  }

  // --- What the person did to the lists as a whole --------------------------------------

  /** The pins that were put in or taken out here since they were last looked at. */
  function takePins() {
    const there = needs.pinned();
    if (!there) return;
    const next = new Set(there);
    let lists = now();
    for (const id of new Set([...pins, ...next])) {
      const sync = lists.meta[id]?.sync;
      if (pins.has(id) === next.has(id) || !sync) continue;
      const at = clock.next();
      const { pin: _was, ...rest } = sync;
      lists = withMeta(lists, id, { sync: { ...rest, ...(next.has(id) && { pin: at }), dirty: { ...sync.dirty, [keyOf('me', 'pin')]: at } } });
    }
    pins = next;
    if (lists !== now()) needs.change(lists);
  }
  function putPins() {
    const there = needs.pinned();
    if (!there) return;
    const { meta } = now();
    const mine = there.filter((id) => !meta[id]?.sync);
    const theirs = synced().filter((id) => meta[id]!.sync!.pin !== undefined).sort((a, b) => meta[a]!.sync!.pin! - meta[b]!.sync!.pin!);
    const next = [...theirs, ...mine];
    pins = new Set(next);
    if (!same([...there], next)) needs.pin(next);
  }

  /** @param was the list as it was, with whatever had not been sent */
  function deletedHere(id: CollectionId, was: One) {
    const { sync } = was.meta;
    if (!kept) {
      if (!sync || isLeft) return;
      early.set(id, { at: clock.next(), last: lastOf(was) });
      void keepEarly().catch(() => {});
      return;
    }
    if (!sync && !needs.shipped(id) && making !== id) return;
    // One that had not met the account yet is only not wanted here. That deletes nothing that was used elsewhere.
    kept = withGone(kept, id, sync ? clock.next() : 0, sync ? lastOf(was) : null);
    void save().catch(() => {});
  }

  /** The app may be closed again before it is started. */
  async function keepEarly(): Promise<void> {
    const was = await needs.read();
    if (was && !kept && early.size > 0) await needs.write(withEarly(was));
  }
  const withEarly = (was: Kept) => [...early].reduce((next, [id, { at, last }]) => withGone(next, id, at, last), was);

  async function look(): Promise<Look> {
    const lists = now();
    const have = Object.fromEntries(synced(lists).map((id) => [lists.meta[id]!.sync!.id, lists.meta[id]!.sync!.at]));
    const answer = await call<Look>('sync_look', { p_seen: seen, p_have: have });
    clock.heard(answer.now);
    if (answer.shelf) shelf = answer.shelf;
    seen = answer.seen;
    // What was written down by a clock that was ahead, and numbers from before the database was put back from a copy.
    const [most, odd] = [clock.now(), new Set(answer.odd)];
    let next = now();
    for (const id of synced(next)) {
      const sync = next.meta[id]!.sync!;
      const late = Object.entries(sync.dirty).some(([, at]) => at > most);
      if (!late && !odd.has(sync.id)) continue;
      const dirty = late ? Object.fromEntries(Object.entries(sync.dirty).map(([key, at]) => [key, Math.min(at, most)])) : sync.dirty;
      next = withMeta(next, id, { sync: { ...sync, dirty, ...(odd.has(sync.id) && { at: 0 }) } });
    }
    if (next !== now()) needs.change(next);
    return answer;
  }

  /** Before it is deleted, as nobody here knows whether it will be. Sent again, or to a list that is not there, it does nothing. */
  async function sendLast({ t, since, changes }: Last): Promise<void> {
    let most = MOST_AT_ONCE;
    for (let from = 0; from < changes.length;) {
      let some = changes.slice(from, from + most);
      while (some.length > 1 && JSON.stringify(some).length > MOST_LETTERS) some = some.slice(0, Math.ceil(some.length / 2));
      try {
        const until = clock.now();
        const reply = await call<Reply>('sync_list', { p_tracker: t, p_since: since, p_changes: some.map((one) => ({ ...one, s: Math.min(one.s, until) })) });
        if (reply.off) return;
      } catch (error) {
        if (!(error instanceof CallError) || error.kind !== 'refused') throw error;
        // One of them is too much. It is found, and left out.
        if (some.length > 1) {
          most = Math.ceil(some.length / 2);
          continue;
        }
      }
      from += some.length;
    }
  }

  async function sendDeletions(): Promise<boolean> {
    let sent = false;
    for (const [id, at] of Object.entries(kept!.gone)) {
      const last = kept!.last?.[id];
      if (last) await sendLast(last);
      await call('sync_drop_list', { p_id: id, p_stamp: Math.min(at, clock.now()) });
      if (kept!.gone[id] === at) {
        delete kept!.gone[id];
        delete kept!.last?.[id];
      }
      kept!.buried[id] = at;
      sent = true;
    }
    if (sent) await save();
    return sent;
  }

  /** Lists that are only on this device are made in the account, and ones that were deleted elsewhere go. */
  async function makeAndRemove(): Promise<boolean> {
    let changed = false;
    const rows = new Map(shelf!.lists.map((row) => [row.id, row]));
    const there = new Set(shelf!.lists.map(({ t }) => t));
    for (const id of synced()) {
      const lists = now();
      const { sync, ...meta } = lists.meta[id]!;
      if (there.has(sync!.id) || isGroupList(meta)) continue;
      const at = shelf!.gone[id];
      const later = Object.values({ ...sync!.dirty, ...Object.fromEntries(Object.entries(sync!.refused ?? {}).map(([key, { s }]) => [key, s])) }).some((stamp) => stamp > (at ?? -1));
      // Something was done on it here after it was deleted there. Or the account has never heard of it.
      if (at === undefined || later) needs.change({ ...lists, meta: { ...lists.meta, [id]: meta } });
      else {
        kept!.buried[id] = at;
        needs.change(without(lists, id));
      }
      changed = true;
    }
    const untouched = new Set(needs.untouched());
    for (const id of [...now().order]) {
      const one = oneOf(now(), id);
      if (!one || one.meta.sync || isGroupList(one.meta) || rows.has(id)) continue;
      const at = shelf!.gone[id];
      if (untouched.has(id)) {
        if (at === undefined) continue;
        if (kept!.buried[id] !== at) {
          kept!.buried[id] = at;
          needs.change(without(now(), id));
          changed = true;
          continue;
        }
      }
      const rest = resting.get(id);
      if (rest && rest.until > clock.now()) continue;
      changed = (await make(id)) || changed;
    }
    if (changed) await save();
    return changed;
  }

  async function make(id: CollectionId): Promise<boolean> {
    const { list, meta } = oneOf(now(), id)!;
    const from = [meta.originId, id].find((one) => one !== undefined && needs.readyMade(one));
    making = id;
    try {
      const answer = await call<{ t?: string; made?: true; gone?: true }>('sync_make_list', {
        p_id: id, p_stamp: clock.next(),
        p_list: { title: list.title, kind: list.kind, form: list.formId, ranked: list.ranked, words: list.wording, ...(from && { made: from }) },
      });
      resting.delete(id);
      const lists = now();
      const one = oneOf(lists, id);
      // If it was there already, it is joined with what is on it, as any other is.
      if (!answer.made || !one) return true;
      const pin = needs.pinned()?.includes(id) ? clock.next() : undefined;
      const known: Synced = { id: answer.t!, at: 1, dirty: {}, ...(pin && { pin }) };
      const next = { ...one, meta: { ...one.meta, sync: known } };
      if (pin) pins.add(id);
      needs.change(withList(lists, id, { ...next, meta: { ...next.meta, sync: { ...known, dirty: allOf(next, needs.shipped(id), clock.next()) } } }));
      return true;
    } catch (error) {
      if (!(error instanceof CallError) || error.kind !== 'refused') throw error;
      resting.set(id, { why: error.why, until: clock.now() + REST_MS });
      return false;
    } finally {
      making = null;
    }
  }

  // --- One list -------------------------------------------------------------------------

  const around = (id: CollectionId, row: ShelfRow | undefined) => ({
    shipped: isGroupList(now().meta[id]) ? undefined : needs.shipped(id),
    joined: row?.j,
    // One that is not here any more goes by the name it had, which for a group's list is its number there.
    nameOf: (tracker: string) => byTracker(tracker) ?? tracker,
  });

  /** A list of the account's that is not on this device, or that has not been joined with the one that is. */
  async function fetchWhole(row: ShelfRow): Promise<void> {
    const reply = await call<Reply>('sync_list', { p_tracker: row.t, p_since: 0, p_changes: [] });
    if (reply.off || kept!.gone[row.id] !== undefined) {
      seen = null;
      return;
    }
    const came = row.g ? undefined : needs.shipped(row.id);
    const list = came?.list ?? { id: row.id, title: '', kind: 'queue' as const, formId: 'plain' as const, ranked: false, wording: { done: 'done', todo: 'to do', noun: 'thing' }, items: [] };
    const sync: Synced = { id: row.t, at: reply.to, dirty: {} };
    const blank: One = {
      list, tracker: came?.tracker ?? createTracker(list),
      meta: { origin: came ? 'sample' : 'own', visibility: row.g ? 'group' : 'private', archived: false, ...(row.g && { groupId: row.g }), sync },
    };
    const there = putTogether(blank, reply, new Set(), { ...around(row.id, row), shipped: came });
    if (row.g) there.meta.sync!.back = looksBack(there.list, there.tracker);
    const lists = now();
    const here = oneOf(lists, row.id);
    if (!here || isGroupList(here.meta) || here.meta.sync || row.g) {
      if (here && !row.g && here.meta.sync) return;
      whole.add(row.id);
      needs.change(withList(lists, row.id, there));
      return;
    }
    const known = new Set([...(reply.i ?? []).map((item) => item.id), ...(reply.x ?? [])]);
    // Not even something that they wrote: that is worth more than an example.
    const said = new Set([reply.o, reply.e, reply.n, reply.v].flatMap((about) => Object.entries(about ?? {}).flatMap(([about, what]) => (what === 0 ? [] : [about.split('/')[0]!]))));
    const unsaid = new Set(Object.values(came?.tracker.entries ?? {}).filter((entry) => entry.from === 'example' && !said.has(entry.itemId)).map((entry) => entry.itemId));
    const both = joined(there, here, came, new Set(reply.x), unsaid);
    const at = clock.next();
    const dirty = Object.fromEntries([...changedKeys(there, both)].map((key) => [key, (came && isAsItCame(both, came, key)) || isLookedUp(there, both, key) ? -at : at]));
    for (const id of unsaid) dirty[keyOf('own', 'ex', id)] = at;
    // Whoever made it may have been cut short before all of it was there.
    for (const { id } of came?.list.items ?? []) if (!known.has(id)) dirty[keyOf('item', 'new', id)] = 0;
    if (needs.pinned()?.includes(row.id) && sync.pin === undefined && there.meta.sync!.pin === undefined) {
      both.meta = { ...both.meta, sync: { ...both.meta.sync!, pin: at } };
      dirty[keyOf('me', 'pin')] = at;
      pins.add(row.id);
    }
    needs.change(withList(lists, row.id, { ...both, meta: { ...both.meta, sync: { ...both.meta.sync!, dirty } } }));
  }

  /** Send what is waiting on a list, and take in what is new on it. */
  async function bring(id: CollectionId, isNew: boolean): Promise<void> {
    let most = MOST_AT_ONCE;
    let ask = isNew;
    const tracker = now().meta[id]!.sync!.id;
    // Enough for any list there can be, and an end to it if something here should go round and round.
    for (let time = 0; time < 400; time += 1) {
      const lists = now();
      const one = oneOf(lists, id);
      const sync = one?.meta.sync;
      if (!one || sync?.id !== tracker) return;
      const isOld = isGroupList(one.meta) && sync.back !== undefined && sync.back !== looksBack(one.list, one.tracker) && !isWaiting(sync);
      if (!ask && !isWaiting(sync) && sync.at > 0 && !isOld) return;
      let keys = inTurn(one, Object.keys(sync.dirty)).slice(0, most);
      let changes = changesFor(one, sync.dirty, keys);
      while (keys.length > 1 && JSON.stringify(changes).length > MOST_LETTERS) {
        keys = keys.slice(0, Math.ceil(keys.length / 2));
        changes = changesFor(one, sync.dirty, keys);
      }
      let reply: Reply;
      try {
        reply = await call<Reply>('sync_list', { p_tracker: tracker, p_since: isOld ? 0 : sync.at, p_changes: changes });
      } catch (error) {
        if (!(error instanceof CallError) || error.kind !== 'refused' || changes.length === 0) throw error;
        // One of them was too much for the whole call. Fewer at a time, then, to find out which.
        if (keys.length > 1) most = Math.ceil(keys.length / 2);
        else refuse(id, tracker, keys[0]!, sync.dirty[keys[0]!]!, error.why);
        continue;
      }
      if (reply.off) {
        seen = null;
        return;
      }
      take(id, tracker, reply, Object.fromEntries(keys.map((key) => [key, sync.dirty[key]!])));
      ask = false;
    }
    throw new CallError('failed', 'round-and-round');
  }

  function refuse(id: CollectionId, tracker: string, key: Key, s: number, why: string) {
    const sync = now().meta[id]?.sync;
    if (sync?.id !== tracker || sync.dirty[key] !== s) return;
    const { [key]: _it, ...dirty } = sync.dirty;
    needs.change(withMeta(now(), id, { sync: { ...sync, dirty, refused: { ...sync.refused, [key]: { s, why } } } }));
  }

  /** What the server answered, on the list as it is by now. */
  function take(id: CollectionId, tracker: string, reply: Reply, sent: Record<Key, number>) {
    let lists = now();
    const one = oneOf(lists, id);
    const sync = one?.meta.sync;
    if (!one || !sync || sync.id !== tracker) return;
    const dirty = { ...sync.dirty };
    const refused = { ...sync.refused };
    for (const [key, at] of Object.entries(sent)) if (dirty[key] === at) delete dirty[key];
    const here = new Set(allItems(one.list, one.tracker).map((item) => item.id));
    for (const { k, i, f, why } of reply.no ?? []) {
      for (const [key, at] of Object.entries(sent)) {
        const { kind, field, id: about, item } = partsOf(key);
        if (kind !== k || about !== i || dirty[key] !== undefined || sync.dirty[key] !== at) continue;
        if (f && !f.includes(field) && !(k === 'item' && f.includes('new'))) continue;
        const whole = keyOf('item', 'new', item);
        if (why === 'no_item' && here.has(item) && !refused[whole] && sent[whole] === undefined) {
          // It is here and not there, such as one that has come with the app since. It goes first, and this again.
          dirty[key] = at;
          // Nobody said so now: what somebody wrote on it before, on another device, is not to give way to it.
          dirty[whole] ??= 0;
        } else if (here.has(item) || kind === 'list' || kind === 'me') refused[key] = { s: at, why: why === 'no_item' ? refused[whole]?.why ?? why : why };
      }
    }
    const { refused: _was, ...rest } = sync;
    const held = new Set([...Object.keys(dirty), ...Object.keys(refused)]);
    const row = shelf?.lists.find(({ t }) => t === tracker);
    const next = putTogether({ ...one, meta: { ...one.meta, sync: { ...rest, at: reply.to, dirty, ...(Object.keys(refused).length > 0 && { refused }) } } }, reply, held, around(id, row));
    if (isGroupList(next.meta)) {
      // They ticked it, and so had somebody else, whose name is on it there. It is theirs all the same.
      const ours = Object.keys(sent).flatMap((key) => {
        const { kind, field, id: item } = partsOf(key);
        const entry = next.tracker.entries[item];
        const row = reply.e?.[item];
        return kind === 'entry' && field === 'done' && row?.d && !row.by && entry?.status === 'done' && !entry.from ? [keyOf('own', 'mine', item)] : [];
      });
      const at = ours.length > 0 ? clock.next() : 0;
      next.meta = {
        ...next.meta,
        sync: { ...next.meta.sync!, back: looksBack(next.list, next.tracker), dirty: { ...next.meta.sync!.dirty, ...Object.fromEntries(ours.map((key) => [key, at])) } },
      };
      if (reply.x?.length) lost.add(id);
      const left = new Set(allItems(next.list, next.tracker).map((item) => item.id));
      lists = beforeGoing(lists, id, [...here].filter((item) => !left.has(item)), clock, true);
      for (const [item, entry] of Object.entries(next.tracker.entries)) {
        if (entry.status === 'done' && one.tracker.entries[item]?.status !== 'done') arrived.set(id, (arrived.get(id) ?? new Set()).add(item));
      }
    }
    needs.change(withList(lists, id, next));
  }

  // --- All of them together --------------------------------------------------------------

  /** A group's list is not theirs any more. What the account kept of it is on their own by now, and what had not been sent goes there too. */
  function leaveGroups() {
    const there = new Set(shelf!.lists.map(({ t }) => t));
    for (const id of synced()) {
      let lists = now();
      const { sync, ...meta } = lists.meta[id]!;
      if (!isGroupList(meta) || there.has(sync!.id)) continue;
      arrived.delete(id);
      const row = shelf!.lists.find(({ k }) => k === sync!.id);
      const copy = row && byTracker(row.t);
      const unsent = Object.keys(sync!.dirty).filter((key) => !/^(me|list)\.|^own\.(mine|ex):/.test(key));
      const typed = new Set(unsent.filter((key) => key.startsWith('item.new:')).map((key) => partsOf(key).id));
      const theirCopy = copy ? oneOf(lists, copy)! : null;
      if (theirCopy && !meta.personalId) {
        // What the account kept is the list as it had it. With what was not sent yet, it is the list as it was here.
        if (unsent.length > 0) {
          const { list, tracker } = personalCopy(lists.lists[id]!, lists.trackers[id]!, copy!);
          // Each said when it was said. The account has the rest by its own time too, and the later of the two stays.
          const dirty = Object.fromEntries(unsent.map((key) => [key, sync!.dirty[key]!]));
          lists = withList(lists, copy!, { list, tracker, meta: { ...theirCopy.meta, sync: { ...theirCopy.meta.sync!, at: 0, dirty: { ...theirCopy.meta.sync!.dirty, ...dirty } } } });
        }
        needs.change(without(lists, id));
        continue;
      }
      const linked = meta.personalId;
      const own = linked && lists.meta[linked] ? linked : null;
      if (own && unsent.length === 0) {
        needs.change(without(lists, id));
        continue;
      }
      if (own && typed.size > 0) {
        const known = new Set(allItems(lists.lists[own]!, lists.trackers[own]!).map((item) => item.id));
        const more = allItems(lists.lists[id]!, lists.trackers[id]!).filter((item) => typed.has(item.id) && !known.has(item.id));
        lists = { ...lists, trackers: { ...lists.trackers, [own]: more.reduce(addItem, lists.trackers[own]!) } };
      }
      const { shelf: left, keptAs } = letGo(lists, id, new Date(clock.now()), typed.size > 0);
      const next: Lists = { ...lists, ...left, order: lists.order.filter((one) => Object.hasOwn(left.lists, one)) };
      if (keptAs === id) next.meta = { ...next.meta, [id]: unsynced(next.meta[id]!) };
      const group = oneOf(now(), id)!;
      let after = noteChanges(now(), next, () => clock.next());
      // It was said when it was said, and not now: what another device of theirs said since is to stay. A copy
      // of it may have gone there already, as one that gives way to anything. The person did say it, and then.
      const home = own ? oneOf(after, own) : null;
      if (home?.meta.sync) {
        const { dirty } = home.meta.sync;
        const old = lists.meta[own!]!.sync?.dirty ?? {};
        const said = unsent.filter((key) => sync!.dirty[key]! > 0 && (dirty[key] === undefined ? isCopyOf(home, group, key) : dirty[key] !== old[key] || dirty[key]! < 0));
        after = withMeta(after, own!, { sync: { ...home.meta.sync, dirty: { ...dirty, ...Object.fromEntries(said.map((key) => [key, Math.max(sync!.dirty[key]!, old[key] ?? 0)])) } } });
      }
      needs.change(after);
    }
  }

  /** Which lists belong together, and what follows from that. */
  function relate() {
    let lists = now();
    const rows = shelf!.lists;
    for (const row of rows) {
      const id = byTracker(row.t, lists);
      if (!id) continue;
      const meta = lists.meta[id]!;
      const next: Meta = { ...meta };
      if (row.g) {
        const mine = rows.find((one) => one.t === row.l) ?? rows.find((one) => !one.g && one.o === row.o);
        const own = row.l && byTracker(row.l, lists);
        next.groupId = row.g;
        next.visibility = 'group';
        next.originId = row.m ?? (mine && byTracker(mine.t, lists)) ?? row.o;
        if (row.apart) next.personalId = null;
        else if (own) next.personalId = own;
        else delete next.personalId;
        if (own && own !== meta.personalId && !whole.has(own)) arrived.set(id, new Set(allItems(lists.lists[id]!, lists.trackers[id]!).map((item) => item.id)));
      } else if (row.m && row.m !== id) next.originId = row.m;
      if (!same({ ...meta, sync: 0 }, { ...next, sync: 0 })) lists = { ...lists, meta: { ...lists.meta, [id]: next } };
    }
    const trackers = settle(lists);
    if (Object.keys(trackers).some((id) => trackers[id] !== lists.trackers[id])) lists = { ...lists, trackers };
    if (lists !== now()) needs.change(lists);
    let shared = lists;
    for (const [id, items] of arrived) {
      const group = oneOf(shared, id);
      // Some of them may have been taken off it since.
      if (group) shared = { ...shared, trackers: shareWritten(shared, id, allItems(group.list, group.tracker).flatMap((item) => (items.has(item.id) ? [item.id] : []))) };
    }
    arrived.clear();
    whole.clear();
    if (shared !== lists) needs.change(noteChanges(lists, shared, () => clock.next()));
  }

  /** The order they are in on the home page: the later of the two, with whatever only one of them has left where it is. */
  async function arrange(): Promise<void> {
    const agreed = kept!.home;
    const theirs = shelf!.home;
    const mine = () => now().order.filter((id) => now().meta[id]?.sync);
    const known = new Set(agreed.ids);
    const here = mine();
    const isMoved = movedIn(agreed.ids.filter((id) => here.includes(id)), here.filter((id) => known.has(id))).length > 0;
    const isMore = here.some((id) => !known.has(id) && !theirs?.ids.includes(id));
    if (theirs && theirs.s > agreed.s && !isMoved) {
      const { order } = now();
      const listed = new Set(theirs.ids);
      const next = placed(theirs.ids.filter((id) => order.includes(id)), order, new Set(order.filter((id) => !listed.has(id))));
      kept!.home = { s: theirs.s, ids: next.filter((id) => now().meta[id]?.sync) };
      if (!same(next, order)) needs.change({ ...now(), order: next });
      await save();
      if (!isMore) return;
    } else if (!isMoved && !isMore) return;
    const [s, ids] = [clock.next(), mine()];
    await call('sync_home', { p_stamp: s, p_ids: ids });
    kept!.home = { s, ids };
    shelf = { ...shelf!, home: { s, ids } };
    await save();
  }

  async function round(): Promise<void> {
    takePins();
    let answer = await look();
    // Whatever this makes or takes off is looked at again, to have it with the rest.
    for (let time = 0; time < 3; time += 1) {
      const [dropped, made] = [await sendDeletions(), await makeAndRemove()];
      if (!dropped && !made) break;
      answer = await look();
    }
    const fresh = new Set(answer.new);
    // Groups' lists first: a tick there is on its way to the person's own, and must not be overtaken by it.
    for (const row of [...shelf!.lists].sort((a, b) => Number(b.g !== undefined) - Number(a.g !== undefined))) {
      const id = byTracker(row.t);
      if (id) await bring(id, fresh.has(row.t) || [...lost].some((one) => now().meta[one]?.personalId === id));
      else {
        await fetchWhole(row);
        const got = byTracker(row.t);
        if (got) await bring(got, false);
      }
    }
    lost.clear();
    leaveGroups();
    relate();
    takePins();
    putPins();
    await arrange();
  }

  const lists = () => now();
  return {
    /** False if the lists here are in somebody else's account: then nothing is done with them. */
    async start(who: string): Promise<boolean> {
      const mine = ++turn;
      const was = await needs.read();
      if (mine !== turn) return true;
      if (was && was.who !== who && synced().length > 0) return false;
      let next = was?.who === who ? was : null;
      clock.offset = was?.offset ?? 0;
      if (!next) {
        const untouched = new Set(needs.untouched());
        if (now().order.some((id) => !untouched.has(id))) await needs.keepCopy(who, now());
        if (mine !== turn) return true;
        next = { who, gone: {}, buried: {}, home: { s: 0, ids: [] }, offset: clock.offset };
      }
      // Whatever is still here was not deleted after all.
      if (was?.who === who) next = withEarly(next);
      early.clear();
      isLeft = false;
      const isGone = ([id]: [string, unknown]) => !oneOf(now(), id);
      kept = { ...next, gone: Object.fromEntries(Object.entries(next.gone).filter(isGone)), last: Object.fromEntries(Object.entries(next.last ?? {}).filter(isGone)) };
      shelf = null;
      seen = null;
      resting.clear();
      arrived.clear();
      lost.clear();
      whole.clear();
      let all = now();
      for (const id of synced()) {
        const { refused, ...sync } = all.meta[id]!.sync!;
        // It may be taken by now: an upgrade, or something made smaller elsewhere.
        if (refused) all = withMeta(all, id, { sync: { ...sync, dirty: { ...Object.fromEntries(Object.entries(refused).map(([key, { s }]) => [key, s])), ...sync.dirty } } });
      }
      if (all !== now()) needs.change(all);
      pins = new Set(synced().filter((id) => now().meta[id]!.sync!.pin !== undefined));
      await save();
      return true;
    },
    stop() {
      turn += 1;
      isLeft = true;
      early.clear();
      kept = null;
      shelf = null;
      seen = null;
    },
    isRunning: () => kept !== null,
    deletedHere,
    /** Everything waiting is sent and everything new is here. Rejects with a `CallError` if that could not be done. */
    async run(): Promise<void> {
      for (let time = 0; time < 5; time += 1) {
        await round();
        if (!lists().order.some((id) => isWaiting(lists().meta[id]?.sync)) && Object.keys(kept!.gone).length === 0) return;
      }
    },
    isWaiting: () => Object.values(lists().meta).some(({ sync }) => isWaiting(sync)) || Object.keys(kept?.gone ?? {}).length > 0,
    refused: (): Refused[] => [
      ...[...resting].filter(([id]) => oneOf(now(), id)).map(([listId, { why }]) => ({ listId, itemId: null, why })),
      ...synced().flatMap((listId) => {
        const all = Object.entries(now().meta[listId]!.sync!.refused ?? {}).map(([key, { why }]) => ({ listId, itemId: partsOf(key).item || null, why }));
        return all.filter((one, at) => all.findIndex(({ itemId, why }) => itemId === one.itemId && why === one.why) === at);
      }),
    ],
    trackerIdOf: (id: CollectionId): string | null => oneOf(now(), id)?.meta.sync?.id ?? null,
    listIdOf: (tracker: string): CollectionId | null => byTracker(tracker) ?? null,
  };
}
export type Engine = ReturnType<typeof createEngine>;
