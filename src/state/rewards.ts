/**
 * Rewards on this device. What is earned is never stored: it is worked out from
 * the lists by `evaluate()`. What is stored is the little that cannot be worked
 * out: a short event log, what the user has already been shown, their chosen
 * title and avatar, and this week's quests.
 *
 * Call `connectRewards(useStore)` once at start-up; after that ticks, ratings,
 * notes and dates are noticed by themselves. Screens use the hooks below.
 * `src/core/rewards/README.md` has the details.
 *
 * Only what the person did themselves counts: see `src/core/mine.ts`. Anything
 * that credits them with something reads the lists through `myTrackers`.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { flags } from '@/config/flags';
import { ownProgress, ownTrackers } from '@/core/mine';
import {
  cleanEvent,
  DEFAULT_AVATAR,
  DEFAULT_TITLE,
  deviceZone,
  emptyLog,
  emptySummary,
  evaluate,
  foldLog,
  pending,
  questProgress,
  questText,
  rewardsFromTrackerChange,
  unlockId,
  weekIndex,
  weeklyQuests,
  type Quest,
  type QuestProgress,
  type RewardEvent,
  type RewardsLog,
  type RewardsState,
  type SocialCounts,
  type Unlock,
} from '@/core/rewards';
import { isGroupList, personalOf, type Sharing } from '@/core/social/groupLists';
import type { Collection, CollectionId, Tracker } from '@/core/types';

export const REWARDS_STORAGE_KEY = 'bucket-list/rewards';
const STORAGE_VERSION = 1;

interface Saved {
  log: RewardsLog;
  /** Numbers last reported by the backend, so badges do not blink at start-up. */
  social: SocialCounts;
  /** Catalogue ids. Always something the user may use. */
  titleId: string;
  avatarId: string;
  /** Unlock ids that must not be announced (again). */
  announced: string[];
  /** Unlocks the user has seen or put on, with when. Theirs for good. */
  kept: Record<string, number>;
  quests: Quest[];
  /** False until what the lists already held has been set aside unannounced. */
  started: boolean;
  /** Random; makes this user's quests theirs. Identifies nobody. */
  seed: string;
  /** Development builds only: count the example lists as the person's own. */
  countExamples: boolean;
  /**
   * What `announced` and `kept` were worked out from. Null for one saved when
   * the examples still counted for everybody.
   */
  counted: Counted | null;
}

type Counted = 'own' | 'with-examples';

interface RewardsStore extends Saved {
  /** False until saved state has been read from the device. */
  hydrated: boolean;

  /**
   * Add something that happened. Malformed events, and any field that is not
   * an id or a number, are dropped.
   */
  record(event: RewardEvent): void;
  /** Pass on what the backend knows. Missing numbers are left as they were. */
  setSocial(counts: SocialCounts): void;
  /** Wear a title. False, and no change, if it is locked. */
  chooseTitle(titleId: string): boolean;
  /** Wear an avatar. False, and no change, if it is locked. */
  chooseAvatar(avatarId: string): boolean;
  /**
   * The user has seen these. They are not announced again and are theirs to
   * keep. Pass ids from `usePendingUnlocks()`; what they cover is included.
   */
  acknowledge(unlockIds: readonly string[]): void;
  /** The developer switch for `countExamples`. Recounts, without ceremony. */
  setCountExamples(on: boolean): void;
  /** Forget everything here (account deletion). Erase the lists first. */
  reset(): void;
}

const fresh = (): Saved => ({
  log: emptyLog(),
  social: {},
  titleId: DEFAULT_TITLE,
  avatarId: DEFAULT_AVATAR,
  announced: [],
  kept: {},
  quests: [],
  started: false,
  seed: Math.random().toString(36).slice(2),
  countExamples: false,
  counted: flags.demoHistory ? 'with-examples' : 'own',
});

const timeZone = deviceZone;
const thisWeek = () => weekIndex(Date.now(), timeZone);

export const useRewardsStore = create<RewardsStore>()(
  persist(
    (set, get) => ({
      ...fresh(),
      hydrated: false,

      record: (event) => append([event]),
      setSocial: (counts) => {
        const given = Object.entries(counts).filter(([, value]) => Number.isFinite(value));
        set({ social: { ...get().social, ...Object.fromEntries(given) } });
        scheduleRefresh();
      },
      chooseTitle: (titleId) => {
        if (!refreshRewards().titles.includes(titleId)) return false;
        set({ titleId, ...keep([unlockId.title(titleId)]) });
        return true;
      },
      chooseAvatar: (avatarId) => {
        if (!refreshRewards().avatars.includes(avatarId)) return false;
        set({ avatarId, ...keep([unlockId.avatar(avatarId)]) });
        return true;
      },
      acknowledge: (unlockIds) => {
        const asked = new Set(unlockIds);
        const covered = pending(refreshRewards(), new Set(get().announced))
          .filter(({ id }) => asked.has(id))
          .flatMap(({ id, covers }) => [id, ...covers]);
        if (covered.length > 0) set(keep(covered));
      },
      setCountExamples: (on) => {
        set({ countExamples: on });
        begin();
      },
      reset: () => {
        set(fresh());
        begin();
      },
    }),
    {
      name: REWARDS_STORAGE_KEY,
      version: STORAGE_VERSION,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ log, social, titleId, avatarId, announced, kept, quests, started, seed, countExamples, counted }) => ({
        log, social, titleId, avatarId, announced, kept, quests, started, seed, countExamples, counted,
      }),
      // Version 1 is the first. Later versions change the saved shape here.
      migrate: (saved) => saved as Saved,
      merge: (saved, current) => ({ ...current, ...restore(saved) }),
      onRehydrateStorage: () => () => {
        useRewardsStore.setState({ hydrated: true });
        onListsChanged();
      },
    },
  ),
);

/** Mark unlocks as shown and as the user's own. */
function keep(ids: readonly string[]): Pick<Saved, 'announced' | 'kept'> {
  const { announced, kept } = useRewardsStore.getState();
  const now = Date.now();
  const added = Object.fromEntries(ids.filter((id) => kept[id] === undefined).map((id) => [id, now]));
  return { announced: [...new Set([...announced, ...ids])], kept: { ...kept, ...added } };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Saved state → live state. A damaged piece falls back to a fresh one. */
function restore(saved: unknown): Partial<Saved> {
  if (!isRecord(saved)) return {};
  const base = fresh();
  const log = isRecord(saved.log) ? saved.log : {};
  const summary = isRecord(log.summary) ? log.summary : {};
  const blank = emptySummary();
  const sound = Object.fromEntries(
    Object.entries(blank).map(([key, empty]) => {
      const value = summary[key];
      const same =
        Array.isArray(empty) === Array.isArray(value) &&
        typeof empty === typeof value &&
        value !== null;
      return [key, same ? value : empty];
    }),
  ) as unknown as typeof blank;
  return {
    log: {
      summary: sound,
      events: Array.isArray(log.events) ? log.events.flatMap((e) => cleanEvent(e) ?? []) : [],
    },
    social: isRecord(saved.social) ? saved.social : base.social,
    titleId: typeof saved.titleId === 'string' ? saved.titleId : base.titleId,
    avatarId: typeof saved.avatarId === 'string' ? saved.avatarId : base.avatarId,
    announced: Array.isArray(saved.announced) ? saved.announced : base.announced,
    kept: isRecord(saved.kept) ? (saved.kept as Saved['kept']) : base.kept,
    quests: Array.isArray(saved.quests) ? saved.quests : base.quests,
    started: saved.started === true,
    seed: typeof saved.seed === 'string' ? saved.seed : base.seed,
    countExamples: saved.countExamples === true,
    counted: saved.counted === 'own' || saved.counted === 'with-examples' ? saved.counted : null,
  };
}

// ---------------------------------------------------------------------------
// Whose doing it was
// ---------------------------------------------------------------------------

const examplesCount = (chosen: boolean) => flags.demoHistory || (__DEV__ && chosen);

/** Whether the example lists count as the person's own: never, as shipped. */
export const countsExamples = (): boolean => examplesCount(useRewardsStore.getState().countExamples);
export const useCountsExamples = (): boolean => useRewardsStore((store) => examplesCount(store.countExamples));

/** A list with only what the person did on it themselves. */
export const myTracker = (tracker: Tracker): Tracker => ownProgress(tracker, countsExamples());

/**
 * Every list with only what the person did themselves. For anything that says
 * what they have done; a list's own pages show the whole of it. The same lists
 * give the same object, so it is safe to compare or to select.
 */
export const myTrackers = (trackers: Record<CollectionId, Tracker>): Record<CollectionId, Tracker> =>
  ownTrackers(trackers, countsExamples());

/** The same in a component. Pass `useStore((state) => state.trackers)`. */
export const useMyTrackers = (trackers: Record<CollectionId, Tracker>): Record<CollectionId, Tracker> =>
  ownTrackers(trackers, useCountsExamples());

// ---------------------------------------------------------------------------
// Joining the lists
// ---------------------------------------------------------------------------

/** The part of the lists store that rewards read. `useStore` fits as it is. */
export interface ListsState {
  hydrated: boolean;
  lists: Record<CollectionId, Collection>;
  trackers: Record<CollectionId, Tracker>;
  meta: Record<CollectionId, { origin: 'sample' | 'own' | 'community'; archived: boolean } & Sharing>;
}

export interface ListsSource {
  getState(): ListsState;
  subscribe(listener: () => void): () => void;
}

const noLists: ListsState = { hydrated: false, lists: {}, trackers: {}, meta: {} };

let source: ListsSource | null = null;
/** The lists as they were when last looked at; null until both are loaded. */
let seen: ListsState | null = null;
let paused = false;
let settingUp = false;

const listsNow = () => source?.getState() ?? noLists;

/** Every list, with a group's known as one that is shared, which is how `evaluate` tells what was done with somebody. */
const collectionsOf = ({ lists, meta }: ListsState): Collection[] =>
  Object.values(lists).map((list) => (isGroupList(meta[list.id]) && !list.sharedWith ? { ...list, sharedWith: 'a group' } : list));

/**
 * Start noticing what happens on the lists. Call once, at start-up, with
 * `useStore`; returns a function that stops it.
 *
 * The first time ever, whatever the person had already done is counted but set
 * aside unannounced, so nobody is greeted by thirty badges.
 */
export function connectRewards(lists: ListsSource): () => void {
  source = lists;
  seen = null;
  onListsChanged();
  const stop = lists.subscribe(onListsChanged);
  return () => {
    stop();
    if (source === lists) {
      source = null;
      seen = null;
    }
  };
}

/**
 * Whether the person is still in sign-up. The lists put on the desk there were
 * suggested and already picked for them, so saving those earns nothing.
 */
export function setSettingUp(on: boolean): void {
  settingUp = on;
}

/** Look at the lists as they are now, without treating anything as news. */
function begin() {
  const now = listsNow();
  if (!now.hydrated || !useRewardsStore.getState().hydrated) return;
  seen = now;
  const { started, counted } = useRewardsStore.getState();
  const counting: Counted = countsExamples() ? 'with-examples' : 'own';
  if (!started) setAside();
  else if (counted !== counting) recount();
  if (counted !== counting) useRewardsStore.setState({ counted: counting });
  refreshRewards();
}

/**
 * What counts has changed: the examples no longer do, or do again. Start from
 * what is earned by the new reckoning. Whatever was kept for good but would not
 * be earned by it goes, and nothing is announced. Later, something earned for
 * the first time has its ceremony as usual.
 *
 * The social numbers are dropped too, since they may include the demo's own
 * friends. They are told again as soon as the backend answers.
 */
function recount() {
  const { log, titleId, avatarId, kept } = useRewardsStore.getState();
  const { trackers } = listsNow();
  const { unlocks, titles, avatars } = evaluate({
    collections: collectionsOf(listsNow()), trackers: myTrackers(trackers), log, now: new Date(), timeZone,
  });
  const earned = new Set(unlocks.map(({ id }) => id));
  useRewardsStore.setState({
    social: {},
    announced: [...earned],
    kept: Object.fromEntries(Object.entries(kept).filter(([id]) => earned.has(id))),
    titleId: titles.includes(titleId) ? titleId : DEFAULT_TITLE,
    avatarId: avatars.includes(avatarId) ? avatarId : DEFAULT_AVATAR,
  });
}

function setAside() {
  const announced = refreshRewards().unlocks.map(({ id }) => id);
  const before = useRewardsStore.getState().announced;
  useRewardsStore.setState({ started: true, announced: [...new Set([...before, ...announced])] });
}

function onListsChanged() {
  if (!seen) {
    begin();
    return;
  }
  const before = seen;
  const now = listsNow();
  if (now.trackers === before.trackers && now.lists === before.lists && now.meta === before.meta) return;
  seen = now;
  if (paused) return;

  const at = new Date();
  const events: RewardEvent[] = [];
  /** Changed hands between a group's list and the person's own: done already, and counted already. */
  const moved = new Set<string>();
  for (const [id, tracker] of Object.entries(now.trackers)) {
    const collection = now.lists[id];
    if (!collection || tracker === before.trackers[id]) continue;
    const was = before.trackers[id];
    if (!before.lists[id]) {
      const origin = now.meta[id]?.origin;
      const type = origin === 'own' ? 'created-list' : 'saved-community-list';
      // One that a group put here, or a copy of a group's, is not a list they went and made.
      const given = isGroupList(now.meta[id]) || now.meta[id]?.originId !== undefined;
      if (origin !== 'sample' && !given && !settingUp) events.push({ type, at: at.getTime(), collectionId: id });
    } else {
      const made = rewardsFromTrackerChange(was && myTracker(was), myTracker(tracker), collection, at);
      // A date saved before they were switched off is not seen, so nothing is said of meeting it.
      events.push(...made.filter(({ type }) => flags.dueDates || (type !== 'met-due-date' && type !== 'set-due-date')));
      if (isGroupList(now.meta[id])) {
        for (const [itemId, entry] of Object.entries(tracker.entries)) {
          const old = was?.entries[itemId];
          if (entry !== old && entry.status === 'done' && old?.status === 'done' && entry.passedOn !== old.passedOn) moved.add(itemId);
        }
      }
    }
  }
  append(oncePerThing(events, now, moved));
}

/** What is done or written on a group's list is on the person's own too, if the two are linked: it happened once. */
function oncePerThing(events: RewardEvent[], state: ListsState, moved: ReadonlySet<string>): RewardEvent[] {
  const about = (event: RewardEvent) => ('itemId' in event && 'collectionId' in event ? event : null);
  const kept = events.filter((event) => {
    const one = about(event);
    if (!one) return true;
    if ((one.type === 'ticked' || one.type === 'unticked') && moved.has(one.itemId)) return false;
    const own = personalOf(state, one.collectionId!);
    return !own || !events.some((other) => {
      const same = about(other);
      return same?.type === one.type && same.itemId === one.itemId && same.collectionId === own;
    });
  });
  // Nothing was finished by a tick that only changed hands.
  return moved.size === 0 ? kept : kept.filter((event) => event.type !== 'completed-list' ||
    kept.some((other) => other.type === 'ticked' && other.collectionId === event.collectionId));
}

/**
 * Make a sweeping change to the lists (put the samples back, restore a backup)
 * without it counting as things the user just did or setting off announcements.
 */
export function withoutRewards(change: () => void): void {
  paused = true;
  try {
    change();
  } finally {
    paused = false;
  }
  if (seen) setAside();
}

/** Add events, notice any quest they finish, and shorten the log if need be. */
function append(raw: readonly unknown[]) {
  const events = raw.flatMap((event) => cleanEvent(event) ?? []);
  if (events.length > 0) {
    // Quests for this week must exist before their progress can count.
    ensureQuests();
    const { log, quests } = useRewardsStore.getState();
    const all = [...log.events, ...events];
    const at = Date.now();
    const finished = new Set(
      all.flatMap((event) => (event.type === 'completed-quest' ? [event.questId] : [])),
    );
    for (const quest of quests) {
      if (quest.week !== thisWeek() || finished.has(quest.id)) continue;
      if (questProgress(quest, all, timeZone).done) {
        all.push({ type: 'completed-quest', at, questId: quest.id, week: quest.week });
      }
    }
    useRewardsStore.setState({
      log: foldLog({ summary: log.summary, events: all }, new Date(at), timeZone),
    });
  }
  scheduleRefresh();
}

/** Make this week's quests if there are none, or if one's list has gone. */
function ensureQuests() {
  if (!seen) return;
  const { quests, seed } = useRewardsStore.getState();
  const { lists, trackers, meta } = seen;
  const week = thisWeek();
  const possible = (quest: Quest) =>
    quest.week === week &&
    (flags.dueDates || quest.kind !== 'set-date') &&
    (!quest.collectionId ||
      (lists[quest.collectionId] !== undefined && !meta[quest.collectionId]?.archived));
  const done = new Set(
    useRewardsStore
      .getState()
      .log.events.flatMap((event) => (event.type === 'completed-quest' ? [event.questId] : [])),
  );
  const standing = quests.filter((quest) => possible(quest) || (quest.week === week && done.has(quest.id)));
  if (standing.length === 3) return;

  // A quest on a list that is linked is set on the person's own, where it is counted.
  const collections = Object.values(lists).filter(({ id }) => !meta[id]?.archived && !personalOf(seen!, id));
  const made = weeklyQuests({ collections, trackers, own: myTrackers(trackers), now: new Date(), timeZone, seed });
  // Keep the ones that still stand; replace only those that cannot be done.
  const spare = [
    ...made,
    ...weeklyQuests({ collections: [], trackers: {}, now: new Date(), timeZone, seed }),
  ].filter((quest) => !standing.some(({ id }) => id === quest.id));
  const next = [...standing];
  for (const quest of spare) {
    if (next.length >= 3) break;
    if (!next.some(({ id }) => id === quest.id)) next.push(quest);
  }
  useRewardsStore.setState({ quests: next });
}

// ---------------------------------------------------------------------------
// The current state
// ---------------------------------------------------------------------------

function compute(): RewardsState {
  const { log, social, kept } = useRewardsStore.getState();
  const { trackers } = listsNow();
  return evaluate({ collections: collectionsOf(listsNow()), trackers: myTrackers(trackers), log, social, kept, now: new Date(), timeZone });
}

const nothing = evaluate({ collections: [], trackers: {}, now: new Date(0), timeZone });
const useLive = create<{ state: RewardsState }>()(() => ({ state: nothing }));

let timer: ReturnType<typeof setTimeout> | null = null;
let basis: unknown[] = [];

/**
 * Work everything out now, if anything has changed, and return it. Screens do
 * not need this. Call it when the app comes back to the foreground, since a
 * new day or week may have begun.
 */
export function refreshRewards(): RewardsState {
  if (timer) clearTimeout(timer);
  timer = null;
  ensureQuests();
  const { log, social, kept } = useRewardsStore.getState();
  const { lists, trackers } = listsNow();
  const next = [log, social, kept, lists, myTrackers(trackers), new Date().toDateString()];
  if (next.some((part, index) => part !== basis[index])) {
    basis = next;
    useLive.setState({ state: compute() });
  }
  return useLive.getState().state;
}

/** Work it out once the present tap has been dealt with, not during it. */
function scheduleRefresh() {
  timer ??= setTimeout(refreshRewards, 0);
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

/**
 * Where the user stands. Worked out once per change however many screens ask.
 * Give a selector to re-render only when that part changes, for example
 * `useRewards((state) => state.level.name)`. Do not build a new object or array
 * in the selector.
 */
export function useRewards(): RewardsState;
export function useRewards<T>(select: (state: RewardsState) => T): T;
export function useRewards<T>(select?: (state: RewardsState) => T) {
  return useLive(({ state }) => (select ? select(state) : state));
}

/**
 * What to announce, in order, usually empty. Show one, then `acknowledge([id])`
 * it; the rest move up. An unlock undone before it was shown just disappears.
 */
export function usePendingUnlocks(): Unlock[] {
  const state = useLive((live) => live.state);
  const announced = useRewardsStore((store) => store.announced);
  const ready = useRewardsStore((store) => store.started);
  return useMemo(
    () => (ready ? pending(state, new Set(announced)) : []),
    [state, announced, ready],
  );
}

/** How many there are to announce. Redraws only when the number changes, unlike the list. */
export function usePendingCount(): number {
  const announced = useRewardsStore((store) => store.announced);
  const ready = useRewardsStore((store) => store.started);
  const said = useMemo(() => new Set(announced), [announced]);
  return useLive((live) => (ready ? pending(live.state, said).length : 0));
}

export interface QuestView extends Quest {
  /** The sentence to show. */
  text: string;
  progress: QuestProgress;
}

/** This week's three suggestions with how far along each is. */
export function useWeeklyQuests(): QuestView[] {
  const quests = useRewardsStore((store) => store.quests);
  const events = useRewardsStore((store) => store.log.events);
  // Recomputed with the state, which is when list titles can have changed.
  const state = useLive((live) => live.state);
  return useMemo(() => {
    void state;
    const { lists, trackers } = listsNow();
    const collections = Object.values(lists);
    return quests.map((quest) => ({
      ...quest,
      text: questText(quest, collections, trackers),
      progress: questProgress(quest, events, timeZone),
    }));
  }, [quests, events, state]);
}
