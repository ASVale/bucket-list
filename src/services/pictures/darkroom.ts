/** Getting a picture ready to keep: made smaller, drawn again, and stripped of everything but the picture. */
import { ImageManipulator, SaveFormat, type ImageRef } from 'expo-image-manipulator';
import { Platform } from 'react-native';

import { cropPixels, PICTURE_LIMITS, type PictureCrop } from '@/core';

import { stripJpeg } from './jpeg';
import { bytesOf, discard } from './shelf';

/** Something the person took or chose, before anything has been done to it. */
export interface Chosen {
  uri: string;
  /** Zero or missing where the picker could not tell. */
  width?: number;
  height?: number;
  bytes?: number;
}

/** The whole picture, small enough to keep, with nothing written in it. Not kept yet. */
export interface Negative {
  uri: string;
  width: number;
  height: number;
}

export type BadPicture = 'too-big' | 'too-small' | 'unreadable';
export class PictureError extends Error {
  constructor(readonly why: BadPicture) {
    super(why);
  }
}

const { side, small, bytes: MOST, chosenBytes, chosenPixels, leastSide } = PICTURE_LIMITS;
/** Tried in turn until it weighs little enough. */
const QUALITY = [0.84, 0.7, 0.5, 0.3];

/** Drawn, and let go of whatever happens: each holds a whole picture in memory. */
async function drawn<T>(
  source: string | ImageRef,
  change: (context: ReturnType<typeof ImageManipulator.manipulate>) => void,
  then: (image: ImageRef) => Promise<T>,
  options?: { maxWidth: number; maxHeight: number },
): Promise<T> {
  const context = ImageManipulator.manipulate(source, options);
  try {
    change(context);
    const image = await context.renderAsync();
    try {
      return await then(image);
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
}

const saved = (image: ImageRef, compress: number) => image.saveAsync({ format: SaveFormat.JPEG, compress });

/**
 * A picture without a background gets a white one, as if printed on paper. Only
 * a browser needs telling: it would make it black.
 */
const onPaper = <T,>(image: ImageRef, then: (image: ImageRef) => Promise<T>): Promise<T> =>
  Platform.OS === 'web'
    ? drawn(image, (context) => context.extent({ backgroundColor: '#FFFFFF', width: image.width, height: image.height }), then)
    : then(image);

/** Take in what was chosen. The original is thrown away, with everything it said about itself. */
export async function bringIn(chosen: Chosen): Promise<Negative> {
  try {
    if ((chosen.bytes ?? 0) > chosenBytes || (chosen.width ?? 0) * (chosen.height ?? 0) > chosenPixels) {
      throw new PictureError('too-big');
    }
    return await drawn(
      chosen.uri,
      () => {},
      async (image) => {
        const { width, height } = image;
        if (Math.min(width, height) < leastSide) throw new PictureError('too-small');
        const { uri } = await onPaper(image, (white) => saved(white, 0.92));
        return { uri, width, height };
      },
      { maxWidth: side, maxHeight: side },
    );
  } catch (error) {
    throw error instanceof PictureError ? error : new PictureError('unreadable');
  } finally {
    discard(chosen.uri);
  }
}

async function weighed(image: ImageRef, most: number): Promise<Uint8Array> {
  for (const [index, quality] of QUALITY.entries()) {
    const { uri } = await saved(image, quality);
    try {
      const bytes = stripJpeg(await bytesOf(uri));
      if (bytes.length <= most || index === QUALITY.length - 1) return bytes;
    } finally {
      discard(uri);
    }
  }
  throw new PictureError('too-big');
}

/** The two pictures that are kept: all of it, and the square the person cut out. */
export async function print(
  from: Negative,
  crop: PictureCrop,
  /** The whole one as it is already kept, when only the square is being cut again. */
  kept?: Uint8Array | null,
): Promise<{ whole: Uint8Array; small: Uint8Array }> {
  const square = cropPixels(crop, from.width, from.height);
  try {
    return {
      whole: kept ?? await drawn(from.uri, () => {}, (image) => weighed(image, MOST)),
      small: await drawn(
        from.uri,
        (context) => {
          context.crop(square);
          if (square.width > small) context.resize({ width: small, height: small });
        },
        (image) => weighed(image, MOST / 4),
      ),
    };
  } catch (error) {
    throw error instanceof PictureError ? error : new PictureError('unreadable');
  }
}
