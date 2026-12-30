import {
  BlendMode,
  BlurStyle,
  PaintStyle,
  Skia,
  StrokeCap,
  TileMode,
  type SkCanvas,
} from '@shopify/react-native-skia';

import { densityOf, grainShader, ownGrain, roomyTile } from '../../shared/noiseTile';
import { sheetOf, type Sheet, type SheetOptions } from '../../shared/sheets';

export type { Sheet };

/** A sheet of this form's own: see `shared/sheets.ts`. */
export const drawSheet = (key: string, w: number, h: number, draw: (canvas: SkCanvas) => void, options?: SheetOptions): Sheet =>
  sheetOf(`date-due-slip/${key}`, w, h, draw, options);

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

export function blurred(colour: string, alpha: number, sigma: number, stroke?: number) {
  const paint = paintOf(colour, alpha, stroke);
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
  return paint;
}

export const pathOf = (d: string) => Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();

export function linear(colours: string[], x0: number, y0: number, x1: number, y1: number, stops?: number[]) {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: x0, y: y0 },
      { x: x1, y: y1 },
      colours.map((one) => Skia.Color(one)),
      stops ?? null,
      TileMode.Clamp,
    ),
  );
  return paint;
}

/** A soft round patch: a stain, the light on a page. */
export function radial(canvas: SkCanvas, x: number, y: number, rx: number, ry: number, colours: string[], stops: number[]) {
  const paint = Skia.Paint();
  paint.setShader(
    Skia.Shader.MakeRadialGradient({ x: 0, y: 0 }, 1, colours.map((one) => Skia.Color(one)), stops, TileMode.Clamp),
  );
  canvas.save();
  canvas.translate(x, y);
  canvas.scale(rx, ry);
  canvas.drawCircle(0, 0, 1, paint);
  canvas.restore();
}

/**
 * Fractal noise in one colour whose alpha is the noise itself, stretched:
 * `gain` is how hard the edge between specks is, `level` how much is covered.
 * `once` for a small thing there are few of, which is not worth a tile.
 */
export function specks(
  canvas: SkCanvas,
  colour: string,
  freqX: number,
  freqY: number,
  { gain = 1.6, level = -0.5, octaves = 3, seed = 3, mode = BlendMode.SrcOver, once = false } = {},
) {
  const paint = Skia.Paint();
  const [r, g, b] = Skia.Color(colour);
  const kind = { freqX, freqY, octaves, seed };
  const density = densityOf(canvas);
  paint.setShader(once ? ownGrain(kind) : grainShader({ ...kind, tile: roomyTile(kind, density) }, density));
  paint.setColorFilter(
    Skia.ColorFilter.MakeMatrix([0, 0, 0, 0, r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, gain, 0, 0, 0, level]),
  );
  paint.setBlendMode(mode);
  return paint;
}
