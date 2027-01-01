/**
 * The person's lists, the same on every device they have (docs/syncing.md). Nothing here
 * runs until somebody signs in to an account.
 *
 * This is when: at the start, when the app comes to the front, soon after something was
 * changed, and now and then while a list is open. Never with the app out of sight, but for
 * the one time as it goes. `engine.ts` is what is done.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { server } from '@/config/server';
import { asExample, createTracker, type CollectionId } from '@/core';
import { sampleCollections, sampleSeeds } from '@/data/sample';
import { communityLists } from '@/data/community';
import { untouchedExamples } from '@/state/examples';
import { withoutRewards } from '@/state/rewards';
import { useSaving } from '@/state/saving';
import { devicePort } from '@/state/saving/port';
import { useStore } from '@/state/store';
import { useHome } from '@/ui/home/homeStore';

import { caller } from './call';
import { asAnother, createCopies } from './copy';
import { CallError, createEngine, type Kept } from './engine';
import { clock, onDeletion } from './record';
import { NOTHING, useSyncStatus, type SyncStatus } from './status';
import type { Lists, One } from './types';

export { useSyncStatus, type SyncStatus, type Trouble } from './status';

const KEPT_KEY = 'bucket-list/account-lists';
/** After a change, for the ones that come with it. */
const SOON_MS = 1500;
/** Between one try and the next, while it does not work. */
const GAPS_MS = [2000, 5000, 15_000, 60_000, 300_000];
/** Tries that the server turned away before it is called a problem. */
const PATIENCE = 3;

// --- What the engine is given ----------------------------------------------------------------

const samples = new Map(sampleCollections.map((list) => [list.id, list]));
const comes = new Map<CollectionId, Pick<One, 'list' | 'tracker'>>();
function shipped(id: CollectionId): Pick<One, 'list' | 'tracker'> | undefined {
  const list = samples.get(id);
  if (list && !comes.has(id)) comes.set(id, { list, tracker: asExample(createTracker(list, sampleSeeds[id])) });
  return comes.get(id);
}
let discover: Set<CollectionId> | null = null;
const readyMade = (id: CollectionId) => samples.has(id) || (discover ??= new Set(communityLists.map((one) => one.id))).has(id);

/** One write at a time, so that the last is the one that stays. */
let writing: Promise<unknown> = Promise.resolve();
const write = (kept: Kept) => {
  const next = writing.catch(() => {}).then(() => AsyncStorage.setItem(KEPT_KEY, JSON.stringify(kept)));
  writing = next;
  return next;
};

async function read(): Promise<Kept | null> {
  await writing.catch(() => {});
  const text = await AsyncStorage.getItem(KEPT_KEY);
  try {
    return text === null ? null : (JSON.parse(text) as Kept);
  } catch {
    return null;
  }
}

const copies = createCopies(devicePort);
/** While what changes is changed from here, and not by the person. */
let isOurs = false;

const engine = createEngine({
  call: (name, args) => (session ? session.call(name, args) : Promise.reject(new CallError('stopped'))),
  clock,
  lists: () => useStore.getState(),
  change: ({ lists, trackers, meta, order }) => {
    const change = () => useStore.setState({ lists, trackers, meta, order });
    isOurs = true;
    try {
      // What was done on another device was counted there. A list that is only marked as sent is no news to anybody.
      if (trackers === useStore.getState().trackers) change();
      else withoutRewards(change);
    } finally {
      isOurs = false;
    }
  },
  shipped,
  readyMade,
  untouched: untouchedExamples,
  pinned: () => (useHome.getState().hydrated ? useHome.getState().pinned : null),
  pin: (pinned) => {
    isOurs = true;
    try {
      useHome.setState({ pinned });
    } finally {
      isOurs = false;
    }
  },
  read,
  write,
  keepCopy: async (who, lists) => {
    const untouched = new Set(untouchedExamples());
    await copies.keep(who, lists, lists.order.filter((id) => !untouched.has(id)));
  },
});

// --- When ------------------------------------------------------------------------------------

interface Running {
  who: string;
  call: ReturnType<typeof caller>['call'];
  abort: () => void;
  /** The lists have been read from the device, and it is known whose they are. */
  begun: boolean;
  /** Resolves when it is stopped. */
  over: Promise<void>;
  leave: () => void;
}
let session: Running | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let failures = 0;
let lastAt = 0;
let under: Promise<boolean> | null = null;
let after: Promise<boolean> | null = null;

const show = (status: Partial<SyncStatus>) => useSyncStatus.setState(status);
const isInFront = () => AppState.currentState !== 'background' && AppState.currentState !== 'inactive';

function dueIn(ms: number): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    // Out of sight, it waits until the app is in front again.
    if (isInFront()) void go();
  }, ms);
}

/** Resolves when the lists and the pins have been read from the device. Not while the lists would not open. */
function ready(): Promise<void> {
  const isReady = () => useStore.getState().hydrated && useHome.getState().hydrated && !useSaving.getState().unread;
  if (isReady()) return Promise.resolve();
  return new Promise((resolve) => {
    const stops: (() => void)[] = [];
    const look = () => {
      if (!isReady()) return;
      stops.forEach((stop) => stop());
      resolve();
    };
    stops.push(useStore.subscribe(look), useHome.subscribe(look), useSaving.subscribe(look));
  });
}

async function begin(mine: Running): Promise<void> {
  await Promise.race([ready(), mine.over]);
  if (session !== mine) throw new CallError('stopped');
  // Part of what was saved could not be read. All of it is asked for again.
  const { meta } = useStore.getState();
  const damaged = useSaving.getState().damaged.flatMap(({ id }) => (id !== null && meta[id]?.sync ? [id] : []));
  if (damaged.length > 0) {
    useStore.setState({ meta: { ...meta, ...Object.fromEntries(damaged.map((id) => [id, { ...meta[id]!, sync: { ...meta[id]!.sync!, at: 0 } }])) } });
  }
  if (!(await engine.start(mine.who))) throw new CallError('refused', 'others-lists');
  if (session !== mine) throw new CallError('stopped');
  mine.begun = true;
  const copy = await copies.look(mine.who).catch(() => null);
  if (session === mine) show({ copy });
}

async function round(mine: Running): Promise<boolean> {
  if (timer) clearTimeout(timer);
  timer = null;
  if (useSyncStatus.getState().state === 'off' || engine.isWaiting()) show({ state: 'saving' });
  try {
    if (!mine.begun) await begin(mine);
    if (engine.isWaiting()) show({ state: 'saving' });
    await engine.run();
    if (session !== mine) return false;
    failures = 0;
    lastAt = Date.now();
    const refused = engine.refused();
    show(refused.length > 0 ? { state: 'problem', trouble: 'refused', refused } : { state: 'saved', trouble: null, refused });
    if (engine.isWaiting()) dueIn(SOON_MS);
    return true;
  } catch (error) {
    if (session !== mine) return false;
    const { kind, why, waitMs } = error instanceof CallError ? error : new CallError('failed');
    if (why === 'too_many_requests') {
      // Told to wait, which is not trouble: it is all still here, and goes when the time is up.
      failures = Math.max(failures, 1);
      show({ state: 'saving', trouble: null });
      dueIn(waitMs);
      return false;
    }
    failures += 1;
    if (kind === 'signed-out' || why === 'others-lists' || why === 'no-copy') {
      show({ state: 'problem', trouble: kind === 'signed-out' ? 'signed-out' : (why as 'others-lists' | 'no-copy') });
    } else if (kind === 'offline') show({ state: 'offline', trouble: null });
    else if (failures >= PATIENCE) show({ state: 'problem', trouble: 'server' });
    dueIn(GAPS_MS[Math.min(failures, GAPS_MS.length) - 1]!);
    return false;
  }
}

/** A round that begins from now on. One that is under way may have looked already. */
function go(): Promise<boolean> {
  const mine = session;
  if (!mine) return Promise.resolve(false);
  if (under) {
    const next = (after ??= under.then(() => {
      if (after === next) after = null;
      return session === mine ? go() : false;
    }));
    return next;
  }
  const now: Promise<boolean> = round(mine).finally(() => {
    if (under === now) under = null;
  });
  under = now;
  return now;
}

/**
 * It takes some seconds to know who is here, and the lists can be used before that. What is
 * done to them until then has to have the right time on it, and a deletion is to be remembered.
 */
export async function beforeStart(): Promise<void> {
  onDeletion(engine.deletedHere);
  const kept = await read();
  if (kept && !session) clock.offset = kept.offset;
}
if (server) void beforeStart().catch(() => {});

// --- What the app calls ------------------------------------------------------------------------

/** The backend starts this for somebody whose account is finished. Again for the same person does nothing. */
export async function startSync(client: SupabaseClient, userId: string): Promise<void> {
  if (session?.who === userId) return;
  if (session) await stopSync();
  const { call, abort } = caller(client);
  /** Something was changed here. While it does not work, the gaps say when to try again. */
  const changed = () => {
    if (isOurs || failures > 0 || !engine.isRunning()) return;
    if (useSyncStatus.getState().state === 'saved' && engine.isWaiting()) show({ state: 'saving' });
    dueIn(SOON_MS);
  };
  const stops = [
    useStore.subscribe((now, before) => {
      if (now.lists !== before.lists || now.trackers !== before.trackers || now.meta !== before.meta || now.order !== before.order) changed();
    }),
    useHome.subscribe((now, before) => {
      if (now.pinned !== before.pinned) changed();
    }),
  ];
  const app = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      failures = 0;
      void go();
    } else if (state === 'background' && engine.isRunning() && engine.isWaiting() && !under) void go();
  });
  const online = () => {
    failures = 0;
    void go();
  };
  // Only a browser says so. On a phone the next try finds out.
  const page = globalThis as { addEventListener?: (type: string, listener: () => void) => void; removeEventListener?: (type: string, listener: () => void) => void };
  page.addEventListener?.('online', online);
  onDeletion((id, was) => {
    engine.deletedHere(id, was);
    changed();
  });
  let end = () => {};
  const over = new Promise<void>((resolve) => { end = resolve; });
  session = {
    who: userId, call, abort, begun: false, over,
    leave: () => {
      end();
      stops.forEach((stop) => stop());
      app.remove();
      page.removeEventListener?.('online', online);
    },
  };
  failures = 0;
  void go();
}

/** Stops at once. The lists stay on the device, and nothing done to them from now on is sent. */
export async function stopSync(): Promise<void> {
  const was = session;
  session = null;
  engine.stop();
  onDeletion(() => {});
  was?.leave();
  was?.abort();
  if (timer) clearTimeout(timer);
  timer = null;
  after = null;
  const last = under;
  under = null;
  show(NOTHING);
  // What comes next may erase the device, so nothing is to be written after this.
  await last?.catch(() => {});
  await writing.catch(() => {});
}

/** Send what is waiting, then fetch what is new. True once both have worked. Never throws. */
export async function syncNow(): Promise<boolean> {
  return go().catch(() => false);
}

/** For a list that is open: unless it has just been done. */
export function keepInStep(justNowMs: number): void {
  if (session && !under && failures === 0 && isInFront() && Date.now() - lastAt >= justNowMs) void go();
}

/** The `trackers` row of a list on this device; null if it is not in the account yet. */
export const trackerIdOf = (listId: CollectionId): string | null => engine.trackerIdOf(listId);

/** The list on this device that is that `trackers` row; null if it is not here. */
export const listIdOf = (trackerId: string): CollectionId | null => engine.listIdOf(trackerId);

/**
 * Put the lists of the copy beside what is there now, each as another list of the person's
 * own that nobody else sees. Says how many; the copy itself stays. Rejects if it cannot be read.
 */
export async function bringBackCopy(): Promise<number> {
  if (!session) return 0;
  const kept = await copies.read(session.who);
  const now = new Date();
  if (!session) return 0;
  const back = kept.map((one, at) => asAnother(one, `list-${now.getTime().toString(36)}-back${at}`, now.toISOString()));
  if (back.length === 0) return 0;
  const { lists, trackers, meta, order } = useStore.getState();
  const next: Lists = {
    lists: { ...lists, ...Object.fromEntries(back.map(({ list }) => [list.id, list])) },
    trackers: { ...trackers, ...Object.fromEntries(back.map(({ list, tracker }) => [list.id, tracker])) },
    meta: { ...meta, ...Object.fromEntries(back.map((one) => [one.list.id, one.meta])) },
    order: [...order, ...back.map(({ list }) => list.id)],
  };
  withoutRewards(() => useStore.setState(next));
  return back.length;
}

/** They are content with how it went. */
export async function dropCopy(): Promise<void> {
  await copies.drop();
  show({ copy: null });
}
