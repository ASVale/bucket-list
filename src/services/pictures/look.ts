/**
 * Looking a picture up by its id, whoever's it is: the person's own are on the
 * shelf, and the ones the example lists come with are files of the app. What
 * draws or copies a picture asks here. What keeps, counts, sweeps or erases them
 * asks the shelf, which has never heard of the examples.
 */
import { isExamplePicture, type PictureId } from '@/core';

import { readBundled } from './bundled';
import { exampleFile, findExample, peekExample } from './examples';
import * as shelf from './shelf';
import type { Part } from './shelf.types';

/** Null for an example this version of the app does not have. */
const example = (id: PictureId) => exampleFile(id) ?? null;

/** Its address, null if it has gone, or undefined if it has to be looked for with `find`. */
export function peek(id: PictureId, part: Part): string | null | undefined {
  if (!isExamplePicture(id)) return shelf.peek(id, part);
  const file = example(id);
  return file === null ? null : peekExample(file);
}

export async function find(id: PictureId, part: Part): Promise<string | null> {
  if (!isExamplePicture(id)) return shelf.find(id, part);
  const file = example(id);
  return file === null ? null : findExample(file);
}

/** One file does for both parts of an example: it is square, and all of it is printed. */
export async function read(id: PictureId, part: Part): Promise<Uint8Array | null> {
  if (!isExamplePicture(id)) return shelf.read(id, part);
  const file = example(id);
  return file === null ? null : readBundled(file);
}
