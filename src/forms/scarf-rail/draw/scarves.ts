import type { SkTypeface } from '@shopify/react-native-skia';

import { mix } from '../palette';
import { rowsOf, drawCloth, drawFringe, type Cloth } from './knit';
import { drawSheet, type Sheet } from './sheet';
import { ACROSS, type Look } from '../pattern';

const PAD = 14;
/** Fine enough that a stitch keeps its shape on a phone's screen. */
const FINE = 3;

/** Room for the label sewn on above the bottom bars, in rows. */
export const LABEL = 22;

const face_ = (face: SkTypeface | null) => (face ? '' : '-blank');

/** A scarf over a peg: its front, `w` wide and `length` to the hem. The tassels are apart, so that they can swing. */
export function hangingSheet(look: Look, w: number, length: number, face: SkTypeface | null, density = FINE): Sheet {
  return drawSheet(`hung-${look.key}-${w}-${length}${face_(face)}`, w, length, (canvas) => {
    const cloth: Cloth = { w, length, gather: 1, sag: 0, light: -1 };
    const behind = { x: w * 0.085, up: Math.round(w * 0.24) };
    canvas.save();
    canvas.translate(behind.x, 0);
    drawFringeAt(canvas, { ...look, seed: look.seed + 40 }, w * 0.96, length - behind.up, w * 0.42, 'back');
    canvas.restore();
    drawCloth(canvas, look, cloth, face, { foot: LABEL, behind, shadow: { x: w * 0.15, y: w * 0.1, blur: w * 0.085, alpha: 0.6 } });
  }, { pad: PAD, density, rank: 1, stand: { colour: look.a, radius: 3 } });
}

function drawFringeAt(canvas: Parameters<typeof drawFringe>[0], look: Look, w: number, y: number, long: number, name: string) {
  canvas.save();
  canvas.translate(0, y - 1);
  drawFringe(canvas, { ...look, a: mix(look.a, '#140C08', 0.42), b: mix(look.b, '#140C08', 0.42) }, w, long, name);
  canvas.restore();
}

/** Its tassels, `long` from hem to tip. */
export const fringeSheet = (look: Look, w: number, long: number, density = FINE): Sheet =>
  drawSheet(`fringe-${look.key}-${w}-${long}`, w, long, (canvas) => drawFringe(canvas, look, w, long, 'front'), { pad: 5, density, rank: 1 });

/** How long the tassels of a scarf `w` wide are. */
export const fringeOf = (w: number) => Math.round(w * 0.46);

/** A scarf held out flat, `length` from tip to tip of its tassels and `w` deep, sagging `sag` in the middle. */
export function flatSheet(look: Look, length: number, w: number, sag: number, face: SkTypeface | null, density = FINE): Sheet {
  const h = w + sag;
  return drawSheet(`flat-${look.key}-${length}-${w}-${sag}${face_(face)}`, length, h, (canvas) => {
    const long = Math.round(w * 0.3);
    const cloth: Cloth = { w, length: length - long * 2, gather: 0, sag, light: 1 };
    // Drawn hanging, then turned on its side: down the scarf is now to the right, and its right edge is on top.
    canvas.translate(0, w);
    canvas.rotate(-90, 0, 0);
    // Both ends' tassels droop a little.
    canvas.save();
    canvas.translate(0, long);
    canvas.scale(1, -1);
    drawFringe(canvas, look, w, long, 'left', 1);
    canvas.restore();
    canvas.save();
    canvas.translate(0, long + cloth.length);
    drawFringe(canvas, look, w, long, 'right', 1);
    canvas.restore();
    canvas.translate(0, long);
    drawCloth(canvas, look, cloth, face, { shadow: { x: -w * 0.07, y: w * 0.03, blur: w * 0.05, alpha: 0.5 } });
  }, { pad: PAD, density, rank: 0, stand: { colour: look.a, radius: 3 } });
}

/** A square of the same knitting, for showing what it is made of. */
export function swatchSheet(look: Look, length: number, w: number): Sheet {
  const plain: Look = { ...look, words: '' };
  return drawSheet(`swatch-${look.key}-${length}-${w}`, length, w, (canvas) => {
    canvas.translate(0, w);
    canvas.rotate(-90, 0, 0);
    drawCloth(canvas, plain, { w, length, gather: 0, sag: 0, light: 1 }, null, { shadow: { x: -1.5, y: 1, blur: 1.5, alpha: 0.45 } });
  }, { pad: 6, density: FINE, rank: 1, stand: { colour: look.a } });
}

export { ACROSS, rowsOf };
