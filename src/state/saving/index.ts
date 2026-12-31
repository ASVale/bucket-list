/**
 * The one way in to the lists saved on this device. `src/state/store.ts` loads and
 * saves through it; whatever else needs to know about them asks here.
 */
import type { PersistStorage } from 'zustand/middleware';
import { create } from 'zustand';

import type { CollectionId } from '@/core';

import { createKeeper, type KeeperOptions, type Report } from './keeper';
import { isListKey } from './keys';
import { devicePort, isFull } from './port';
import type { Saved } from './types';

export { INDEX_KEY, LEGACY_KEY, isListKey } from './keys';
export type { Damage, IndexRow } from './keeper';
export type { Piece, SampleChange, Saved } from './types';

interface Saving extends Report {
  /** Bytes there is room for, as last looked; null where the device will not say. */
  left: number | null;
  /** What was turned away just now because there was no room for it. */
  refused: string | null;
  /** What was turned away just now because it is more than may be kept, however much room there is. */
  over: Over | null;
}

export interface Over {
  what: string;
  /** Too many things, or too much writing, on a list others see; too much about one thing; too many lists; a web address on a public list. */
  why: 'items' | 'text' | 'item' | 'lists' | 'link';
}

/** How saving is going. Only ever in memory. `src/ui/saving` tells the person when there is something to tell. */
export const useSaving = create<Saving>()(() => ({ unsaved: null, unread: false, damaged: [], left: null, refused: null, over: null }));

/** With less room than this, nothing new is taken on: what is left is for ticks, dates and notes. */
export const NO_ROOM = 500_000;
/** Less than this is worth saying, while everything is still safe. */
export const LOW_ROOM = 4_000_000;

let keeper: ReturnType<typeof createKeeper> | null = null;
const theKeeper = () => {
  if (!keeper) throw new Error('The list store has not been made yet');
  return keeper;
};

let looking = false;
/** How much room there is. Asked after loading and saving, never waited for. */
function look(): void {
  if (looking) return;
  looking = true;
  devicePort.left().then(
    (left) => {
      looking = false;
      if (left !== useSaving.getState().left) useSaving.setState({ left });
    },
    () => {
      looking = false;
    },
  );
}

/** For `persist`: loads and saves through the keeper, which decides what is written and when. */
export function listStorage(options: Pick<KeeperOptions, 'version' | 'upgrade' | 'blank'>): PersistStorage<Saved> {
  const mine = createKeeper({
    ...options,
    port: devicePort,
    isFull,
    onReport: (report) => {
      useSaving.setState(report);
      look();
    },
  });
  keeper = mine;
  return {
    getItem: async () => {
      const found = await mine.load(readAnyway);
      readAnyway = false;
      look();
      return found as { state: Saved; version: number } | null;
    },
    setItem: (_, { state }) => mine.save(state),
    removeItem: () => mine.erase(),
  };
}

/** The next load is to go on without whatever cannot be read. */
let readAnyway = false;
export const goOnWithout = () => {
  readAnyway = true;
};

/** When the app goes into the background, and before anything that must see the last tick saved. */
export async function flushSaves(): Promise<void> {
  await theKeeper().flush();
  look();
}
export const eraseSaved = (): Promise<void> => theKeeper().erase();
/** Carry on with what could be read of a damaged list, and let the damaged original go. */
export const acceptDamage = (id: CollectionId | null): Promise<void> => theKeeper().accept(id);
export const damagedOriginals = (): Promise<string[]> => theKeeper().asideText();
/**
 * Which of these are named anywhere in what is saved, whether or not it is in
 * memory. Rejects when it cannot be told, and then nothing may be thrown away.
 */
export const mentionedInSaved = (words: readonly string[]): Promise<string[]> => theKeeper().mentioned(words);

/** Names and sizes, for the developer's page. */
export async function measureSaved(): Promise<{ key: string; characters: number }[]> {
  const keys = (await devicePort.keys()).filter(isListKey).sort();
  const sizes: { key: string; characters: number }[] = [];
  for (const key of keys) sizes.push({ key, characters: (await devicePort.read([key]))[0]?.length ?? 0 });
  return sizes;
}

// --- Room ---------------------------------------------------------------------

/** What it takes up: letters outside plain English are up to three bytes. */
function weight(value: unknown): number {
  const text = JSON.stringify(value) ?? '';
  let wide = 0;
  for (let at = 0; at < text.length; at++) if (text.charCodeAt(at) > 127) wide++;
  return text.length + wide * 2;
}

/** Whether a list would fit as it is to be. What it replaces is only removed afterwards, so give all that is on it. */
export const isRoomFor = (list: unknown, left = useSaving.getState().left): boolean =>
  left === null || weight(list) <= left - NO_ROOM;

/** Before taking on something new. Says so on screen if it cannot, with the words that were not kept. */
export function mayAdd(what: string): boolean {
  const { left, unsaved } = useSaving.getState();
  if (!unsaved?.full && (left === null || left >= NO_ROOM)) return true;
  useSaving.setState({ refused: what });
  look();
  return false;
}

/** Says on screen that something is more than may be kept. */
export const tooMuch = (over: Over): void => useSaving.setState({ over });
