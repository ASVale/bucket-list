import { AlphaType, ColorType, type SkImage } from '@shopify/react-native-skia';
import { Image } from 'react-native';

import type { Picture } from './picture';

const FILE = 14;
const HEAD = 108;

/**
 * The pixels as they are, with a bitmap file's header in front. Squeezing them
 * into a PNG took CanvasKit a third of a second a megapixel with the page held
 * up, only for the browser to unpack them again.
 */
export function bitmapHeader(width: number, height: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(FILE + HEAD);
  const view = new DataView(bytes.buffer);
  const size = width * height * 4;
  bytes.set([0x42, 0x4d]); // "BM"
  view.setUint32(2, bytes.length + size, true);
  view.setUint32(10, bytes.length, true);
  view.setUint32(14, HEAD, true);
  view.setInt32(18, width, true);
  view.setInt32(22, -height, true); // from the top down
  view.setUint16(26, 1, true);
  view.setUint16(28, 32, true);
  view.setUint32(30, 3, true); // which byte is which colour comes next: red, green, blue, alpha
  view.setUint32(34, size, true);
  [0xff, 0xff00, 0xff0000, 0xff000000].forEach((mask, at) => view.setUint32(54 + at * 4, mask, true));
  view.setUint32(70, 0x73524742, true); // sRGB
  return bytes;
}

export function toPicture(image: SkImage): Picture {
  const [width, height] = [image.width(), image.height()];
  const pixels = image.readPixels(0, 0, { width, height, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul });
  if (!pixels) throw new Error('The picture could not be read back');
  return picturedPixels(pixels as Uint8Array<ArrayBuffer>, width, height);
}

/** Red, green, blue and alpha for each pixel, from the top down, as something an `<Image>` can show. */
export function picturedPixels(pixels: Uint8Array<ArrayBuffer>, width: number, height: number): Picture {
  const blob = new Blob([bitmapHeader(width, height), pixels], { type: 'image/bmp' });
  const uri = URL.createObjectURL(blob);
  // Loaded and unpacked first: an `<Image>` given one it has not met shows nothing for a frame.
  const ready = Image.prefetch(uri).catch(() => {});
  return {
    uri,
    bytes: blob.size,
    blob,
    width,
    height,
    ready,
    // Not while that load is under way: the browser would be asking for an address that has gone.
    free: () => void ready.then(() => URL.revokeObjectURL(uri)),
  };
}
