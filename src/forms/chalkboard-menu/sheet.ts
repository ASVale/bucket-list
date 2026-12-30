import {
  BlurStyle,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  type SkCanvas,
  type SkPath,
} from '@shopify/react-native-skia';

import { densityOf, grainShader, ownGrain, roomyTile } from '../shared/noiseTile';
import { sheetOf, type Sheet, type SheetOptions } from '../shared/sheets';

export type { Sheet, SheetOptions };

/** A sheet of this board's own, for one size of it: see `shared/sheets.ts`. */
export const drawSheet = (
  name: string,
  w: number,
  h: number,
  draw: (canvas: SkCanvas) => void,
  { density = 2, ...options }: SheetOptions = {},
): Sheet => sheetOf(`chalkboard-menu/${name}/${Math.round(w)}x${Math.round(h)}`, w, h, draw, { density, ...options });

export function svg(d: string): SkPath {
  return Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();
}

/** Repeatable random numbers in 0…1. */
export function randomFrom(seed: number) {
  let state = (seed * 7919 + 104729) & 0x7fffffff;
  return () => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
}

export function paintOf(hex: string, alpha = 1, stroke?: number) {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(hex));
  paint.setAlphaf(alpha);
  if (stroke) {
    paint.setStyle(PaintStyle.Stroke);
    paint.setStrokeWidth(stroke);
    paint.setStrokeCap(StrokeCap.Round);
    paint.setStrokeJoin(StrokeJoin.Round);
  }
  return paint;
}

/** One flat colour whose strength is noise: dust, tooth, streaks. */
export function noisePaint(
  canvas: SkCanvas,
  hex: string,
  { fx, fy = fx, octaves = 2, seed = 1, gain, floor, once = false }: {
    fx: number;
    fy?: number;
    octaves?: number;
    seed?: number;
    /** Noise hovers round 0.5; below `floor` nothing shows, above it rises by `gain`. */
    gain: number;
    floor: number;
    /** For a small thing there is one of, which is not worth a tile. */
    once?: boolean;
  },
) {
  const [r, g, b] = Skia.Color(hex);
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  const kind = { freqX: fx, freqY: fy, octaves, seed };
  const density = densityOf(canvas);
  paint.setShader(once ? ownGrain(kind) : grainShader({ ...kind, tile: roomyTile(kind, density) }, density));
  paint.setColorFilter(
    Skia.ColorFilter.MakeMatrix([
      0, 0, 0, 0, r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, gain, 0, 0, 0, -floor * gain,
    ]),
  );
  return paint;
}

export function strokeWith(paint: ReturnType<typeof paintOf>, width: number) {
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(width);
  paint.setStrokeCap(StrokeCap.Round);
  paint.setStrokeJoin(StrokeJoin.Round);
  return paint;
}

export function blurred(paint: ReturnType<typeof paintOf>, sigma: number) {
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
  return paint;
}

/** A line of real chalk: a dusty halo, a broken edge and a denser middle. */
export function chalk(canvas: SkCanvas, path: SkPath, hex: string, width: number, seed = 1) {
  canvas.drawPath(path, blurred(paintOf(hex, 0.13, width * 2), width * 0.7));
  const edge = strokeWith(noisePaint(canvas, hex, { fx: 0.62, octaves: 2, seed, gain: 7, floor: 0.4 }), width);
  edge.setPathEffect(Skia.PathEffect.MakeDiscrete(2.5, width * 0.16, seed));
  canvas.drawPath(path, edge);
  canvas.drawPath(
    path,
    strokeWith(noisePaint(canvas, hex, { fx: 0.5, octaves: 2, seed: seed + 5, gain: 5, floor: 0.3 }), width * 0.6),
  );
}

/** The side of the stick rubbed over an area. */
export function chalkFill(canvas: SkCanvas, path: SkPath, hex: string, seed = 1) {
  canvas.drawPath(path, paintOf(hex, 0.82));
  canvas.drawPath(path, noisePaint(canvas, '#25332E', { fx: 0.5, fy: 0.35, seed, gain: 3.2, floor: 0.56 }));
  chalk(canvas, path, hex, 2.4, seed);
}
