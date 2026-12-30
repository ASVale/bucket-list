/** Where pictures are kept in a browser: its own database, on this device. See `shelf.ts`. */
import { isPictureId, type PictureId } from '@/core';

import type { Kept, Part } from './shelf.types';

const NAME = 'bucket-list-pictures';
const STORE = 'pictures';
/** In place of the file system's own refusal. */
const known = (id: PictureId) => {
  if (!isPictureId(id)) throw new Error('Not a picture id');
  return id;
};
const keyOf = (id: PictureId, part: Part) => `${known(id)}/${part}`;

let opening: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      const db = request.result;
      const forget = () => {
        opening = null;
      };
      db.onclose = forget;
      db.onversionchange = () => {
        db.close();
        forget();
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('The picture store is busy'));
  }).catch((error) => {
    opening = null;
    throw error;
  });
  return opening;
}

/** One transaction; answers once it is safely written, not when it was asked for. */
async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = work(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
    transaction.onerror = () => reject(transaction.error);
  });
}

/** Addresses handed to `<Image>`. The pictures themselves stay in the database until drawn. */
const addresses = new Map<string, string>();
function drop(key: string) {
  const address = addresses.get(key);
  if (address) URL.revokeObjectURL(address);
  addresses.delete(key);
}

export async function put(id: PictureId, part: Part, bytes: Uint8Array): Promise<void> {
  const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' });
  await run('readwrite', (store) => store.put(blob, keyOf(id, part)));
}

const get = (id: PictureId, part: Part) =>
  run<Blob | undefined>('readonly', (store) => store.get(keyOf(id, part)));

export async function read(id: PictureId, part: Part): Promise<Uint8Array | null> {
  const blob = await get(id, part);
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

/** Its address if it is known without looking it up. */
export const peek = (id: PictureId, part: Part): string | null | undefined => addresses.get(keyOf(id, part));

export async function find(id: PictureId, part: Part): Promise<string | null> {
  const key = keyOf(id, part);
  const blob = await get(id, part);
  if (!blob) return null;
  const address = addresses.get(key) ?? URL.createObjectURL(blob);
  addresses.set(key, address);
  return address;
}

export async function remove(id: PictureId): Promise<void> {
  await run('readwrite', (store) => store.delete(IDBKeyRange.bound(`${known(id)}/`, `${id}/~`)));
  drop(keyOf(id, 'whole'));
  drop(keyOf(id, 'small'));
}

export async function list(): Promise<Kept[]> {
  const sizes = new Map<PictureId, number>();
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readonly');
    const request = transaction.objectStore(STORE).openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      const id = String(cursor.key).split('/')[0]!;
      sizes.set(id, (sizes.get(id) ?? 0) + (cursor.value as Blob).size);
      cursor.continue();
    };
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
  return [...sizes].map(([id, bytes]) => ({ id, bytes }));
}

export async function clear(): Promise<void> {
  await run('readwrite', (store) => store.clear());
  for (const key of [...addresses.keys()]) drop(key);
}

/** What the browser holds while a picture is being got ready. */
export async function bytesOf(uri: string): Promise<Uint8Array> {
  // Only ever something already on this device: never fetched from anywhere.
  if (!/^(blob|data):/.test(uri)) throw new Error('Not a local picture');
  return new Uint8Array(await (await fetch(uri)).arrayBuffer());
}
export function discard(uri: string): void {
  if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
}
/** Nothing is left lying about: what a page held goes when it closes. */
export function sweepTemporary(): void {}
