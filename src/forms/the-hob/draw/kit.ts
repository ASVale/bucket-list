import {
  BlendMode, BlurStyle, ClipOp, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode, type SkCanvas, type SkPaint, type SkPath,
} from '@shopify/react-native-skia';

import { densityOf, grainShader } from '../../shared/noiseTile';
import { sheetOf, type Sheet, type SheetOptions } from '../../shared/sheets';

export type { Sheet };
export type Random = () => number;

/** Goes up when the drawing changes, as sheets are kept on the device under their names. */
const EDITION = 3;
/** A sheet of this kitchen's own: see `shared/sheets.ts`. */
export const drawSheet = (name: string, w: number, h: number, draw: (canvas: SkCanvas) => void, options?: SheetOptions): Sheet =>
  sheetOf(`the-hob/${EDITION}/${name}`, w, h, draw, options);

export const rect = (x: number, y: number, w: number, h: number) => Skia.XYWHRect(x, y, w, h);
export const pathOf = (d: string): SkPath => Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();

export function ink(colour: string, alpha = 1, stroke?: number): SkPaint {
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

/** Out of focus: shadows and glows. */
export function soft(colour: string, alpha: number, sigma: number, stroke?: number): SkPaint {
  const paint = ink(colour, alpha, stroke);
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
  return paint;
}

/**
 * A shadow under something small. Below about a pixel nobody can tell a soft
 * edge from a plain one, and a pan of food has a hundred of them: each soft one
 * is worked out by the processor, even where the graphics card does the rest.
 */
export const under = (colour: string, alpha: number, sigma: number, stroke?: number): SkPaint =>
  sigma > 0.45 ? soft(colour, alpha, sigma, stroke) : ink(colour, alpha * 0.8, stroke);

const colours = (list: string[]) => list.map((one) => Skia.Color(one));

/** Round, and lit from the top left. */
export function ball(x: number, y: number, r: number, list: string[], stops: number[], off = 0.34, stroke?: number): SkPaint {
  const paint = ink('#000', 1, stroke);
  paint.setShader(Skia.Shader.MakeRadialGradient({ x: x - r * off, y: y - r * off }, r * (1 + off), colours(list), stops, TileMode.Clamp));
  return paint;
}

export function wash(x0: number, y0: number, x1: number, y1: number, list: string[], stops?: number[], stroke?: number): SkPaint {
  const paint = ink('#000', 1, stroke);
  const at = stops ?? list.map((_, i) => i / (list.length - 1));
  paint.setShader(Skia.Shader.MakeLinearGradient({ x: x0, y: y0 }, { x: x1, y: y1 }, colours(list), at, TileMode.Clamp));
  return paint;
}

/** Metal turned on a lathe: the light runs out from the middle in fans. */
export function spun(x: number, y: number, light: string, mid: string, dark: string): SkPaint {
  const paint = ink('#000');
  const fan = [mid, dark, mid, light, light, mid, dark, dark, mid, light, mid, dark, mid];
  paint.setShader(Skia.Shader.MakeSweepGradient(x, y, colours(fan), [0, 0.08, 0.17, 0.24, 0.27, 0.36, 0.46, 0.55, 0.64, 0.75, 0.83, 0.93, 1], TileMode.Clamp));
  return paint;
}

/**
 * Every grain in the kitchen is one of these, so that five tiles are made and not
 * fourteen. Waves to a pixel, not to a point: the same tile does for any density.
 */
const GRAINS = {
  /** Grit: cast iron, paper, powder. */
  fine: { freqX: 0.34, freqY: 0.34, octaves: 2, tile: { w: 256, h: 256 } },
  /** Blotches: sauce, steam. */
  cloud: { freqX: 0.036, freqY: 0.036, octaves: 3, tile: { w: 256, h: 256 } },
  /** Close lines across: planed wood, masking tape. */
  streak: { freqX: 0.016, freqY: 0.4, octaves: 2, tile: { w: 512, h: 256 } },
  /** The figure of a board, running across. */
  board: { freqX: 0.005, freqY: 0.08, octaves: 3, tile: { w: 512, h: 256 } },
  /** Wood on end. */
  stave: { freqX: 0.1, freqY: 0.0085, octaves: 3, tile: { w: 512, h: 128 } },
} as const;

/** Grain over whatever is clipped. */
export function grain(
  canvas: SkCanvas, kind: keyof typeof GRAINS, x: number, y: number, w: number, h: number, strength: number,
  { seed = 3, mode = BlendMode.SoftLight, lift = 0, long = 1, turned, only }: {
    seed?: number; mode?: BlendMode; lift?: number;
    /** Drawn out this many times along its length. */
    long?: number;
    /** Lines that run across run down instead. */
    turned?: boolean;
    /** Nowhere but on this. Costs what that covers, and not the whole box. */
    only?: SkPath;
  } = {},
) {
  const { freqX, freqY, octaves, tile } = GRAINS[kind];
  const density = densityOf(canvas);
  const paint = Skia.Paint();
  paint.setShader(grainShader({ freqX: freqX * density, freqY: freqY * density, octaves, seed, tile }, density));
  const grey = [2.2, 0, 0, 0, -0.6 + lift];
  paint.setColorFilter(Skia.ColorFilter.MakeMatrix([...grey, ...grey, ...grey, 0, 0, 0, 0, strength]));
  paint.setBlendMode(mode);
  // Edges as they were on the page, whatever is done to the grain between them.
  paint.setAntiAlias(false);
  canvas.save();
  if (turned) canvas.rotate(90, 0, 0);
  const [gx, gy, gw, gh] = turned ? [y, -x - w, h, w] : [x, y, w, h];
  const [across, down] = kind === 'stave' ? [1, long] : [long, 1];
  canvas.scale(across, down);
  if (only) canvas.drawPath(only, paint);
  else canvas.drawRect(rect(gx / across, gy / down, gw / across, gh / down), paint);
  canvas.restore();
}

export function inside(canvas: SkCanvas, path: SkPath, draw: () => void) {
  canvas.save();
  canvas.clipPath(path, ClipOp.Intersect, true);
  draw();
  canvas.restore();
}

export const circle = (x: number, y: number, r: number): SkPath => Skia.PathBuilder.Make().addCircle(x, y, r).build();

export const at = (angle: number, r: number): [number, number] => {
  const turn = (angle * Math.PI) / 180;
  return [Math.cos(turn) * r, Math.sin(turn) * r];
};

/** A closed line through points round a middle, never quite a circle. */
export function blob(x: number, y: number, r: number, random: Random, rough = 0.16, points = 9): SkPath {
  const ring = Array.from({ length: points }, (_, i) => {
    const [dx, dy] = at((i * 360) / points, r * (1 - rough + random() * rough * 2));
    return [x + dx, y + dy] as const;
  });
  const mid = (a: readonly [number, number], b: readonly [number, number]) => `${((a[0] + b[0]) / 2).toFixed(2)} ${((a[1] + b[1]) / 2).toFixed(2)}`;
  const start = mid(ring[points - 1], ring[0]);
  return pathOf(`M${start}${ring.map((one, i) => `Q${one[0].toFixed(2)} ${one[1].toFixed(2)} ${mid(one, ring[(i + 1) % points])}`).join('')}Z`);
}

/** Places over a round, evenly but not in rows. */
export function scatter(count: number, r: number, random: Random): [number, number][] {
  const from = random() * 360;
  return Array.from({ length: count }, (_, i) => {
    const [x, y] = at(from + i * 137.5 + (random() - 0.5) * 34, r * Math.sqrt((i + 0.5) / count) * (0.9 + random() * 0.16));
    return [x, y];
  });
}
