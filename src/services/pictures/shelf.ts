/**
 * Where pictures are kept on a phone: two files each in the app's own documents
 * folder, which no other app can read. `shelf.web.ts` is the browser's. Only
 * this folder writes to either; what draws pictures looks them up here.
 */
import { Directory, File, Paths } from 'expo-file-system';

import { isPictureId, type PictureId } from '@/core';

import type { Kept, Part } from './shelf.types';

const folder = () => new Directory(Paths.document, 'pictures');

/** The id is the file's name, so anything that is not one is refused. */
function fileOf(id: PictureId, part: Part): File {
  if (!isPictureId(id)) throw new Error('Not a picture id');
  return new File(folder(), `${id}.${part}.jpg`);
}

export async function put(id: PictureId, part: Part, bytes: Uint8Array): Promise<void> {
  const into = folder();
  if (!into.exists) into.create({ intermediates: true, idempotent: true });
  const file = fileOf(id, part);
  if (!file.exists) file.create();
  await file.write(bytes);
}

export async function read(id: PictureId, part: Part): Promise<Uint8Array | null> {
  const file = fileOf(id, part);
  return file.exists ? file.bytes() : null;
}

/** Its address, or null if it has gone. (In a browser it may not be known yet: undefined.) */
export function peek(id: PictureId, part: Part): string | null | undefined {
  const file = fileOf(id, part);
  return file.exists ? file.uri : null;
}
export const find = async (id: PictureId, part: Part): Promise<string | null> => peek(id, part) ?? null;

export async function remove(id: PictureId): Promise<void> {
  for (const part of ['whole', 'small'] as const) {
    const file = fileOf(id, part);
    if (file.exists) file.delete();
  }
}

export async function list(): Promise<Kept[]> {
  const from = folder();
  const sizes = new Map<PictureId, number>();
  if (!from.exists) return [];
  for (const file of from.list()) {
    const id = file.name.split('.')[0] ?? '';
    if (file instanceof File && isPictureId(id)) sizes.set(id, (sizes.get(id) ?? 0) + (file.size ?? 0));
  }
  return [...sizes].map(([id, bytes]) => ({ id, bytes }));
}

export async function clear(): Promise<void> {
  const all = folder();
  if (all.exists) all.delete();
}

export const bytesOf = (uri: string): Promise<Uint8Array> => new File(uri).bytes();

/**
 * Delete a picture that was only being worked on. What the camera and the
 * library hand over is a copy in the cache, with where it was taken still in it.
 */
export function discard(uri: string): void {
  try {
    if (!uri.startsWith(Paths.cache.uri)) return;
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // `sweepTemporary` has another go when the app is next opened.
  }
}

/** Copies left behind by an app that was closed half way through. */
export function sweepTemporary(): void {
  for (const name of ['ImagePicker', 'ImageManipulator']) {
    try {
      const left = new Directory(Paths.cache, name);
      if (left.exists) left.delete();
    } catch {
      // The phone empties the cache itself when it needs the room.
    }
  }
}
