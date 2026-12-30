import { BlurStyle, FilterMode, MipmapMode, PaintStyle, Skia, StrokeCap, TileMode, type SkCanvas, type SkImage, type SkPath } from '@shopify/react-native-skia';

import { densityOf } from '../../shared/noiseTile';
import { sheetOf, type Sheet, type SheetOptions } from '../../shared/sheets';

export type { Sheet };

/**
 * Pictures are kept on the device under their names for days: put this up by one
 * whenever a drawing changes without its name doing so.
 */
const EDITION = 7;

/** A sheet of this clubhouse's own: see `shared/sheets.ts`. */
export const drawSheet = (name: string, w: number, h: number, draw: (canvas: SkCanvas) => void, options?: SheetOptions): Sheet =>
  sheetOf(`scarf-rail/${EDITION}/${name}`, w, h, draw, options);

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

export function blurred(colour: string, alpha: number, sigma: number) {
  const paint = paintOf(colour, alpha);
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true));
  return paint;
}

/**
 * Everything smooth about a sheet, painted once at a pixel to the point and laid
 * as one picture: on a phone each layer that covers the sheet costs as much as
 * the next, however little there is in it, and in nothing this soft can the
 * difference be seen. What has an edge or a grain goes over it at full size.
 */
export function underpaint(canvas: SkCanvas, w: number, h: number, draw: (small: SkCanvas) => void) {
  const [wide, tall] = [Math.ceil(w), Math.ceil(h)];
  const surface = Skia.Surface.Make(wide, tall);
  if (!surface) return draw(canvas);
  try {
    draw(surface.getCanvas());
    surface.flush();
    const all = box(0, 0, wide, tall);
    canvas.drawImageRectOptions(surface.makeImageSnapshot(), all, all, FilterMode.Linear, MipmapMode.None, null);
  } finally {
    surface.dispose();
  }
}

/** A gradient from one point to another. */
export function ramp(from: [number, number], to: [number, number], colours: string[], at: number[]) {
  const paint = paintOf('#000000');
  paint.setShader(Skia.Shader.MakeLinearGradient({ x: from[0], y: from[1] }, { x: to[0], y: to[1] }, colours.map((one) => Skia.Color(one)), at, TileMode.Clamp));
  return paint;
}

export function glow(x: number, y: number, r: number, colours: string[], at: number[]) {
  const paint = paintOf('#000000');
  paint.setShader(Skia.Shader.MakeRadialGradient({ x, y }, r, colours.map((one) => Skia.Color(one)), at, TileMode.Clamp));
  return paint;
}

export const pathOf = (d: string): SkPath => Skia.Path.MakeFromSVGString(d) ?? Skia.Path.Make();
export const box = (x: number, y: number, w: number, h: number) => Skia.XYWHRect(x, y, w, h);
export const round = (x: number, y: number, w: number, h: number, r: number) => Skia.RRectXY(box(x, y, w, h), r, r);

/** How a grain is worked into what is under it. */
type Blend = 'soft' | 'overlay' | 'multiply';
export interface Grain {
  /** How often it changes, across and down, per point. */
  freq: [across: number, down: number];
  strength: number;
  octaves?: number;
  seed?: number;
  blend?: Blend;
}

/** How far full grain moves a channel, up to white and down to black. */
function reachOf(blend: Blend, b: number): [up: number, down: number] {
  if (blend === 'multiply') return [0, b];
  if (blend === 'overlay') return b < 0.5 ? [b, b] : [1 - b, 1 - b];
  return [(b > 0.25 ? Math.sqrt(b) : ((16 * b - 12) * b + 4) * b) - b, b * (1 - b)];
}

/** Side of a tile of fine grain, in pixels. It is too fine to be seen coming round again. */
const TILE = 256;
/** Points worked out per wave of the finest octave, at least. */
const POINTS = 6;
const KEEP = 24;
const grains = new Map<string, SkImage>();

/** Along one side: how many pixels to a point worked out, and how many points. */
function gridOf(freq: number, octaves: number, size: number): { step: number; count: number } {
  const most = 1 / (freq * 2 ** (octaves - 1) * POINTS);
  const step = most >= 2 ? Math.min(16, Math.floor(most)) : 1;
  // Smooth enough to be filled in between: then all of it, so that no blotch comes round twice.
  return step > 1 ? { step, count: Math.ceil(size / step) } : { step, count: Math.min(TILE, Math.ceil(size)) };
}

/**
 * Grain over whatever is clipped, on something `on` coloured, or near it.
 *
 * Noise put through a filter and a blend mode is by far the dearest thing to ask
 * of a sheet when no graphics card is painting it, as on a phone, and asked for
 * over the whole of one it is most of what the sheet costs. So it is asked for
 * once, over a tile or at a few points, and what the blend would do to `on` is
 * kept as a see-through picture of its own: laying that down is next to nothing.
 */
export function grain(canvas: SkCanvas, w: number, h: number, on: string, { freq, strength, octaves = 2, seed = 3, blend = 'soft' }: Grain) {
  const density = densityOf(canvas);
  const [x, y] = [gridOf(freq[0] / density, octaves, w * density), gridOf(freq[1] / density, octaves, h * density)];
  const key = [on, blend, ...freq, strength, octaves, seed, x.step, x.count, y.step, y.count, density.toFixed(2)].join('/');
  let image = grains.get(key);
  if (!image) {
    const made = bake(on, blend, strength, Skia.Shader.MakeFractalNoise((freq[0] / density) * x.step, (freq[1] / density) * y.step, octaves, seed, x.count, y.count), x.count, y.count);
    if (!made) return;
    image = made;
    grains.set(key, made);
    if (grains.size > KEEP) {
      const [oldest, gone] = grains.entries().next().value!;
      grains.delete(oldest);
      // Drawings recorded with it have a hold on it of their own.
      gone.dispose();
    }
  }
  // Laid piece by piece, not as a repeating shader: a repeat is worked out in
  // decimals for every pixel, and this in whole numbers, several times as fast.
  const [wide, tall] = [(x.count * x.step) / density, (y.count * y.step) / density];
  const filter = x.step > 1 || y.step > 1 ? FilterMode.Linear : FilterMode.Nearest;
  const all = box(0, 0, x.count, y.count);
  for (let top = 0; top < h; top += tall) {
    for (let left = 0; left < w; left += wide) canvas.drawImageRectOptions(image, all, box(left, top, wide, tall), filter, MipmapMode.None, null);
  }
}

function bake(on: string, blend: Blend, strength: number, noise: ReturnType<typeof Skia.Shader.MakeFractalNoise>, w: number, h: number): SkImage | null {
  const surface = Skia.Surface.Make(w, h);
  if (!surface) return null;
  const base = [...Skia.Color(on)].slice(0, 3);
  const moves = base.map((b) => reachOf(blend, b));
  try {
    const canvas = surface.getCanvas();
    // Lighter where the noise is high, then darker where it is low: a colour to go towards, and how far.
    ([0, 1] as const).forEach((down) => {
      const far = base.map((b, part) => moves[part][down] / Math.max(0.001, down ? b : 1 - b));
      const most = Math.max(...far);
      if (most <= 0) return;
      const [r, g, b] = base.map((from, part) => from + ((down ? -1 : 1) * moves[part][down]) / most);
      // The noise is spread about its middle, 0.5. Multiplying only ever darkens, from a little above it.
      const [slope, start] = blend === 'multiply' ? [-1.7, 1] : down ? [-3.4, 1.7] : [3.4, -1.7];
      const paint = Skia.Paint();
      paint.setShader(noise);
      paint.setColorFilter(Skia.ColorFilter.MakeMatrix([0, 0, 0, 0, r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, slope * strength * most, 0, 0, 0, start * strength * most]));
      canvas.drawRect(Skia.XYWHRect(0, 0, w, h), paint);
    });
    surface.flush();
    return surface.makeImageSnapshot();
  } finally {
    surface.dispose();
  }
}
