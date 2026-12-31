/**
 * The day the app was first opened here, and whether the person has been given
 * their calendar: on this device only, and nothing else.
 *
 * Asked of storage as soon as this file is loaded. Somebody who had the app
 * before this was kept starts from the day it first was. If storage will not
 * answer or will not keep it, the calendar is still earned by six things, and
 * nothing waits for it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { dateIn, isCalendarDate } from '@/core/schedule/calendar';
import type { CalendarDate } from '@/core/types';
import { onErase } from '@/services/backend';

export const CALENDAR_KEY = 'bucket-list/calendar';

export interface CalendarGiven {
  /** Storage has answered, one way or the other. */
  read: boolean;
  firstOpen: CalendarDate | null;
  given: boolean;
}

const NOTHING = { read: true, firstOpen: null, given: false } as const;

let state: CalendarGiven = { ...NOTHING, read: false };
const listeners = new Set<() => void>();

function set(next: CalendarGiven): void {
  state = next;
  for (const listener of listeners) listener();
}

function keep(next: Omit<CalendarGiven, 'read'>): void {
  set({ read: true, ...next });
  AsyncStorage.setItem(CALENDAR_KEY, JSON.stringify(next)).catch(() => {});
}

function understood(saved: string | null): Omit<CalendarGiven, 'read'> {
  try {
    const { firstOpen, given } = (JSON.parse(saved ?? 'null') ?? {}) as Record<string, unknown>;
    return { firstOpen: isCalendarDate(firstOpen) ? firstOpen : null, given: given === true };
  } catch {
    return NOTHING;
  }
}

const asked = AsyncStorage.getItem(CALENDAR_KEY)
  .then((saved) => {
    set({ read: true, ...understood(saved) });
    return true;
  })
  .catch(() => {
    set(NOTHING);
    return false;
  });

// Erasing removes the key with every other; this forgets the copy held here.
onErase(() => set(NOTHING));

/** Once each time the app starts: writes the day down if there is none, or if it has not come yet (a clock put right). */
export async function noteFirstOpen(now: Date = new Date()): Promise<void> {
  if (!(await asked)) return;
  const today = dateIn(now);
  if (state.firstOpen === null || state.firstOpen > today) keep({ firstOpen: today, given: state.given });
}

/** It is theirs, and stays theirs. */
export function giveCalendar(): void {
  if (state.read && !state.given) keep({ firstOpen: state.firstOpen, given: true });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const current = () => state;

export function useCalendarGiven(): CalendarGiven {
  return useSyncExternalStore(subscribe, current, current);
}
