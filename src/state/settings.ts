/**
 * What the user has chosen about reminders, and how lists feel and open, kept
 * on the device.
 *
 * Screens: `useSettings((s) => s.reminders.morningOf)` to read one choice,
 * `useSettings.getState().setReminders({ morningOf: false })` to change it.
 * Turning `enabled` on should follow a granted permission: see
 * `src/services/notifications/README.md`.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import {
  DEFAULT_REMINDER_SETTINGS,
  isClockTime,
  type CollectionId,
  type ReminderSettings,
  type SortKey,
} from '@/core';
import { sampleCollections } from '@/data/sample';

/** Bump when the saved shape changes, and teach `migrate` the step. */
const SETTINGS_VERSION = 2;

/** The orders every list can open in. "Soonest due" only suits lists with dates. */
export type OpeningSort = Exclude<SortKey, 'due'>;
const OPENING_SORTS: readonly OpeningSort[] = ['rank', 'az', 'recent', 'score'];

/**
 * Sample lists come with dates nobody asked for, so each one keeps quiet until
 * the person decides about it: by switching it on or off themselves, or by
 * putting a date of their own on it.
 */
const SAMPLES: readonly CollectionId[] = sampleCollections.map(({ id }) => id);
/** An example list nobody has decided about yet: quiet until something on it gets a date. */
export const isQuietExample = (id: CollectionId, decided: readonly CollectionId[]) =>
  SAMPLES.includes(id) && !decided.includes(id);

const quietUnless = (muted: readonly CollectionId[], decided: readonly CollectionId[]) => [
  ...new Set([...muted, ...SAMPLES.filter((id) => !decided.includes(id))]),
];
const REMINDERS: ReminderSettings = {
  ...DEFAULT_REMINDER_SETTINGS,
  muted: quietUnless(DEFAULT_REMINDER_SETTINGS.muted, []),
};

const LISTS = { haptics: true, openingSort: 'rank' as OpeningSort, offerPictures: true };

interface SettingsState {
  reminders: ReminderSettings;
  /** Sample lists the person has decided about; the others are in `reminders.muted`. */
  decided: CollectionId[];
  /** Small knocks on ticking and dragging. Read by `forms/shared/haptics.ts`. */
  haptics: boolean;
  /** The order plain lists open in. Checklists always open in their own. */
  openingSort: OpeningSort;
  /** Suggest a picture, once, when something is ticked. */
  offerPictures: boolean;
  /** False until saved choices have been read from the device. */
  hydrated: boolean;
  /** Change some reminder choices. Quiet hours may be given in part. */
  setReminders(
    change: Partial<Omit<ReminderSettings, 'quietHours'>> & {
      quietHours?: Partial<ReminderSettings['quietHours']>;
    },
  ): void;
  /** Stop (or allow again) every reminder about one list. */
  setMuted(collectionId: CollectionId, muted: boolean): void;
  /** The person dated something on this list, so an untouched sample may now ring. */
  dated(collectionId: CollectionId): void;
  /** The sample lists are as they shipped again, and so keep quiet again. */
  quietSamples(): void;
  setHaptics(on: boolean): void;
  setOpeningSort(sort: OpeningSort): void;
  setOfferPictures(on: boolean): void;
  /** Back to the defaults: every reminder off. */
  reset(): void;
}

/** Fill any gaps from the defaults, and refuse times that are not times. */
function complete(
  base: ReminderSettings,
  change: Parameters<SettingsState['setReminders']>[0],
): ReminderSettings {
  const quietHours = { ...base.quietHours, ...change.quietHours };
  if (!isClockTime(quietHours.from)) quietHours.from = base.quietHours.from;
  if (!isClockTime(quietHours.to)) quietHours.to = base.quietHours.to;
  return { ...base, ...change, quietHours };
}

export const useSettings = create<SettingsState>()(
  persist(
    (set, get) => ({
      reminders: REMINDERS,
      decided: [],
      ...LISTS,
      hydrated: false,
      setReminders: (change) => set({ reminders: complete(get().reminders, change) }),
      setMuted: (collectionId, muted) => {
        const { reminders, decided } = get();
        const others = reminders.muted.filter((id) => id !== collectionId);
        set({
          reminders: { ...reminders, muted: muted ? [...others, collectionId] : others },
          ...(SAMPLES.includes(collectionId) &&
            !decided.includes(collectionId) && { decided: [...decided, collectionId] }),
        });
      },
      dated: (collectionId) => {
        if (SAMPLES.includes(collectionId) && !get().decided.includes(collectionId)) {
          get().setMuted(collectionId, false);
        }
      },
      quietSamples: () => {
        const { reminders } = get();
        set({ reminders: { ...reminders, muted: quietUnless(reminders.muted, []) }, decided: [] });
      },
      setHaptics: (haptics) => set({ haptics }),
      setOpeningSort: (openingSort) => set({ openingSort }),
      setOfferPictures: (offerPictures) => set({ offerPictures }),
      reset: () => set({ reminders: REMINDERS, decided: [], ...LISTS }),
    }),
    {
      name: 'bucket-list/settings',
      version: SETTINGS_VERSION,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ reminders, decided, haptics, openingSort, offerPictures }) => ({
        reminders,
        decided,
        haptics,
        openingSort,
        offerPictures,
      }),
      // Anything missing is filled in by `merge`.
      //  - 1 → 2: sample lists start quiet. Someone who already had reminders
      //    on goes on getting the ones they get.
      migrate: (saved, version) => {
        const state = saved as Pick<SettingsState, 'reminders' | 'decided' | 'haptics' | 'openingSort'>;
        return version < 2 && state?.reminders?.enabled ? { ...state, decided: [...SAMPLES] } : state;
      },
      merge: (saved, current) => {
        const { reminders, haptics, openingSort, offerPictures, ...rest } = (saved ?? {}) as Partial<SettingsState>;
        const decided = Array.isArray(rest.decided) ? rest.decided : [];
        const chosen = complete(DEFAULT_REMINDER_SETTINGS, reminders ?? {});
        return {
          ...current,
          // Worked out again each time, so a sample added by an update is quiet too.
          reminders: { ...chosen, muted: quietUnless(chosen.muted, decided) },
          decided,
          haptics: typeof haptics === 'boolean' ? haptics : LISTS.haptics,
          openingSort: OPENING_SORTS.find((sort) => sort === openingSort) ?? LISTS.openingSort,
          offerPictures: typeof offerPictures === 'boolean' ? offerPictures : LISTS.offerPictures,
        };
      },
      onRehydrateStorage: () => () => {
        useSettings.setState({ hydrated: true });
      },
    },
  ),
);
