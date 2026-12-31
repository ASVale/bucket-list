/**
 * How the home page is laid out: which lists are pinned, and which of its two
 * tabs was open last. On this device only. The name it is stored under is from
 * an earlier design and stays, so that nobody's pins are lost.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { own, useStore } from '@/state/store';

/** The two sorts of list, by the names `LIST_SORTS` has for them. */
export type HomeTab = 'lookBack' | 'errands';

interface HomeState {
  tab: HomeTab;
  pinned: string[];
  /** When each list was last opened: list id to milliseconds. */
  opened: Record<string, number>;
  hydrated: boolean;
}

export const useHome = create<HomeState>()(
  persist((): HomeState => ({ tab: 'lookBack', pinned: [], opened: {}, hydrated: false }), {
    name: 'bucket-list/desk',
    version: 1,
    storage: createJSONStorage(() => AsyncStorage),
    partialize: ({ tab, pinned, opened }) => ({ tab, pinned, opened }),
    merge: (saved, current) => {
      const { tab, pinned, opened } = (saved ?? {}) as Partial<HomeState>;
      return {
        ...current,
        tab: tab === 'errands' ? 'errands' : 'lookBack',
        pinned: Array.isArray(pinned) ? pinned.filter((id) => typeof id === 'string') : [],
        opened: opened && typeof opened === 'object' ? opened : {},
      };
    },
    onRehydrateStorage: () => () => useHome.setState({ hydrated: true }),
  }),
);

/** Lists that still exist: nothing is remembered about one that was deleted. */
const exists = (id: string) => own(useStore.getState().lists, id) !== undefined;

export function noteOpened(id: string): void {
  const opened = Object.entries({ ...useHome.getState().opened, [id]: Date.now() });
  useHome.setState({ opened: Object.fromEntries(opened.filter(([one]) => exists(one))) });
}

export function togglePinned(id: string): void {
  const { pinned } = useHome.getState();
  useHome.setState({
    pinned: (pinned.includes(id) ? pinned.filter((one) => one !== id) : [...pinned, id]).filter(exists),
  });
}

export function showTab(tab: HomeTab): void {
  if (useHome.getState().tab !== tab) useHome.setState({ tab });
}

/** Forgets all of it, for account deletion. */
export function resetHome(): void {
  useHome.setState({ tab: 'lookBack', pinned: [], opened: {} });
}
