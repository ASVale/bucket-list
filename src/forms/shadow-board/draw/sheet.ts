import {
  BlendMode,
  BlurStyle,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
  type SkCanvas,
  type SkPaint,
  type SkPath,
} from '@shopify/react-native-skia';

import { densityOf, grainShader, ownGrain, stepFor, type Grain } from '../../shared/noiseTile';
import { sheetOf, type Sheet, type SheetOptions } from '../../shared/sheets';

export type { Sheet };

/** A sheet of this form's own: see `shared/sheets.ts`. The number goes up when the drawing changes: painted ones are kept on the device by name. */
export const drawSheet = (key: string, w: number, h: number, draw: (canvas: SkCanvas) => void, options?: SheetOptions): Sheet =>
  sheetOf(`shadow-board/3/${key}`, w, h, draw, options);

export function paintOf(colour: string, alpha = 1, stroke?: number): SkPaint {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(colour));
  // Multiplies, so an rgba() colour keeps its own alpha.
  paint.setAlphaf(paint.getColor()[3] * alpha);
  if (stroke) {
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(stroke);
    paint.setStrokeCap(StrokeCap.Round);
    paint.setStrokeJoin(StrokeJoin.Round);
  }
  return paint;
}

export function blurred(paint: SkPaint, sigma: number): SkPaint {
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
  return paint;
}

export function gradient(
  from: { x: number; y: number },
  to: { x: number; y: number },
  colours: readonly string[],
  at?: readonly number[],
): SkPaint {
  const paint = paintOf('#000000');
  paint.setShader(
    Skia.Shader.MakeLinearGradient(from, to, colours.map((c) => Skia.Color(c)), at ? [...at] : null, TileMode.Clamp),
  );
  return paint;
}

export function glow(
  at: { x: number; y: number },
  radius: number,
  colours: readonly string[],
  stops?: readonly number[],
): SkPaint {
  const paint = paintOf('#000000');
  paint.setShader(
    Skia.Shader.MakeRadialGradient(at, radius, colours.map((c) => Skia.Color(c)), stops ? [...stops] : null, TileMode.Clamp),
  );
  return paint;
}

export const pathOf = (d: string): SkPath => Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();

export interface NoiseOptions {
  octaves?: number;
  seed?: number;
  mode?: BlendMode;
  /** Pushes the noise lighter or darker, -1 to 1. */
  lightness?: number;
  /** How far apart its lights and darks are. */
  contrast?: number;
  /** Repeat exactly after this many pixels, for something laid end to end. */
  tile?: Grain['tile'];
  /** Drawn on one thing after another, so worth a tile however small they are. */
  often?: boolean;
}

/**
 * Grain comes in these sizes only (waves to a pixel), so that a few tiles do for
 * the whole workshop: making a tile costs more than most things painted with it.
 */
const GRAINS = [0.004, 0.0065, 0.011, 0.018, 0.03, 0.053, 0.085, 0.14, 0.23, 0.38] as const;
const nearest = (freq: number) => GRAINS.reduce((best, one) => (Math.abs(Math.log(one / freq)) < Math.abs(Math.log(best / freq)) ? one : best));
/** Fine grain is the same all over: a small tile of it does. Blotches would be seen coming round again. */
const across = (freq: number) => (freq >= 0.05 ? 256 : 512);

/** From a tile, or worked out on the spot for something small that there are few of. */
function grain(canvas: SkCanvas, w: number, h: number, kind: Grain, often: boolean) {
  const density = densityOf(canvas);
  if (kind.tile) return grainShader(kind, density);
  const [x, y] = [nearest(kind.freqX / density), nearest(kind.freqY / density)];
  const tile = { w: across(x), h: across(y) };
  const points = (tile.w / stepFor(x, kind.octaves, tile.w)) * (tile.h / stepFor(y, kind.octaves, tile.h));
  if (!often && points > w * h * density * density * 2) return ownGrain(kind);
  return grainShader({ ...kind, freqX: x * density, freqY: y * density, tile }, density);
}

/** Grey noise over whatever is clipped. */
export function noise(
  canvas: SkCanvas,
  w: number,
  h: number,
  freqX: number,
  freqY: number,
  strength: number,
  { octaves = 2, seed = 3, mode = BlendMode.SoftLight, lightness = 0, contrast = 1.7, tile, often = false }: NoiseOptions = {},
) {
  const paint = Skia.Paint();
  paint.setShader(grain(canvas, w, h, { freqX, freqY, octaves, seed, tile }, often));
  const grey = [contrast, 0, 0, 0, 0.5 - contrast / 2 + lightness];
  // The strength goes in the matrix: a colour filter overrides a paint's alpha.
  paint.setColorFilter(Skia.ColorFilter.MakeMatrix([...grey, ...grey, ...grey, 0, 0, 0, 0, strength]));
  paint.setBlendMode(mode);
  canvas.drawRect(Skia.XYWHRect(-6, -6, w + 12, h + 12), paint);
}

/** Rubs flecks out of what has just been painted, as years of use would. */
export function wear(canvas: SkCanvas, w: number, h: number, amount: number, seed: number, frequency = 0.16, often = false) {
  const paint = Skia.Paint();
  paint.setShader(grain(canvas, w, h, { freqX: frequency, freqY: frequency * 0.8, octaves: 3, seed }, often));
  // Only the peaks of the noise become alpha.
  paint.setColorFilter(
    Skia.ColorFilter.MakeMatrix([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9, 0, 0, 0, -6.6 + amount]),
  );
  paint.setBlendMode(BlendMode.DstOut);
  canvas.drawRect(Skia.XYWHRect(-8, -8, w + 16, h + 16), paint);
}
