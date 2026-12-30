/** For tests only: the lists as an earlier run of the app left them, over the storage mock. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_VERSION, useStore } from '../store';
import { flushSaves, INDEX_KEY, LEGACY_KEY } from '.';
import { decode, headIn, linesIn } from './records';
import { headKey } from './keys';
import type { Saved } from './types';

/** Write `state` as a version of the app before lists had keys of their own did, then start the app on it. */
export async function relaunchWith(state: unknown, version = STORAGE_VERSION): Promise<void> {
  await useStore.getState().eraseAll();
  await AsyncStorage.setItem(LEGACY_KEY, JSON.stringify({ state, version }));
  await useStore.persist.rehydrate();
}

/** Save what is there now, forget it, and load it again. */
export async function relaunch(): Promise<void> {
  await flushSaves();
  await useStore.persist.rehydrate();
}

/** What is on the device now, put together again as `store.ts` saved it. */
export async function savedNow(): Promise<Saved> {
  await flushSaves();
  const { order, removed, lists } = JSON.parse((await AsyncStorage.getItem(INDEX_KEY))!) as Pick<Saved, 'order' | 'removed'> & { lists: Record<string, { g: number }> };
  const saved: Saved = { trackers: {}, lists: {}, samples: {}, removed, meta: {}, order };

  for (const [id, { g }] of Object.entries(lists)) {
    const { lines } = linesIn(await AsyncStorage.getItem(headKey(id, g)));
    const { piece } = decode(id, headIn(lines), lines);
    if (piece.meta) saved.meta[id] = piece.meta;
    if (piece.list) saved.lists[id] = piece.list;
    if (piece.sample) saved.samples[id] = piece.sample;
    if (piece.tracker) saved.trackers[id] = piece.tracker;
  }
  return saved;
}
