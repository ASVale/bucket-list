/**
 * Which memories have been on the desk lately, and whether today's was put
 * away. On this device only, read and written straight from storage: with no
 * copy in memory, erasing the app's data cannot be undone by one saving itself.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { isCalendarDate, type CalendarDate, type ShownMemory } from '@/core';

export const MEMORIES_KEY = 'bucket-list/memories';

export interface Remembered {
  shown: ShownMemory[];
  /** The day the card was put away on. It is back the day after. */
  dismissedOn?: CalendarDate;
}

const isShown = (value: unknown): value is ShownMemory => {
  const { on, key } = (value ?? {}) as Partial<ShownMemory>;
  return isCalendarDate(on) && typeof key === 'string';
};

export async function recall(): Promise<Remembered> {
  try {
    const saved: unknown = JSON.parse((await AsyncStorage.getItem(MEMORIES_KEY)) ?? '{}');
    const { shown, dismissedOn } = (saved ?? {}) as Partial<Remembered>;
    return {
      shown: Array.isArray(shown) ? shown.filter(isShown) : [],
      ...(isCalendarDate(dismissedOn) ? { dismissedOn } : {}),
    };
  } catch {
    return { shown: [] };
  }
}

export async function remember(remembered: Remembered): Promise<void> {
  try {
    await AsyncStorage.setItem(MEMORIES_KEY, JSON.stringify(remembered));
  } catch {
    // Not kept: at worst the same memory comes round again tomorrow.
  }
}
