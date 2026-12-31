/**
 * The person's switch, "Look things up online", on to begin with. For the
 * settings page: `const on = useLookupSetting((s) => s.on)` and
 * `useLookupSetting.getState().setOn(false)`.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface LookupSetting {
  on: boolean;
  /** False until the saved choice has been read: nothing is asked before then. */
  hydrated: boolean;
  setOn(on: boolean): void;
}

export const useLookupSetting = create<LookupSetting>()(
  persist(
    (set) => ({ on: true, hydrated: false, setOn: (on) => set({ on }) }),
    {
      name: 'bucket-list/lookup-setting',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ on }) => ({ on }),
      merge: (saved, current) => {
        const on = (saved as Partial<LookupSetting> | undefined)?.on;
        return { ...current, on: typeof on === 'boolean' ? on : true };
      },
      onRehydrateStorage: () => () => {
        useLookupSetting.setState({ hydrated: true });
      },
    },
  ),
);
