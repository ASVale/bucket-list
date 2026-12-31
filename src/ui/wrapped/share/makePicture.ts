/**
 * The year's picture as the bytes of a PNG, made on the device.
 *
 * This file draws with Skia, so in a browser it must be reached through
 * `withEngine(() => import('./makePicture'))` and never imported by a screen:
 * `useYearPicture` does that.
 */
import { mantelFaces, mantelInSteps, PICTURE } from './mantel';
import type { MantelModel } from './mantelModel';
import { pngInTurns } from './paint';

/** Until the screen has had its turn: after the next frame, or after a moment where none is coming (a hidden tab draws none). */
const aTurn = () =>
  new Promise<void>((done) => {
    const late = setTimeout(done, 80);
    requestAnimationFrame(() =>
      setTimeout(() => {
        clearTimeout(late);
        done();
      }, 0),
    );
  });

/**
 * Painted a part at a time, with a frame let through between the parts: all at
 * once it holds a browser's page still for most of a second.
 */
export async function yearPicture(model: MantelModel): Promise<Uint8Array<ArrayBuffer>> {
  const faces = await mantelFaces();
  return pngInTurns(PICTURE.width, PICTURE.height, 1, (canvas) => mantelInSteps(canvas, model, PICTURE, faces), aTurn);
}
