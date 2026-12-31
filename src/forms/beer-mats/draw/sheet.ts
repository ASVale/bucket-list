import { BlendMode, PaintStyle, Skia, StrokeCap, type SkCanvas, type SkPath } from '@shopify/react-native-skia';

import { densityOf, grainShader, roomyTile } from '../../shared/noiseTile';
import { knownSheet as known, sheetOf, type Sheet, type SheetOptions, type StandIn } from '../../shared/sheets';

export type { Sheet, StandIn };

/** The number goes up when a drawing changes: painted ones are kept on the device by name. */
const named = (name: string) => `beer-mats/3/${name}`;

/** A sheet of this bar's own: see `shared/sheets.ts`. */
export const drawSheet = (name: string, w: number, h: number, draw: (canvas: SkCanvas) => void, options?: SheetOptions): Sheet =>
  sheetOf(named(name), w, h, draw, options);

/** One that has been asked for before. */
export const knownSheet = (name: string, density?: number): Sheet | undefined => known(named(name), density);

export function paintOf(colour: string, alpha = 1, stroke?: number) {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(colour));
  // Multiplies, so an rgba() colour keeps its own alpha.
  paint.setAlphaf(paint.getColor()[3] * alpha);
  if (stroke) {
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(stroke);
    paint.setStrokeCap(StrokeCap.Round);
  }
  return paint;
}

export function pathOf(d: string): SkPath {
  return Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();
}

/** The wear pattern is worked out at this many pixels to a point... */
const WEAR = 2.5;
/** ...on mats up to this large. On larger ones it is larger. */
const WEAR_SIZE = 118;

/** Print grain and blotches for the coloured mats, each from a corner of its own. */
export function wearDown(canvas: SkCanvas, size: number, random: () => number) {
  const paint = paintOf('#000000', 0.5);
  paint.setBlendMode(BlendMode.SoftLight);
  const across = WEAR * Math.min(1, WEAR_SIZE / size);
  const seed = Math.floor(random() * 512);
  const blotch = Math.floor(random() * 512);
  const all = Skia.XYWHRect(0, 0, size, size);
  canvas.saveLayer(paint, all);
  canvas.drawRect(all, paintOf('#808080'));
  noise(canvas, size, size, 0.28 * across, 0.32 * across, 0.62, { seed, lightness: -0.16, mode: BlendMode.SrcOver });
  noise(canvas, size, size, 0.012 * across, 0.016 * across, 0.38, { octaves: 2, seed: blotch, lightness: -0.16, mode: BlendMode.SrcOver });
  canvas.restore();
}

/**
 * Grain comes in these sizes only (waves to a pixel), so that a few tiles do for
 * the whole bar: making a tile costs more than most things painted with it.
 */
const GRAINS = [0.0047, 0.011, 0.02, 0.05, 0.085, 0.14, 0.23, 0.34, 0.6] as const;
const nearest = (freq: number) => GRAINS.reduce((best, one) => (Math.abs(Math.log(one / freq)) < Math.abs(Math.log(best / freq)) ? one : best));

/** Grey noise over whatever is clipped. Strength goes in the matrix. */
export function noise(
  canvas: SkCanvas,
  w: number,
  h: number,
  freqX: number,
  freqY: number,
  strength: number,
  {
    octaves = 3,
    seed = 3,
    mode = BlendMode.SoftLight,
    lightness = 0,
  }: { octaves?: number; seed?: number; mode?: BlendMode; lightness?: number } = {},
) {
  const paint = Skia.Paint();
  const density = densityOf(canvas);
  const [x, y] = [nearest(freqX / density), nearest(freqY / density)];
  // A third octave this fine would be smaller than a pixel.
  const kind = { freqX: x * density, freqY: y * density, octaves: Math.max(x, y) >= 0.3 ? 2 : octaves, seed };
  // Fine grain is the same all over: a small tile of it does. Blotches would be seen coming round again.
  const roomy = roomyTile(kind, density);
  const tile = { w: x >= 0.05 ? 256 : roomy.w, h: y >= 0.05 ? 256 : roomy.h };
  paint.setShader(grainShader({ ...kind, tile }, density));
  const grey = [1.7, 0, 0, 0, -0.35 + lightness];
  paint.setColorFilter(
    Skia.ColorFilter.MakeMatrix([...grey, ...grey, ...grey, 0, 0, 0, 0, strength]),
  );
  paint.setBlendMode(mode);
  canvas.drawRect(Skia.XYWHRect(-4, -4, w + 8, h + 8), paint);
}
