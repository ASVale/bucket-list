import {
  BlendMode, BlurStyle, ClipOp, PaintStyle, Skia, StrokeCap, StrokeJoin, TileMode,
  type SkCanvas, type SkPaint, type SkPath,
} from '@shopify/react-native-skia';

import { grainShader } from '../../shared/noiseTile';
import { sheetOf, type Sheet, type SheetOptions } from '../../shared/sheets';
import { randomFrom } from '../seed';

export type { Sheet };

/**
 * A sheet of this form's own: see `shared/sheets.ts`. The number goes up whenever
 * the drawing changes, or the old one would be shown for as long as it is kept.
 */
export const drawSheet = (key: string, w: number, h: number, draw: (canvas: SkCanvas) => void, options?: SheetOptions): Sheet =>
  sheetOf(`parcel-pile/7/${key}`, w, h, draw, options);

export function paintOf(colour: string, alpha = 1, stroke?: number): SkPaint {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(colour));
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

type Point = [x: number, y: number];

export function gradient(from: Point, to: Point, colours: readonly string[], at?: readonly number[]): SkPaint {
  const paint = paintOf('#000000');
  paint.setShader(
    Skia.Shader.MakeLinearGradient(
      { x: from[0], y: from[1] }, { x: to[0], y: to[1] }, colours.map((c) => Skia.Color(c)), at ? [...at] : null, TileMode.Clamp,
    ),
  );
  return paint;
}

export function glow(at: Point, radius: number, colours: readonly string[], stops?: readonly number[]): SkPaint {
  const paint = paintOf('#000000');
  paint.setShader(
    Skia.Shader.MakeRadialGradient({ x: at[0], y: at[1] }, radius, colours.map((c) => Skia.Color(c)), stops ? [...stops] : null, TileMode.Clamp),
  );
  return paint;
}

export const pathOf = (d: string): SkPath => Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();
export const rect = (x: number, y: number, w: number, h: number) => Skia.XYWHRect(x, y, w, h);

export function clipped(canvas: SkCanvas, shape: SkPath, draw: () => void) {
  canvas.save();
  canvas.clipPath(shape, ClipOp.Intersect, true);
  draw();
  canvas.restore();
}

/** The shadow a shape throws down and to the right, as everything in the cupboard does. */
export function cast(canvas: SkCanvas, shape: SkPath, dx: number, dy: number, sigma: number, alpha: number) {
  canvas.save();
  canvas.translate(dx, dy);
  canvas.drawPath(shape, blurred(paintOf('#0D1713', alpha), sigma));
  canvas.restore();
}

/** Leaves out what will always have something lying over it: the paper there would be dear, and never seen. */
export function uncovered(canvas: SkCanvas, covered: SkPath, draw: () => void) {
  canvas.save();
  canvas.clipPath(covered, ClipOp.Difference, false);
  draw();
  canvas.restore();
}

/**
 * All the grain there is in the cupboard. Each is one tile to be made, and a
 * tile costs as much as a parcel, so everything is drawn with these six, at
 * whatever `size` suits it.
 */
const GRAINS = {
  /** Brown paper. */
  fibre: { freqX: 0.3, freqY: 0.3, octaves: 3 },
  /** Card and wrapping paper. */
  tooth: { freqX: 0.17, freqY: 0.17, octaves: 3 },
  /** Where it has been handled. */
  blotch: { freqX: 0.016, freqY: 0.022, octaves: 2 },
  wood: { freqX: 0.002, freqY: 0.065, octaves: 3 },
  /** Fine lines along something: wood again, and the ribs of brown paper. */
  streak: { freqX: 0.01, freqY: 0.45, octaves: 2 },
  brush: { freqX: 0.3, freqY: 0.006, octaves: 2 },
} as const;

/** The same from something as good as square, `round` at its corners: Skia blurs those many times sooner than a shape. */
export function castSquare(canvas: SkCanvas, w: number, h: number, round: number, dx: number, dy: number, sigma: number, alpha: number) {
  canvas.drawRRect(Skia.RRectXY(rect(dx, dy, w, h), round, round), blurred(paintOf('#0D1713', alpha), sigma));
}

export interface GrainOptions {
  seed?: number;
  mode?: BlendMode;
  contrast?: number;
}

/** Grey noise over whatever is clipped, `size` points of its tile to a unit: the larger, the finer. */
export function grain(
  canvas: SkCanvas, w: number, h: number, kind: keyof typeof GRAINS, size: number, strength: number,
  { seed = 3, mode = BlendMode.SoftLight, contrast = 1.8 }: GrainOptions = {},
) {
  const paint = Skia.Paint();
  paint.setShader(grainShader({ freqX: GRAINS[kind].freqX * size, freqY: GRAINS[kind].freqY * size, octaves: GRAINS[kind].octaves, seed }, size));
  const grey = [contrast, 0, 0, 0, 0.5 - contrast / 2];
  // The strength goes in the matrix: a colour filter overrides a paint's alpha.
  paint.setColorFilter(Skia.ColorFilter.MakeMatrix([...grey, ...grey, ...grey, 0, 0, 0, 0, strength]));
  paint.setBlendMode(mode);
  canvas.drawRect(rect(-6, -6, w + 12, h + 12), paint);
}

const f = (n: number) => n.toFixed(2);

/**
 * A box somebody packed: four sides that are not quite straight, meeting at
 * corners that have been knocked. `bulge` is how far a side may stand out.
 */
export function packed(w: number, h: number, seed: number, bulge = 0.9, corner = 2.2): string {
  const random = randomFrom(seed);
  const off = () => (random() - 0.5) * 2 * bulge;
  const nick = () => corner * (0.55 + random() * 0.9);
  const [a, b, c, d] = [nick(), nick(), nick(), nick()];
  return (
    `M${f(a)} ${f(off() * 0.3)}` +
    `C${f(w * 0.33)} ${f(off())} ${f(w * 0.66)} ${f(off())} ${f(w - b)} ${f(off() * 0.3)}` +
    `Q${f(w - b * 0.12)} ${f(b * 0.1)} ${f(w)} ${f(b)}` +
    `C${f(w + off() * 0.7)} ${f(h * 0.35)} ${f(w + off() * 0.7)} ${f(h * 0.7)} ${f(w)} ${f(h - c)}` +
    `Q${f(w - c * 0.1)} ${f(h - c * 0.08)} ${f(w - c)} ${f(h)}` +
    `C${f(w * 0.66)} ${f(h + off() * 0.4)} ${f(w * 0.33)} ${f(h + off() * 0.4)} ${f(d)} ${f(h)}` +
    `Q${f(d * 0.1)} ${f(h - d * 0.1)} 0 ${f(h - d)}` +
    `C${f(off() * 0.7)} ${f(h * 0.7)} ${f(off() * 0.7)} ${f(h * 0.35)} 0 ${f(a)}` +
    `Q${f(a * 0.1)} ${f(a * 0.1)} ${f(a)} 0Z`
  );
}

/** A crease in paper: a ridge that catches the light and the shade under it. */
export function crease(canvas: SkCanvas, d: string, strength = 1) {
  const line = pathOf(d);
  canvas.drawPath(line, paintOf('#3A2208', 0.26 * strength, 0.9));
  canvas.save();
  canvas.translate(0.7, 0.9);
  canvas.drawPath(line, paintOf('#FFF3D6', 0.4 * strength, 0.8));
  canvas.restore();
}

/** Two-ply twine along a path: a dark core, the pale of it, and the twist. */
export function twine(canvas: SkCanvas, d: string, width = 2.4) {
  const line = pathOf(d);
  canvas.save();
  canvas.translate(0.9, 1.5);
  canvas.drawPath(line, blurred(paintOf('#1E0F02', 0.5, width), 1));
  canvas.restore();
  canvas.drawPath(line, paintOf('#7A6238', 1, width + 0.7));
  canvas.drawPath(line, paintOf('#EADCB8', 1, width));
  const twist = paintOf('#9A7F4C', 0.9, width);
  twist.setStrokeCap(StrokeCap.Butt);
  twist.setPathEffect(Skia.PathEffect.MakeDash([0.8, 2.1], 0));
  canvas.drawPath(line, twist);
}
