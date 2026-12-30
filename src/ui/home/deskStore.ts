/**
 * How the desk is laid out: which lists are pinned, and when each was last
 * opened (so the ones in use are drawn large). Ids and times only, on this
 * device only. `resetDesk()` forgets it, for account deletion.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { own, useStore } from '@/state/store';

interface Desk {
  pinned: string[];
  /** List id → milliseconds. */
  opened: Record<string, number>;
  hydrated: boolean;
}

export const useDesk = create<Desk>()(
  persist((): Desk => ({ pinned: [], opened: {}, hydrated: false }), {
    name: 'bucket-list/desk',
    version: 1,
    storage: createJSONStorage(() => AsyncStorage),
    partialize: ({ pinned, opened }) => ({ pinned, opened }),
    merge: (saved, current) => {
      const { pinned, opened } = (saved ?? {}) as Partial<Desk>;
      return {
        ...current,
        pinned: Array.isArray(pinned) ? pinned.filter((id) => typeof id === 'string') : [],
        opened: opened && typeof opened === 'object' ? opened : {},
      };
    },
    onRehydrateStorage: () => () => useDesk.setState({ hydrated: true }),
  }),
);

/** Lists that still exist: nothing is remembered about one that was deleted. */
const exists = (id: string) => own(useStore.getState().lists, id) !== undefined;

export function noteOpened(id: string): void {
  const opened = Object.entries({ ...useDesk.getState().opened, [id]: Date.now() });
  useDesk.setState({ opened: Object.fromEntries(opened.filter(([one]) => exists(one))) });
}

export function togglePinned(id: string): void {
  const { pinned } = useDesk.getState();
  useDesk.setState({
    pinned: (pinned.includes(id) ? pinned.filter((one) => one !== id) : [...pinned, id]).filter(exists),
  });
}

export function resetDesk(): void {
  useDesk.setState({ pinned: [], opened: {} });
}
