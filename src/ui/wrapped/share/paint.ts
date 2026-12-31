/**
 * The picture of the year, painted off screen and handed back as the bytes of
 * a PNG. It is made on the device and goes nowhere by itself: `handPicture`
 * saves it or opens the share sheet, and only when the person asks.
 *
 * This file draws with Skia, so in a browser it must be reached through
 * `withEngine(() => import('./paint'))` and never imported by a screen.
 */
import { ImageFormat, Skia, type SkCanvas } from '@shopify/react-native-skia';
import { Platform } from 'react-native';

/** The longest side a phone's photo library and a message both take without complaint. */
export const LONGEST = 2400;

/**
 * Paint a sheet `width` by `height` points, `density` pixels to the point, and
 * write it as a PNG. A picture this size takes long enough to paint that the
 * screen would stand still: `steps` paints a part at a time, and `rest` is
 * waited for between the parts and before the picture is written out, so that a
 * frame can be drawn and a touch answered in between. Throws if there is no
 * room for it; the caller says so in words.
 */
export async function pngInTurns(
  width: number,
  height: number,
  density: number,
  steps: (canvas: SkCanvas) => Iterator<void>,
  rest: () => Promise<void>,
): Promise<Uint8Array<ArrayBuffer>> {
  // Never larger than a photo needs to be, however sharp the screen.
  const scale = Math.min(density, LONGEST / Math.max(width, height));
  const wide = Math.max(1, Math.round(width * scale));
  const tall = Math.max(1, Math.round(height * scale));
  // A browser paints on a plain bitmap; a device paints on the graphics card and brings the picture back.
  const surface = Platform.OS === 'web' ? Skia.Surface.Make(wide, tall) : Skia.Surface.MakeOffscreen(wide, tall);
  if (!surface) throw new Error('No room to paint the picture');
  let painting: Iterator<void> | null = null;
  try {
    const canvas = surface.getCanvas();
    canvas.scale(wide / width, tall / height);
    painting = steps(canvas);
    while (!painting.next().done) await rest();
    painting = null;
    surface.flush();
    await rest();
    const snapshot = surface.makeImageSnapshot();
    const plain = Platform.OS === 'web' ? null : snapshot.makeNonTextureImage();
    const image = plain ?? snapshot;
    try {
      const bytes = image.encodeToBytes(ImageFormat.PNG, 100);
      if (!bytes || bytes.length === 0) throw new Error('The picture could not be written');
      // A copy of its own, so nothing of Skia's is held once the surface has gone.
      return new Uint8Array(bytes);
    } finally {
      if (plain) plain.dispose();
      snapshot.dispose();
    }
  } finally {
    // Stopped part of the way through: the painter is told, so that it puts away what it made.
    painting?.return?.();
    surface.dispose();
  }
}
