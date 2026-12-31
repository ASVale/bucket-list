/**
 * Whether the card on the home desk was put away, and for which season: one
 * year number, on this device only. A season is a December and the January
 * after it, named by the year the story is of, so putting 2026 away lasts until
 * the last day of January 2027, and on 1 December 2027 the card is back.
 *
 * Asked of storage as soon as this file is loaded, which is when the desk's
 * own code is, so the answer is in before the desk is drawn and nothing moves
 * down to make room. Written only when the close is pressed, never by itself.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { onErase } from '@/services/backend';

export const PUT_AWAY_KEY = 'bucket-list/wrapped/put-away';

export interface PutAway {
  /** Storage has answered. Until it has, nothing is drawn. */
  read: boolean;
  /** The season put away, or null. */
  season: number | null;
}

let state: PutAway = { read: false, season: null };
const listeners = new Set<() => void>();

function set(next: PutAway): void {
  state = next;
  for (const listener of listeners) listener();
}

AsyncStorage.getItem(PUT_AWAY_KEY)
  .then((saved) => {
    // Pressed before storage answered: the press is the later word.
    if (!state.read) set({ read: true, season: saved && /^\d{4}$/.test(saved) ? Number(saved) : null });
  })
  .catch(() => set({ read: true, season: null }));

// Erasing removes the key with every other; this forgets the copy held here.
onErase(() => set({ read: true, season: null }));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const current = () => state;

export function usePutAway(): PutAway {
  return useSyncExternalStore(subscribe, current, current);
}

export function putAway(season: number): void {
  set({ read: true, season });
  // Not kept: at worst the card is back the next time the app is opened.
  AsyncStorage.setItem(PUT_AWAY_KEY, String(season)).catch(() => {});
}

/** For the dev page: have the card back before its season comes round. */
export function bringBack(): void {
  set({ read: true, season: null });
  AsyncStorage.removeItem(PUT_AWAY_KEY).catch(() => {});
}
