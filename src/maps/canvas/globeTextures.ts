import { BlendMode, BlurStyle, PaintStyle, Skia, type SkCanvas, type SkImage } from '@shopify/react-native-skia';
import { Platform } from 'react-native';

import type { ItemView } from '@/core';

import type { Place } from '../model';
import type { World } from '../world/loadWorld';
import { textureOutlines } from '../world/shapes';

/** Width of the flat pictures the globe is painted from; they are twice as wide as tall. */
export const MASK_WIDTH = 2048;
export const CHOSEN_WIDTH = 1024;

const RED = Skia.Color('#FF0000');
const GREEN = Skia.Color('#00FF00');
const BLUE = Skia.Color('#0000FF');

function picture(width: number, draw: (canvas: SkCanvas) => void): SkImage | null {
  const height = width / 2;
  // A browser gets a plain bitmap: a second WebGL canvas could not share its
  // picture with the one on screen. A device draws on the GPU and brings the
  // picture back so any canvas can use it.
  const surface = Platform.OS === 'web' ? Skia.Surface.Make(width, height) : Skia.Surface.MakeOffscreen(width, height);
  if (!surface) return null;
  const canvas = surface.getCanvas();
  canvas.clear(Skia.Color('#000000'));
  draw(canvas);
  surface.flush();
  const snapshot = surface.makeImageSnapshot();
  const plain = Platform.OS === 'web' ? null : snapshot.makeNonTextureImage();
  if (plain) snapshot.dispose();
  // Neither picture needs the surface, and on the web nothing else frees its pixels.
  surface.dispose();
  return plain ?? snapshot;
}

const filled = (color: Float32Array) => {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(color);
  // Each state lives in its own colour channel, so they add up without mixing.
  paint.setBlendMode(BlendMode.Plus);
  return paint;
};

const pathOf = (d: string) => (d ? Skia.Path.MakeFromSVGString(d) : null);

/** Where a place falls on a plate carrée picture `width` wide. */
const spot = (place: Place, width: number) => ({
  x: ((place.at[0] + 180) / 360) * width,
  y: ((90 - place.at[1]) / 180) * (width / 2),
});

export interface GlobePictures {
  masks: SkImage;
  lines: SkImage;
}

export const disposePictures = ({ masks, lines }: GlobePictures) => {
  masks.dispose();
  lines.dispose();
};

/**
 * The world as the globe's shader reads it. Countries too small to have a
 * shape are painted in as small round islands at their capitals.
 *
 * 8 MB each, and the caller's to dispose of, like `drawChosen`'s (2 MB).
 */
export function drawPictures(
  world: World,
  regions: ReadonlyMap<string, ItemView>,
  dots: readonly Place[],
  nextId: string | null,
): GlobePictures | null {
  const outlines = textureOutlines(world, MASK_WIDTH);
  let doneD = '';
  let nextD = '';
  for (const shape of world.shapes) {
    const item = shape.iso2 ? regions.get(shape.iso2) : undefined;
    const d = outlines.shapes.get(shape.key);
    if (!item || !d) continue;
    if (item.status === 'done') doneD += d;
    else if (item.id === nextId) nextD += d;
  }
  const land = pathOf(outlines.land);
  const done = pathOf(doneD);
  const next = pathOf(nextD);
  const borders = pathOf(outlines.borders);
  const graticule = pathOf(outlines.graticule);
  const island = MASK_WIDTH / 520;

  const masks = picture(MASK_WIDTH, (canvas) => {
    const red = filled(RED);
    const green = filled(GREEN);
    const blue = filled(BLUE);
    if (land) canvas.drawPath(land, red);
    if (done) canvas.drawPath(done, green);
    if (next) canvas.drawPath(next, blue);
    for (const dot of dots) {
      const { x, y } = spot(dot, MASK_WIDTH);
      canvas.drawCircle(x, y, island, red);
      if (dot.item.status === 'done') canvas.drawCircle(x, y, island, green);
      else if (dot.item.id === nextId) canvas.drawCircle(x, y, island, blue);
    }
  });

  const lines = picture(MASK_WIDTH, (canvas) => {
    const pen = filled(RED);
    pen.setStyle(PaintStyle.Stroke);
    pen.setStrokeWidth(1.7);
    if (land) canvas.drawPath(land, pen);
    pen.setStrokeWidth(1.3);
    if (borders) canvas.drawPath(borders, pen);
    for (const dot of dots) {
      const { x, y } = spot(dot, MASK_WIDTH);
      canvas.drawCircle(x, y, island, pen);
    }
    const fine = filled(GREEN);
    fine.setStyle(PaintStyle.Stroke);
    fine.setStrokeWidth(1.5);
    if (graticule) canvas.drawPath(graticule, fine);
    const glow = filled(BLUE);
    glow.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, 7, true));
    if (done) canvas.drawPath(done, glow);
    for (const dot of dots) {
      if (dot.item.status !== 'done') continue;
      const { x, y } = spot(dot, MASK_WIDTH);
      canvas.drawCircle(x, y, island * 1.6, glow);
    }
  });

  for (const path of [land, done, next, borders, graticule]) path?.dispose();
  if (!masks || !lines) {
    masks?.dispose();
    lines?.dispose();
    return null;
  }
  return { masks, lines };
}

/** The selected country alone, re-drawn each time the selection changes. */
export function drawChosen(
  world: World,
  regions: ReadonlyMap<string, ItemView>,
  dots: readonly Place[],
  selectedId: string | null,
): SkImage | null {
  const outlines = textureOutlines(world, CHOSEN_WIDTH);
  let d = '';
  if (selectedId) {
    for (const shape of world.shapes) {
      if (shape.iso2 && regions.get(shape.iso2)?.id === selectedId) d += outlines.shapes.get(shape.key) ?? '';
    }
  }
  const path = pathOf(d);
  const chosen = picture(CHOSEN_WIDTH, (canvas) => {
    const red = filled(RED);
    if (path) canvas.drawPath(path, red);
    const dot = selectedId ? dots.find((place) => place.item.id === selectedId) : undefined;
    if (dot) {
      const { x, y } = spot(dot, CHOSEN_WIDTH);
      canvas.drawCircle(x, y, CHOSEN_WIDTH / 400, red);
    }
  });
  path?.dispose();
  return chosen;
}
