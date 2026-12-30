/**
 * Who chose together last time, for each list. Kept on this device only, under
 * one key, and read and written straight from storage: there is no copy in
 * memory, so erasing the app's data cannot be undone by a store saving itself.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { MAX_CHOOSERS, tidyChoosers, type CollectionId } from '@/core';
import { own, useStore } from '@/state/store';

export const CHOOSERS_KEY = 'bucket-list/together';

type Saved = Record<CollectionId, string[]>;

async function readAll(): Promise<Saved> {
  try {
    const saved: unknown = JSON.parse((await AsyncStorage.getItem(CHOOSERS_KEY)) ?? '{}');
    if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) return {};
    return Object.fromEntries(
      Object.entries(saved).filter(
        ([, names]) => Array.isArray(names) && names.length > 0 && names.every((name) => typeof name === 'string'),
      ),
    );
  } catch {
    return {};
  }
}

export async function recallChoosers(listId: CollectionId): Promise<string[] | null> {
  const names = own(await readAll(), listId);
  return names ? tidyChoosers(names.slice(0, MAX_CHOOSERS)) : null;
}

/** Remember them, and forget those of any list that has been deleted. */
export async function rememberChoosers(listId: CollectionId, names: readonly string[]): Promise<void> {
  const { lists } = useStore.getState();
  const kept = Object.entries(await readAll()).filter(([id]) => own(lists, id));
  try {
    await AsyncStorage.setItem(CHOOSERS_KEY, JSON.stringify({ ...Object.fromEntries(kept), [listId]: names }));
  } catch {
    // Not remembered: they are typed again next time.
  }
}
