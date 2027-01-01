/**
 * A device with lists on it, for the tests of `src/services/sync`: the real engine, over
 * the least of a list store. What a person does goes through the same rules the app's
 * own store uses (`src/core`), and is written down the same way.
 */
import {
  allItems, applyRating, asExample, beginRating, claim, createTracker, follow, isUntouchedExample, link, removeCustomItem, setNote, tickOn, untickOn, withoutList, withShortlistDates,
  type Collection, type CollectionId, type Item, type ItemId, type Sentiment, type Tracker,
} from '@/core';
import { caller } from '@/services/sync/call';
import { CallError, createEngine, type Kept } from '@/services/sync/engine';
import { beforeGoing, Clock, noteChanges, oneOf } from '@/services/sync/record';
import type { Change, Lists, Meta } from '@/services/sync/types';

import { standIn } from './client';
import type { TestDatabase } from './harness';

const wording = { done: 'seen', todo: 'to see', noun: 'film' };
export const listOf = (id: string, items: string[], change: Partial<Collection> = {}): Collection => ({
  id, title: `List ${id}`, kind: 'queue', formId: 'plain', ranked: true, wording,
  items: items.map((one) => ({ id: one, title: `Thing ${one}` })), ...change,
});

/** What the app comes with: an example with things done on it, and one of a ready-made set. */
export const samples: { collection: Collection; tracker: Tracker }[] = [
  { collection: listOf('films', ['heat', 'ran', 'alien', 'jaws', 'brazil']), done: ['heat', 'ran'], first: [] as string[] },
  { collection: listOf('peaks', ['ben', 'scafell', 'snowdon', 'tryfan'], { kind: 'set' }), done: ['ben'], first: ['tryfan'] },
].map(({ collection, done, first }) => ({
  collection,
  tracker: asExample(createTracker(collection, {
    done: done.map((itemId, at) => ({ itemId, doneAt: `2026-01-0${at + 1}T10:00:00.000Z`, sentiment: 'loved' as const, note: `Example ${itemId}` })), queueFirst: first,
  })),
}));

/** The names the server knows, for each kind of change. */
const known = new WeakMap<TestDatabase, Promise<Record<string, string[]>>>();
export function knownFields(db: TestDatabase): Promise<Record<string, string[]>> {
  if (!known.has(db)) known.set(db, db.admin.value(`select jsonb_object_agg(k, private.sync_fields(k)) from unnest(array['list', 'me', 'item', 'own', 'entry', 'rated', 'note', 'visit']) k`));
  return known.get(db)!;
}

export type Fault = 'lost' | 'answer-lost' | 'twice' | 'late' | null;

/** `plain` of src/services/lookup/match.ts on the branch lists-easier, which private.sync_plain is to agree with. */
export const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ')
  .replace(/(neighbo|colo|favo|harbo|hono)ur/g, '$1r').replace(/['’.]/g, '').replace(/[^a-z0-9\u00df-\u024f]+/g, ' ').trim().replace(/^(the|a|an) /, '');
const lower = (text: string) => text.toLowerCase().replace(/ς/g, 'σ');
export const sameName = (a: string, b: string) => lower(a) === lower(b) || (plain(a) !== '' && plain(a) === plain(b));
function markedAs(facts: NonNullable<Item['facts']>, keep: (key: string) => boolean): NonNullable<Item['facts']> {
  const { looked, ...rest } = facts;
  const left = String(looked ?? '').split(' ').filter((key) => key && keep(key)).join(' ');
  return left ? { ...rest, looked: left } : rest;
}

export class Phone {
  lists: Lists;
  kept: Kept | null = null;
  pins: CollectionId[] = [];
  copies: { who: string; lists: Lists }[] = [];
  /** Requests that are still somewhere on the way. */
  readonly late: (() => Promise<unknown>)[] = [];
  /** What goes wrong with the next one. */
  fault: () => Fault = () => null;
  asked: { name: string; args: any; answer: any }[] = [];
  offline = false;
  readonly clock: Clock;
  engine: ReturnType<typeof createEngine>;
  readonly server;

  constructor(readonly db: TestDatabase, readonly who: string, skew = 0, withSamples = false) {
    this.clock = new Clock(() => Date.now() + skew);
    const shown = withSamples ? samples : [];
    this.lists = {
      lists: Object.fromEntries(shown.map(({ collection }) => [collection.id, collection])),
      trackers: Object.fromEntries(shown.map(({ collection, tracker }) => [collection.id, tracker])),
      meta: Object.fromEntries(shown.map(({ collection }) => [collection.id, { origin: 'sample', visibility: 'groups', archived: false } as Meta])),
      order: shown.map(({ collection }) => collection.id),
    };
    this.server = standIn(db, who);
    this.engine = this.open();
  }

  /** As when the app is opened: whatever was only in memory is gone. */
  open() {
    this.lists = JSON.parse(JSON.stringify(this.lists)) as Lists;
    this.kept &&= JSON.parse(JSON.stringify(this.kept)) as Kept;
    const ask = caller(this.server.client).call;
    this.engine = createEngine({
      clock: this.clock,
      lists: () => this.lists,
      change: (next) => { this.lists = next; },
      shipped: (id) => {
        const one = samples.find(({ collection }) => collection.id === id);
        return one && { list: one.collection, tracker: one.tracker };
      },
      readyMade: (id) => samples.some(({ collection }) => collection.id === id) || id === 'tube',
      untouched: () => samples.filter((one) => {
        const here = oneOf(this.lists, one.collection.id);
        return here && isUntouchedExample({ collection: here.list, tracker: here.tracker, meta: here.meta }, one, this.pins.includes(one.collection.id));
      }).map(({ collection }) => collection.id),
      pinned: () => this.pins,
      pin: (ids) => { this.pins = ids; },
      read: async () => this.kept,
      write: async (kept) => { this.kept = JSON.parse(JSON.stringify(kept)) as Kept; },
      keepCopy: async (who, lists) => { this.copies.push({ who, lists }); },
      call: async (name, args) => {
        // One it does not know would be passed over there, and the change lost.
        const fields = await knownFields(this.db);
        for (const { k, f } of (args.p_changes ?? []) as Change[]) {
          for (const name of Object.keys(f)) if (!fields[k]?.includes(name)) throw new Error(`${k}.${name} is not in private.sync_fields`);
        }
        const fault = this.offline ? 'lost' : this.fault();
        if (fault === 'lost') throw new CallError('offline');
        if (fault === 'late') {
          this.late.push(() => ask(name, args).catch(() => {}));
          throw new CallError('offline');
        }
        const answer = await ask(name, args);
        this.asked.push({ name, args, answer });
        if (fault === 'twice') await ask(name, args).catch(() => {});
        if (fault === 'answer-lost') throw new CallError('offline');
        return answer;
      },
    });
    return this.engine;
  }

  /** Start it if need be, and go round once. */
  async sync(): Promise<boolean> {
    try {
      if (!this.engine.isRunning() && !(await this.engine.start(this.who))) return false;
      await this.engine.run();
      return true;
    } catch (error) {
      if (error instanceof CallError && error.kind !== 'refused') return false;
      throw error;
    }
  }

  // --- What a person does ------------------------------------------------------------------

  change(make: (now: Lists) => Lists) {
    this.lists = noteChanges(this.lists, make(this.lists), () => this.clock.next());
  }
  private onList(id: CollectionId, make: (tracker: Tracker, list: Collection) => Tracker, itemId?: ItemId) {
    this.change((now) => {
      const { [id]: list } = now.lists;
      const was = now.trackers[id];
      if (!list || !was) return now;
      const next = withShortlistDates(list, was, claim(was, make(was, list), itemId), new Date());
      if (next === was) return now;
      return { ...now, trackers: follow({ ...now, trackers: { ...now.trackers, [id]: next } }, id, was, new Date()) };
    });
  }
  make(list: Collection, meta: Partial<Meta> = {}): CollectionId {
    this.change((now) => ({
      lists: { ...now.lists, [list.id]: list }, trackers: { ...now.trackers, [list.id]: createTracker(list) },
      meta: { ...now.meta, [list.id]: { origin: 'own', visibility: 'groups', archived: false, addedAt: '2026-12-31T10:00:00.000Z', ...meta } },
      order: [list.id, ...now.order],
    }));
    return list.id;
  }
  tick(id: CollectionId, item: ItemId, at = new Date()) { this.onList(id, (tracker, list) => tickOn(list, tracker, item, at)); }
  untick(id: CollectionId, item: ItemId) { this.onList(id, (tracker, list) => untickOn(list, tracker, item)); }
  note(id: CollectionId, item: ItemId, note: string) { this.onList(id, (tracker) => setNote(tracker, item, note)); }
  rate(id: CollectionId, item: ItemId, sentiment: Sentiment, at = 0) {
    this.onList(id, (tracker) => {
      if (tracker.entries[item]?.status !== 'done') return tracker;
      const run = beginRating(tracker.ratings, item, sentiment);
      const place = Math.min(at, run.hi);
      return applyRating(tracker, { ...run, lo: place, hi: place });
    }, item);
  }
  /** As `removeItem` in the store. */
  takeOff(id: CollectionId, item: ItemId) {
    this.lists = beforeGoing(this.lists, id, [item], this.clock);
    const off = this.lists.lists[id]!.items.find((one) => one.id === item);
    if (!off) return this.onList(id, (tracker) => removeCustomItem(tracker, item));
    this.change((now) => {
      const [list, was] = [now.lists[id]!, now.trackers[id]!];
      const without = removeCustomItem({ ...was, customItems: [...was.customItems, off] }, item);
      return {
        ...now, lists: { ...now.lists, [id]: { ...list, items: list.items.filter((one) => one !== off) } },
        trackers: { ...now.trackers, [id]: withShortlistDates(list, was, without, new Date()) },
      };
    });
  }
  /** A change to a thing itself, as `editItem` in the store. */
  editItem(id: CollectionId, item: ItemId, change: Partial<Omit<Item, 'id'>>) {
    this.change((now) => {
      const on = <T extends Item>(items: T[]) => (items.some((one) => one.id === item) ? items.map((one) => (one.id === item ? { ...one, ...change } : one)) : items);
      const [list, tracker] = [now.lists[id]!, now.trackers[id]!];
      return { ...now, lists: { ...now.lists, [id]: { ...list, items: on(list.items) } }, trackers: { ...now.trackers, [id]: { ...tracker, customItems: on(tracker.customItems) } } };
    });
  }
  // As `renameItem`, `setItemDetails` and `fillIn` in the store of the branch lists-easier.
  rename(id: CollectionId, itemId: ItemId, title: string) {
    const item = this.items(id).find((one) => one.id === itemId)!;
    const change: Partial<Omit<Item, 'id'>> = { title };
    if (!sameName(item.title, title) && (item.facts?.looked !== undefined || item.facts?.art !== undefined)) {
      const { looked, art: _art, ...facts } = item.facts;
      for (const key of String(looked ?? '').split(' ')) {
        if (key === 'subtitle') change.subtitle = undefined;
        else delete facts[key];
      }
      change.facts = facts;
    }
    this.editItem(id, itemId, change);
  }
  subtitle(id: CollectionId, itemId: ItemId, subtitle: string | undefined) {
    const item = this.items(id).find((one) => one.id === itemId)!;
    const theirs = subtitle !== item.subtitle && item.facts?.looked !== undefined;
    this.editItem(id, itemId, theirs ? { subtitle, facts: markedAs(item.facts!, (key) => key !== 'subtitle') } : { subtitle });
  }
  fillIn(id: CollectionId, itemId: ItemId, found: Partial<Pick<Item, 'subtitle' | 'facts'>>, off = false): Partial<Pick<Item, 'subtitle' | 'facts'>> {
    const item = this.items(id).find((one) => one.id === itemId)!;
    const facts = { ...item.facts };
    const put: Partial<Pick<Item, 'subtitle' | 'facts'>> = {};
    const change: Partial<Omit<Item, 'id'>> = {};
    if (found.subtitle && (off ? item.subtitle === found.subtitle : !item.subtitle)) {
      put.subtitle = found.subtitle;
      change.subtitle = off ? undefined : found.subtitle;
    }
    for (const [key, value] of Object.entries(found.facts ?? {})) {
      if (off ? facts[key] !== value : facts[key] !== undefined) continue;
      (put.facts ??= {})[key] = value;
      if (!off) facts[key] = value;
      else if (key === 'art') facts[key] = 'none';
      else delete facts[key];
    }
    if (!put.subtitle && !put.facts) return {};
    const got = [...(put.subtitle ? ['subtitle'] : []), ...Object.keys(put.facts ?? {})];
    if (!off) facts.looked = [...new Set([...String(facts.looked ?? '').split(' '), ...got])].join(' ').trim();
    change.facts = off ? markedAs(facts, (key) => !got.includes(key)) : facts;
    this.editItem(id, itemId, change);
    return put;
  }
  /** Straight onto the tracker, for what needs no rule. */
  edit(id: CollectionId, make: (tracker: Tracker) => Tracker) { this.onList(id, make); }
  editList(id: CollectionId, change: Partial<Collection>) {
    this.change((now) => (now.lists[id] ? { ...now, lists: { ...now.lists, [id]: { ...now.lists[id]!, ...change } } } : now));
  }
  editMeta(id: CollectionId, change: Partial<Meta>) {
    this.change((now) => (now.meta[id] ? { ...now, meta: { ...now.meta, [id]: { ...now.meta[id]!, ...change } } } : now));
  }
  link(id: CollectionId, own: CollectionId | null) { this.change((now) => link(now, id, own, new Date())); }
  drop(id: CollectionId) {
    const was = oneOf(this.lists, id)!;
    this.lists = { ...this.lists, ...withoutList(this.lists, id), order: this.lists.order.filter((one) => one !== id) };
    this.engine.deletedHere(id, was);
  }

  // --- What can be seen --------------------------------------------------------------------

  items(id: CollectionId) { return allItems(this.lists.lists[id]!, this.lists.trackers[id]!); }
  entry(id: CollectionId, item: ItemId) { return this.lists.trackers[id]?.entries[item]; }
  done(id: CollectionId): ItemId[] {
    return Object.values(this.lists.trackers[id]?.entries ?? {}).filter((one) => one.status === 'done' && one.from !== 'example').map((one) => one.itemId).sort();
  }
  waiting() { return Object.values(this.lists.meta).flatMap(({ sync }) => Object.keys(sync?.dirty ?? {})); }
  trackerOf(id: CollectionId) { return this.engine.trackerIdOf(id)!; }

  /** All a person could notice of their lists, for comparing two devices. @param all with the examples that nobody has touched */
  view(all = true) {
    // No facts left is the same as no facts.
    const item = ({ facts, ...rest }: Item) => ({ ...rest, ...(facts && Object.keys(facts).length > 0 && { facts }) });
    const sorted = <T>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).sort(([a], [b]) => (a < b ? -1 : 1)));
    return Object.fromEntries(Object.keys(this.lists.lists).filter((id) => all || this.lists.meta[id]!.sync).sort().map((id) => {
      const { list, tracker, meta } = oneOf(this.lists, id)!;
      const { sync, tookOff: _here, ...about } = meta;
      const { entries, customItems, queue, ratings, shortlist, shortlistedAt, ...rest } = tracker;
      const kept = Object.values(entries).flatMap((entry) => {
        const { held, copied, pictures, ...others } = entry;
        const blank = entry.status === 'todo' && Object.keys(entry).length === 2;
        return blank ? [] : [[entry.itemId, sorted({ ...others, ...(pictures?.length && { pictures }), ...(held && { held }), ...(copied?.length && { copied: [...copied].sort() }) })]];
      });
      return [id, JSON.parse(JSON.stringify({
        list: { ...list, items: list.items.map((one) => sorted(item(one) as never)) }, customItems: customItems.map((one) => sorted(item(one) as never)), queue, ratings,
        entries: sorted(Object.fromEntries(kept)), shortlist: [...(shortlist ?? [])].sort(), shortlistedAt: sorted(shortlistedAt ?? {}),
        rest: sorted(rest), meta: sorted(about), pin: sync?.pin !== undefined,
      }))];
    }));
  }
}
