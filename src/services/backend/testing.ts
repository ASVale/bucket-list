/** For tests only: a `LocalBackend` with everything around it in memory, and a clock to move. */
import { asExample, createTracker, ownProgress, tick, tickedByAnother, untick, type Collection, type CollectionId, type Tracker } from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';

import type { BackendError, Result } from './types';
import type { LocalOptions } from './local/engine';
import type { ListSource, OwnList } from './local/lists';
import { LocalBackend } from './local/LocalBackend';
import type { CryptoPort, KeyValueStorage, SecretSlot } from './local/ports';

/** Node's own; the project has no type definitions for Node. */
const node = jest.requireActual<{
  randomBytes(count: number): ArrayLike<number>;
  createHash(name: string): { update(text: string): { digest(encoding: 'hex'): string } };
}>('crypto');

export const START = Date.parse('2026-12-29T12:00:00.000Z');
export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const nodeCrypto: CryptoPort = {
  randomBytes: (count) => new Uint8Array(node.randomBytes(count)),
  sha256: async (text) => node.createHash('sha256').update(text).digest('hex'),
};

export function memoryStorage(): KeyValueStorage & { data: Map<string, string>; failWrites: boolean } {
  const data = new Map<string, string>();
  const storage = {
    data,
    failWrites: false,
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      if (storage.failWrites) throw new Error('disk full');
      data.set(key, value);
    },
    removeItem: async (key: string) => void data.delete(key),
    getAllKeys: async () => [...data.keys()],
  };
  return storage;
}

export function memorySecret(): SecretSlot & { value: string | null } {
  const slot = {
    value: null as string | null,
    read: async () => slot.value,
    write: async (value: string) => void (slot.value = value),
    clear: async () => void (slot.value = null),
  };
  return slot;
}

export function memoryLists(): ListSource & { own: Map<CollectionId, OwnList> } {
  const withTracker = (own: Omit<OwnList, 'tracker' | 'mine'>, tracker: Tracker): OwnList => ({
    ...own, tracker, mine: ownProgress(tracker),
  });
  const make = (collection: Collection, seeded: boolean): OwnList =>
    withTracker(
      { collection, visibility: 'private', groupId: null },
      asExample(createTracker(collection, seeded ? sampleSeeds[collection.id] : {})),
    );
  const fresh = () => new Map(sampleCollections.map((one) => [one.id, make(one, true)]));
  const lists = {
    own: fresh(),
    ready: async () => {},
    all: () => [...lists.own.values()],
    get: (id: CollectionId) => lists.own.get(id) ?? null,
    setDone: (id: CollectionId, itemId: string, doneAt: string | null, byAnother = false) => {
      const own = lists.own.get(id)!;
      const tracker = doneAt ? tick(own.tracker, itemId, new Date(doneAt)) : untick(own.tracker, itemId);
      lists.own.set(id, withTracker(own, byAnother ? tickedByAnother(tracker, itemId) : tracker));
    },
    setVisibility: (id: CollectionId, visibility: OwnList['visibility'], groupId: string | null) =>
      void lists.own.set(id, { ...lists.own.get(id)!, visibility, groupId }),
    add: (collection: Collection) => void lists.own.set(collection.id, make(collection, false)),
    stored: async () => null,
    erase: () => void (lists.own = fresh()),
  };
  return lists;
}

export function setUp(options: Partial<LocalOptions> = {}) {
  const clock = { now: START };
  const storage = memoryStorage();
  const secret = memorySecret();
  const lists = memoryLists();
  const make = () =>
    new LocalBackend({
      storage,
      session: secret,
      lists,
      crypto: nodeCrypto,
      now: () => clock.now,
      latencyMs: 0,
      rewards: () => ({ level: 1, badges: [] }),
      resetOtherStores: async () => {},
      stopReminders: async () => {},
      ...options,
    });
  const backend = make();
  return {
    backend,
    clock,
    storage,
    secret,
    lists,
    /** The same device after the app was closed and opened again. */
    reopen: make,
    /** Everything written to ordinary storage, as one string to search. */
    written: () => [...storage.data.values()].join('\n'),
  };
}

export type Setup = ReturnType<typeof setUp>;

/** The value of a result that should have worked. */
export async function good<T>(result: Promise<Result<T>>): Promise<T> {
  const settled = await result;
  if (!settled.ok) throw new Error(`Refused: ${JSON.stringify(settled.error)}`);
  return settled.value;
}

/** The error of a result that should have been refused. */
export async function refused(result: Promise<Result<unknown>>): Promise<BackendError> {
  const settled = await result;
  if (settled.ok) throw new Error(`Allowed: ${JSON.stringify(settled.value)}`);
  return settled.error;
}

export async function signIn({ backend }: Setup, email = 'alex@example.com', via = backend) {
  await good(via.auth.requestEmailCode(email));
  return good(via.auth.verifyEmailCode(email, via.demoInbox()!.code));
}

/** Signed in, username chosen, age confirmed: a full member. */
export async function join(setup: Setup, username = 'alex_t', email = 'alex@example.com') {
  const { session } = await signIn(setup, email);
  await good(setup.backend.profiles.update({ username, displayName: 'Alex' }));
  await good(setup.backend.auth.confirmAgeAndTerms());
  return session.userId;
}
