import {
  BlendMode, BlurStyle, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode, type SkCanvas, type SkPaint, type SkPath,
} from '@shopify/react-native-skia';

import { densityOf, grainShader, roomyTile } from '../../shared/noiseTile';

export function ink(colour: string, alpha = 1, stroke?: number): SkPaint {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(colour));
  if (alpha !== 1) paint.setAlphaf(alpha);
  if (stroke) {
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(stroke);
    paint.setStrokeCap(StrokeCap.Round);
    paint.setStrokeJoin(StrokeJoin.Round);
  }
  return paint;
}

export function soft(colour: string, alpha: number, sigma: number): SkPaint {
  const paint = ink(colour, alpha);
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
  return paint;
}

/** A gradient from one point to another. Stops run evenly unless told. */
export function wash(x0: number, y0: number, x1: number, y1: number, colours: string[], stops?: number[]): SkPaint {
  const paint = ink('#000000');
  paint.setShader(Skia.Shader.MakeLinearGradient(
    { x: x0, y: y0 }, { x: x1, y: y1 }, colours.map((one) => Skia.Color(one)), stops ?? null, TileMode.Clamp,
  ));
  return paint;
}

export function glow(x: number, y: number, r: number, colours: string[], stops?: number[]): SkPaint {
  const paint = ink('#000000');
  paint.setShader(Skia.Shader.MakeRadialGradient({ x, y }, r, colours.map((one) => Skia.Color(one)), stops ?? null, TileMode.Clamp));
  return paint;
}

export const path = (d: string): SkPath => Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();
export const box = (x: number, y: number, w: number, h: number) => Skia.XYWHRect(x, y, w, h);
export const round = (x: number, y: number, w: number, h: number, r: number) => Skia.RRectXY(box(x, y, w, h), r, r);

/**
 * The four kinds of texture in the cabinet, in changes to a pixel. There are only
 * four because each is worked out once, on a tile, and that is the dear part; the
 * next dearest is every fill with one, so anything there are many of (labels,
 * sleeves) shares one sheet of it, laid over the top (`veil.ts`).
 */
const KINDS = {
  fine: { freqX: 0.58, freqY: 0.52, octaves: 2 },
  blotch: { freqX: 0.004, freqY: 0.005, octaves: 2 },
  along: { freqX: 0.0035, freqY: 0.15, octaves: 3 },
  down: { freqX: 0.15, freqY: 0.0035, octaves: 3 },
} as const;

/** One colour whose strength is noise: none of it below `floor`, `gain` times what is above. */
export function texture(
  canvas: SkCanvas, area: { x: number; y: number; w: number; h: number }, kind: keyof typeof KINDS, colour: string, gain: number, floor = 0.5,
  { seed = 3, mode = BlendMode.SrcOver }: { seed?: number; mode?: BlendMode } = {},
) {
  const [r, g, b] = Skia.Color(colour);
  const density = densityOf(canvas);
  const { freqX, freqY, octaves } = KINDS[kind];
  const wanted = { freqX: freqX * density, freqY: freqY * density, octaves, seed };
  const paint = Skia.Paint();
  paint.setShader(grainShader({ ...wanted, tile: roomyTile(wanted, density) }, density));
  paint.setColorFilter(Skia.ColorFilter.MakeMatrix([0, 0, 0, 0, r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, gain, 0, 0, 0, -floor * gain]));
  paint.setBlendMode(mode);
  canvas.drawRect(box(area.x, area.y, area.w, area.h), paint);
}
