/**
 * What a picture written down on a list has to look like, and the limits it is
 * held to. On its own so that `pictures.ts` and `visits.ts` can both read it
 * without reading each other.
 */
import type { ItemPicture, PictureId } from './types';

export const PICTURE_LIMITS = {
  /** Longest side of the picture kept, in pixels. */
  side: 1280,
  /** Each side of the small square one that lists and forms print. */
  small: 480,
  /** Most a kept picture may weigh. It is saved at a lower quality until it fits. */
  bytes: 900_000,
  /** What a picture may be before it is brought in. */
  chosenBytes: 60_000_000,
  chosenPixels: 110_000_000,
  /** Fewer pixels than this each way is an icon, not a picture. */
  leastSide: 64,
  /** On this device, over every list. */
  pictures: 500,
  total: 250_000_000,
  /** The model holds several; the app keeps one for now. */
  perItem: 1,
} as const;

/** Used as a file name, so nothing else will do. */
const ID = /^[0-9a-f]{32}$/;
export const isPictureId = (id: unknown): id is PictureId => typeof id === 'string' && ID.test(id);

/** How the ids of the pictures that come with the examples begin: the word itself, then nothing. No random one ever will. */
export const EXAMPLE_PICTURE = `6578616d706c65${'0'.repeat(16)}`;
/** It came with an example list, so it is not the person's and there is no file of it to keep or to delete. */
export const isExamplePicture = (id: PictureId): boolean => id.startsWith(EXAMPLE_PICTURE);

const isShare = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= 1;
const isLength = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= PICTURE_LIMITS.side;

export function isPicture(value: unknown): value is ItemPicture {
  const { id, width, height, crop } = (value ?? {}) as Partial<ItemPicture>;
  return (
    isPictureId(id) && isLength(width) && isLength(height) &&
    isShare(crop?.x) && isShare(crop?.y) && isShare(crop?.side) && crop.side > 0
  );
}
