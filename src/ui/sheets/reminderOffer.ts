/**
 * The one time the app offers to turn reminders on: straight after the first
 * due date ever set on this device, if they are off. It remembers that it has
 * asked, whatever the answer was, and never asks again.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { requestPermission } from '@/services/notifications';
import { useSettings } from '@/state/settings';

export const OFFERED_KEY = 'bucket-list/explained/reminder-offer';

/** Which screen the date was set on, so that only that one shows the offer. */
export type OfferPlace = 'item' | 'list' | 'timeline';

interface OfferState {
  place: OfferPlace | null;
  phase: 'asking' | 'waiting' | 'on' | 'denied' | 'in-app';
  /** Say that a due date has just been set. */
  dateSet(place: OfferPlace): Promise<void>;
  /** The answer was yes. Must be called from the tap itself. */
  accept(): Promise<void>;
  close(): void;
}

let considering = false;

export const useReminderOffer = create<OfferState>()((set) => ({
  place: null,
  phase: 'asking',
  dateSet: async (place) => {
    const { hydrated, reminders } = useSettings.getState();
    if (!hydrated || reminders.enabled || considering) return;
    considering = true;
    try {
      if (await AsyncStorage.getItem(OFFERED_KEY)) return;
      await AsyncStorage.setItem(OFFERED_KEY, '1');
      set({ place, phase: 'asking' });
    } catch {
      // Storage is not answering. An offer that could repeat is worse than none.
    } finally {
      considering = false;
    }
  },
  accept: async () => {
    set({ phase: 'waiting' });
    const permission = await requestPermission();
    if (permission === 'granted' || permission === 'unsupported') {
      useSettings.getState().setReminders({ enabled: true });
      set({ phase: permission === 'granted' ? 'on' : 'in-app' });
    } else {
      set({ phase: 'denied' });
    }
  },
  close: () => set({ place: null, phase: 'asking' }),
}));
