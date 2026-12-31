/** A few recent answers, on the device, for thirty days at most. */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { isRecord, listOf } from './clean';
import type { Match } from './types';

const KEY = 'bucket-list/lookup-cache';
const AGE_MS = 30 * 86_400_000;
const MOST = 60;

interface Kept { at: number; matches: Match[] }
let all: Map<string, Kept> | null = null;

async function read(): Promise<Map<string, Kept>> {
  if (all) return all;
  const map = new Map<string, Kept>();
  try {
    for (const one of listOf(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]'))) {
      const [asked, kept] = listOf(one);
      if (typeof asked === 'string' && isRecord(kept) && typeof kept.at === 'number' && Array.isArray(kept.matches)) {
        if (Date.now() - kept.at < AGE_MS) map.set(asked, kept as unknown as Kept);
      }
    }
  } catch {
    // A cache that cannot be read is an empty one.
  }
  all ??= map;
  return all;
}

export async function recall(asked: string): Promise<Match[] | null> {
  const kept = (await read()).get(asked);
  return kept && Date.now() - kept.at < AGE_MS ? kept.matches : null;
}

export async function keep(asked: string, matches: Match[]): Promise<void> {
  if (matches.length === 0) return;
  const map = await read();
  map.delete(asked);
  map.set(asked, { at: Date.now(), matches });
  for (const oldest of [...map.keys()].slice(0, Math.max(0, map.size - MOST))) map.delete(oldest);
  await AsyncStorage.setItem(KEY, JSON.stringify([...map])).catch(() => {});
}

export async function forgetLookups(): Promise<void> {
  all = null;
  await AsyncStorage.removeItem(KEY).catch(() => {});
}
