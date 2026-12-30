/**
 * Which films lists keep up with a Letterboxd diary, and what was last heard.
 * On this device only. Nothing here asks for anything: `src/ui/letterboxd/keepUp.ts`
 * does, and only while `feedIsOn()`.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { flags } from '@/config/flags';
import type { CollectionId } from '@/core';
import { readUsername } from '@/core/letterboxd/username';
import type { Pretend, Trouble } from '@/services/letterboxd';

import { useStore } from './store';

/** What came in, for the line that says so. */
export interface News {
  added: number;
  changed: number;
  /** ISO 8601: when, and when it had last been looked at before that. */
  at: string;
  since?: string;
}

export interface Following {
  username: string;
  /** ISO 8601. The last time it was asked, whether or not it answered. */
  askedAt?: string;
  /** The last time it answered. */
  checkedAt?: string;
  trouble?: Trouble;
  /** The last time anything came of it. */
  news?: News;
  /** Stand-ins for the lines already dealt with, so that none is brought in twice. */
  seen: string[];
}

/** More than the feed ever holds. */
const MOST_SEEN = 400;

interface LetterboxdState {
  following: Record<CollectionId, Following>;
  /** Lists whose diary is being asked for this moment. Not saved. */
  asking: readonly CollectionId[];
  /** Development only: the card without the flag, and a made-up diary behind it. */
  trying: boolean;
  pretend: Pretend | null;
  hydrated: boolean;
  follow(listId: CollectionId, username: string): void;
  setAsking(listId: CollectionId, asking: boolean): void;
  heard(listId: CollectionId, change: Partial<Omit<Following, 'username'>>): void;
  /** Forget the name and everything heard under it. What is on the list stays. */
  forget(listId: CollectionId): void;
  /** For lists that are not there any more. */
  keepOnly(listIds: ReadonlySet<CollectionId>): void;
  setTrial(trying: boolean, pretend: Pretend | null): void;
  reset(): void;
}

const EMPTY = { following: {}, asking: [], trying: false, pretend: null };

export const useLetterboxd = create<LetterboxdState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      hydrated: false,
      follow: (listId, username) => set({ following: { ...get().following, [listId]: { username, seen: [] } } }),
      setAsking: (listId, asking) => {
        const others = get().asking.filter((id) => id !== listId);
        set({ asking: asking ? [...others, listId] : others });
      },
      heard: (listId, change) => {
        const { following } = get();
        if (!Object.hasOwn(following, listId)) return;
        const next = { ...following[listId], ...change };
        set({ following: { ...following, [listId]: { ...next, seen: next.seen.slice(0, MOST_SEEN) } } });
      },
      forget: (listId) => {
        const { [listId]: _gone, ...following } = get().following;
        set({ following });
      },
      keepOnly: (listIds) => {
        const all = Object.entries(get().following);
        const kept = all.filter(([id]) => listIds.has(id));
        if (kept.length < all.length) set({ following: Object.fromEntries(kept) });
      },
      setTrial: (trying, pretend) => set({ trying, pretend }),
      reset: () => set(EMPTY),
    }),
    {
      name: 'bucket-list/letterboxd',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ following, trying, pretend }) => ({ following, trying, pretend }),
      merge: (saved, current) => {
        const { following, trying, pretend } = (saved ?? {}) as Partial<LetterboxdState>;
        const sound = Object.entries(following ?? {}).filter(
          ([, one]) => typeof one?.username === 'string' && readUsername(one.username) === one.username && Array.isArray(one.seen),
        );
        return { ...current, following: Object.fromEntries(sound), trying: trying === true, pretend: pretend ?? null };
      },
      onRehydrateStorage: () => () => useLetterboxd.setState({ hydrated: true }),
    },
  ),
);

// A name is not kept for a list that has been deleted.
useStore.subscribe((now, before) => {
  if (now.lists !== before.lists && now.hydrated) useLetterboxd.getState().keepOnly(new Set(Object.keys(now.lists)));
});

const isOn = (trying: boolean) => flags.letterboxdFeed || (__DEV__ && trying);
/** Whether the app may ask Letterboxd for anything at all. */
export const feedIsOn = (): boolean => isOn(useLetterboxd.getState().trying);
export const useFeedIsOn = (): boolean => useLetterboxd((state) => isOn(state.trying));
