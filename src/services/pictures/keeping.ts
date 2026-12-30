/** Keeping pictures, and making sure that none is kept that nothing on any list still has. */
import * as Crypto from 'expo-crypto';

import {
  fitCrop,
  PICTURE_LIMITS,
  picturesDropped,
  picturesIn,
  type CollectionId,
  type ItemPicture,
  type PictureCrop,
  type PictureId,
  type Tracker,
} from '@/core';
import { mentionedInSaved } from '@/state/saving';

import { print, type Negative } from './darkroom';
import * as shelf from './shelf';

const newId = (): PictureId =>
  [...Crypto.getRandomBytes(16)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

/** Kept since the app was opened: on a list by now, or about to be. */
const arrived = new Set<PictureId>();

/** There is no more room, by the app's own limits. */
export class NoRoomError extends Error {}

export interface Usage {
  count: number;
  bytes: number;
}
export async function picturesKept(): Promise<Usage> {
  const kept = await shelf.list();
  return { count: kept.length, bytes: kept.reduce((sum, { bytes }) => sum + bytes, 0) };
}

/**
 * Put a picture on the shelf. It is up to whoever asked to put it on an item, or
 * `forgetPictures` it. `replacing` is the one it takes the place of; with `again`
 * it is that same picture with a different square cut out of it.
 */
export async function keepPicture(
  from: Negative,
  crop: PictureCrop,
  { replacing, again = false }: { replacing?: ItemPicture; again?: boolean } = {},
): Promise<ItemPicture> {
  const others = (await shelf.list()).filter(({ id }) => id !== replacing?.id);
  const same = again ? replacing : undefined;
  const { whole, small } = await print(from, crop, same && (await shelf.read(same.id, 'whole')));
  const total = others.reduce((sum, { bytes }) => sum + bytes, whole.length + small.length);
  if (others.length >= PICTURE_LIMITS.pictures || total > PICTURE_LIMITS.total) throw new NoRoomError();
  const id = newId();
  arrived.add(id);
  try {
    await shelf.put(id, 'whole', whole);
    await shelf.put(id, 'small', small);
  } catch (error) {
    await forgetPictures([id]);
    throw error;
  }
  return {
    id,
    width: from.width,
    height: from.height,
    crop: fitCrop(crop, from.width, from.height),
    addedAt: same?.addedAt ?? new Date().toISOString(),
  };
}

/** Take these off the device. One that will not go is taken by the next sweep. */
export async function forgetPictures(ids: readonly PictureId[]): Promise<void> {
  for (const id of ids) {
    try {
      await shelf.remove(id);
    } catch {
      // Nothing about it is written to a log.
    }
    arrived.delete(id);
  }
}

/** All of them, checked. For "remove all pictures", deleting an account and erasing the device. */
export async function eraseAllPictures(): Promise<void> {
  await shelf.clear();
  shelf.sweepTemporary();
  arrived.clear();
  if ((await shelf.list()).length > 0) throw new Error('Some pictures could not be erased');
}

/**
 * Delete whatever nothing has, for when the app was closed between taking an
 * item off a list and deleting its picture. What is saved of every list is
 * looked through too, and if any of it could not be read nothing is deleted.
 */
export async function sweepPictures(trackers: Record<CollectionId, Tracker>): Promise<PictureId[]> {
  shelf.sweepTemporary();
  const wanted = picturesIn(trackers);
  const strays = (await shelf.list())
    .map(({ id }) => id)
    .filter((id) => !wanted.has(id) && !arrived.has(id));
  if (strays.length === 0) return [];
  const named = new Set(await mentionedInSaved(strays));
  // Looking takes a moment, and one may have been put on something in it.
  const gone = strays.filter((id) => !named.has(id) && !arrived.has(id));
  await forgetPictures(gone);
  return gone;
}

interface Lists {
  trackers: Record<CollectionId, Tracker>;
  hydrated: boolean;
}
interface ListStore {
  getState(): Lists;
  subscribe(listener: (now: Lists, before: Lists) => void): () => void;
}

/**
 * For as long as the app is open: when the last thing that had a picture lets go
 * of it, however that came about, the picture is deleted. Sweeps once, as soon
 * as the lists have been read. Returns an undo.
 */
export function watchPictures(store: ListStore): () => void {
  let swept = false;
  const sweep = () => {
    if (swept || !store.getState().hydrated) return;
    swept = true;
    sweepPictures(store.getState().trackers).catch(() => {});
  };
  const stop = store.subscribe((now, before) => {
    // Until they have been read, the lists in memory are only the examples.
    if (before.hydrated) {
      const dropped = picturesDropped(before.trackers, now.trackers);
      if (dropped.length > 0) void forgetPictures(dropped);
    }
    sweep();
  });
  sweep();
  return stop;
}
