/**
 * A device for the adapter's tests: the adapter on the real keeping in step
 * (`src/services/sync/engine.ts`), over the least of a list store. The lists themselves,
 * and all that can happen to them on the way, have tests of their own: `sync.dbtest.ts`.
 */
import type { Collection, CollectionId, ItemId } from '@/core';
import { ownProgress, personalCopyOf, setWhoSees } from '@/core';
import type { ListSource, OwnList } from '@/services/backend/local/lists';
import { SupabaseBackend } from '@/services/backend/supabase/SupabaseBackend';
import type { ListSync } from '@/services/backend/supabase/contract';
import { createDraft } from '@/services/backend/supabase/draft';
import type { Backend, BackendError, MyProfile, Result, Session } from '@/services/backend/types';
import { caller } from '@/services/sync/call';
import { createEngine, type Kept } from '@/services/sync/engine';

import { standIn, type StandIn } from './client';
import type { Actor, TestDatabase } from './harness';
import { Phone } from './sync.device';

const wording = { done: 'seen', todo: 'to see', noun: 'film' };
export const films: Collection = {
  id: 'films', title: 'Films to see', kind: 'set', formId: 'plain', wording,
  items: ['heat', 'ran', 'alien'].map((id) => ({ id, title: `The film ${id}` })),
};
/** What the app would have: two ready-made lists. */
export const shipped = [
  { ...films, title: 'Films worth seeing', description: 'Three of them.', interests: ['films'] },
  { ...films, id: 'peaks', title: 'Peaks', description: 'High ones.', interests: ['walking'], items: [{ id: 'ben', title: 'Ben Nevis', group: 'Scotland', lat: 56.8, lng: -5 }] },
].map(({ items, description, interests, ...list }) => ({
  ...list, description, interests, itemCount: items.length, load: async () => ({ ...list, items }),
}));

/** With the ready-made lists above, and nothing on it that came with the app. */
class OwnPhone extends Phone {
  /** Gives up on what is on its way. */
  abort = () => {};

  override open() {
    const { call, abort } = caller(this.server.client);
    this.abort = abort;
    this.engine = createEngine({
      clock: this.clock,
      lists: () => this.lists,
      change: (next) => { this.lists = next; },
      shipped: () => undefined,
      readyMade: (id) => shipped.some((one) => one.id === id),
      untouched: () => [],
      pinned: () => this.pins,
      pin: (ids) => { this.pins = ids; },
      read: async () => this.kept,
      write: async (kept) => { this.kept = JSON.parse(JSON.stringify(kept)) as Kept; },
      keepCopy: async (who, lists) => { this.copies.push({ who, lists }); },
      call,
    });
    return this.engine;
  }
}

export interface Device {
  backend: SupabaseBackend;
  server: StandIn;
  /** What is on the device, and what the person does there. */
  phone: Phone;
  lists: Pick<ListSource, 'all' | 'get'>;
  sync: ListSync;
  /** How often everything was sent and fetched. */
  synced: () => number;
  /** Make a list of one's own on the device. */
  make(list?: Partial<Collection>): CollectionId;
}

const refusesAll = new Proxy({}, { get: () => async () => ({ ok: false, error: { kind: 'not-signed-in' } }) });

/** @param who null for somebody using the app without an account */
export function device(db: TestDatabase, who: Actor | null, options: { rewards?: () => { level: number; badges: { badgeId: string; tier: number; at?: string }[] }; limitMs?: number; invitation?: string; kept?: Map<string, string> } = {}): Device {
  const phone = new OwnPhone(db, who?.id ?? '');
  // Its own fields are only there once it has been made.
  phone.open();
  const server = who ? phone.server : standIn(db, null);
  let times = 0;
  let front = () => {};

  // One at a time, and one that is asked for begins from then on, as in `src/services/sync/index.ts`.
  let last: Promise<unknown> = Promise.resolve();
  const sync: ListSync = {
    startSync: () => {},
    stopSync: async () => { phone.engine.stop(); phone.abort(); },
    syncNow: () => {
      const next = last.then(() => {
        times += 1;
        return phone.sync();
      });
      last = next.catch(() => {});
      return next;
    },
    trackerIdOf: (id) => phone.engine.trackerIdOf(id),
    listIdOf: (tracker) => phone.engine.listIdOf(tracker),
  };

  const get = (id: CollectionId): OwnList | null => {
    const { lists, trackers, meta } = phone.lists;
    if (!Object.hasOwn(lists, id)) return null;
    const { visibility, groupId = null, originId = id, personalId } = meta[id]!;
    return { collection: lists[id]!, tracker: trackers[id]!, mine: ownProgress(trackers[id]!), visibility, groupId, originId, personalId };
  };
  const source: ListSource = {
    ready: async () => {},
    all: () => phone.lists.order.flatMap((id) => get(id) ?? []),
    get,
    setDone: (id: CollectionId, item: ItemId, doneAt) => {
      if (doneAt) phone.tick(id, item, new Date(doneAt));
      else phone.untick(id, item);
      return null;
    },
    setVisibility: (id, visibility) => phone.change((now) => ({ ...now, ...setWhoSees(now, id, visibility, new Date()) })),
    add: (collection) => personalCopyOf(phone.lists, collection.id) ?? phone.make(collection, { origin: 'community' }),
    addGroupList: () => {}, link: () => {}, keepCopy: () => null, letGo: () => null,
    stored: async () => null,
    erase: () => { phone.lists = { lists: {}, trackers: {}, meta: {}, order: [] }; },
  };

  const session: Session | null = who && { userId: who.id, kind: 'account', email: null, startedAt: new Date(0).toISOString() };
  let onMember: (id: string | null) => unknown = () => {};
  const kept = options.kept ?? new Map<string, string>();
  const backend = new SupabaseBackend({
    client: server.client,
    auth: () => ({
      currentSession: async () => ({ ok: true, value: session }),
      onMember: (listener: typeof onMember) => { onMember = listener; },
    }) as never,
    sync, lists: source, community: shipped,
    guest: { ...Object.fromEntries(['auth', 'profiles', 'friends', 'groups', 'groupLists', 'sharing', 'community', 'comments', 'activity', 'moderation'].map((area) => [area, refusesAll])), putAwayDemo: async () => ({ ok: true, value: null }), demoLeft: async () => false } as never,
    draft: createDraft({ getItem: async (key) => kept.get(key) ?? null, setItem: async (key, value) => void kept.set(key, value), removeItem: async (key) => void kept.delete(key) }),
    rewards: options.rewards ?? (() => ({ level: 1, badges: [] })),
    invitation: async () => options.invitation ?? null,
    onFront: (listener) => { front = listener; },
    limitMs: options.limitMs,
  });

  return {
    backend, server, phone, lists: source, sync,
    synced: () => times,
    make: (list = {}) => phone.make({ ...films, ...list, id: list.id ?? `list-${phone.lists.order.length + 1}` }),
    // For the tests of what happens when somebody signs in, or comes back to the app.
    ...{ member: (id: string | null) => onMember(id), front: () => front() },
  } as Device & { member(id: string | null): Promise<void>; front(): void };
}

/** The value of a result that should have worked. */
export async function good<T>(result: Promise<Result<T>>): Promise<T> {
  const settled = await result;
  if (!settled.ok) throw new Error(`Refused: ${JSON.stringify(settled.error)}`);
  return settled.value;
}
/** The error of a result that should have been refused. */
export async function no(result: Promise<Result<unknown>>): Promise<BackendError> {
  const settled = await result;
  if (settled.ok) throw new Error(`Allowed: ${JSON.stringify(settled.value)}`);
  return settled.error;
}
export type { Backend, MyProfile };
