import { FilterMode, MipmapMode, Skia, TileMode, type SkCanvas, type SkImage, type SkPaint, type SkShader, type SkSurface } from '@shopify/react-native-skia';

import { easelFor } from './easel';
import { costing, sheetCost } from './moments';
import { now, STEP_MS } from './turns';

/**
 * Grain for drawn sheets. Skia works fractal noise out afresh for every pixel it
 * fills, which off screen (no graphics card) is by far the dearest thing a sheet
 * can ask for. So each kind of grain is worked out once, on a tile whose edges
 * meet, and laid over whatever needs it, each seed from a corner of its own.
 *
 * The tile is made at the exact size it will be drawn, so the grain is as sharp
 * as ever. Where it is smooth one way (blotches, brushed steel, wood) it is
 * worked out at fewer points that way and filled in between.
 */
export interface Grain {
  /** How often it changes, per unit of the drawing, as `MakeFractalNoise` has it. */
  freqX: number;
  freqY: number;
  octaves: number;
  seed?: number;
  /** As Skia makes it, coloured and part see-through, not one channel of it as grey. */
  coloured?: boolean;
  /** Repeat after this many pixels, for something laid end to end. */
  tile?: { w: number; h: number };
}

/** Pixels before it repeats: more than most sheets are across, and too much to see where it is larger. */
const TILE = 512;
/** Points worked out per wave of the finest octave, at least. Fewer and it goes soft. */
const FINE = 8;
/** Plenty for the forms at one size. Only a window that keeps changing size makes more. */
const KEEP = 32;
const SEED = 7;

interface Tile {
  image: SkImage;
  /** Pixels to a point worked out, each way. */
  stepX: number;
  stepY: number;
}
const tiles = new Map<string, Tile>();

/** 1, 2, 4, 8 or 16 pixels to a point, on a tile `size` pixels across. */
export function stepFor(freq: number, octaves: number, size: number): number {
  const finest = freq * 2 ** (octaves - 1);
  let step = 1;
  while (step < 16 && size % (step * 2) === 0 && finest * step * 2 * FINE <= 1) step *= 2;
  return step;
}

/**
 * A larger tile for blotches and long streaks, the ways they are slow: on the
 * usual one only two or three would fit, and be seen again and again across a
 * screen. It takes no longer, as fewer points of it are worked out.
 */
export function roomyTile({ freqX, freqY }: Grain, density: number): { w: number; h: number } {
  const size = (freq: number) => ((freq / density) * TILE < 6 ? TILE * 4 : TILE);
  return { w: size(freqX), h: size(freqY) };
}

/** Frequencies in pixels, close enough together to be called the same. */
const round = (freq: number) => Number(freq.toPrecision(2));

/** What a tile is filled with: noise whose edges meet `across` and `down` points apart. */
export function noisePaint(freqX: number, freqY: number, octaves: number, across: number, down: number, coloured: boolean): SkPaint {
  const paint = Skia.Paint();
  paint.setShader(Skia.Shader.MakeFractalNoise(freqX, freqY, octaves, SEED, across, down));
  // It comes out coloured and part see-through: keep one channel, as grey.
  if (!coloured) paint.setColorFilter(Skia.ColorFilter.MakeMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]));
  return paint;
}

/**
 * Thrown by `grainShader` when its tile is not made yet. Whoever is drawing calls
 * `step()` until it says true, giving the page a turn in between, then draws again.
 */
export class GrainWanted extends Error {
  private surface: SkSurface | null = null;
  private y = 0;
  private rows = 32;
  /** The graphics card has been tried. */
  private tried = false;
  /** For the measuring kit (`moments.ts`). */
  private spent = 0;

  constructor(
    readonly key: string,
    private readonly freqX: number,
    private readonly freqY: number,
    private readonly octaves: number,
    private readonly w: number,
    private readonly h: number,
    private readonly coloured: boolean,
  ) {
    super('Grain not made yet');
  }

  step(): boolean {
    if (tiles.has(this.key)) return true;
    const { freqX, freqY, octaves, w, h } = this;
    const [stepX, stepY] = [stepFor(freqX, octaves, w), stepFor(freqY, octaves, h)];
    const [across, down] = [w / stepX, h / stepY];
    const inked = () => noisePaint(freqX * stepX, freqY * stepY, octaves, across, down, this.coloured);
    // Where there is a graphics card to work it out, the whole tile at once (`easel.web.ts`).
    if (!this.tried && !this.surface) {
      this.tried = true;
      const easel = easelFor(across, down);
      if (easel) {
        const paint = inked();
        const at = now();
        try {
          easel.surface.getCanvas().drawRect(Skia.XYWHRect(0, 0, across, down), paint);
          easel.surface.flush();
          const image = easel.image();
          if (image) {
            if (costing) sheetCost({ name: `grain/${this.key}`, record: 0, paint: now() - at, longest: now() - at, pack: 0, pixels: across * down, how: 'card' });
            keep(this.key, { image, stepX, stepY });
            return true;
          }
        } finally {
          paint.dispose();
          easel.surface.dispose();
        }
      }
    }
    this.surface ??= Skia.Surface.Make(across, down);
    const { surface } = this;
    if (!surface) throw new Error('No room to make grain in');
    const paint = inked();
    let over = false;
    try {
      const began = now();
      const rows = Math.min(this.rows, down - this.y);
      surface.getCanvas().drawRect(Skia.XYWHRect(0, this.y, across, rows), paint);
      surface.flush();
      this.y += rows;
      this.spent += now() - began;
      this.rows = Math.max(8, Math.floor(rows * Math.min(2, STEP_MS / Math.max(0.5, now() - began))));
      over = this.y >= down;
      if (over) {
        keep(this.key, { image: surface.makeImageSnapshot(), stepX, stepY });
        if (costing) sheetCost({ name: `grain/${this.key}`, record: 0, paint: this.spent, pack: 0, pixels: across * down, how: 'slow' });
      }
      return over;
    } catch (error) {
      over = true;
      throw error;
    } finally {
      paint.dispose();
      if (over) {
        surface.dispose();
        this.surface = null;
      }
    }
  }
}

/** Being made: two sheets that want the same one wait for the same one. */
const wanted = new Map<string, GrainWanted>();

function keep(key: string, tile: Tile) {
  tiles.set(key, tile);
  wanted.delete(key);
  if (tiles.size <= KEEP) return;
  const [oldest, { image }] = tiles.entries().next().value!;
  tiles.delete(oldest);
  // Drawings recorded with it have a hold on it of their own.
  image.dispose();
}

function tileOf(freqX: number, freqY: number, octaves: number, w: number, h: number, coloured: boolean): Tile {
  const key = [freqX, freqY, octaves, w, h, coloured].join('/');
  const known = tiles.get(key);
  if (known) return known;
  const making = wanted.get(key) ?? new GrainWanted(key, freqX, freqY, octaves, w, h, coloured);
  wanted.set(key, making);
  throw making;
}

/**
 * The grain as a shader, for a canvas scaled `density` pixels to a unit. Unless
 * asked for coloured it is grey: read its strength from red, not from alpha.
 */
export function grainShader({ freqX, freqY, octaves, seed = 0, tile, coloured = false }: Grain, density: number): SkShader {
  const { w, h } = tile ?? { w: TILE, h: TILE };
  const { image, stepX, stepY } = tileOf(round(freqX / density), round(freqY / density), octaves, w, h, coloured);
  const at = Skia.Matrix();
  at.scale(stepX / density, stepY / density);
  // Whole points, or the grain would be smeared.
  at.translate(-((seed * 137) % (w / stepX)), -((seed * 211) % (h / stepY)));
  const smooth = stepX > 1 || stepY > 1;
  return image.makeShaderOptions(
    TileMode.Repeat, TileMode.Repeat, smooth ? FilterMode.Linear : FilterMode.Nearest, MipmapMode.None, at,
  );
}

/**
 * Noise worked out on the spot, in the same grey. For something smaller than a
 * tile and not drawn over and over (a brass disc): cheaper than making the tile.
 */
export function ownGrain({ freqX, freqY, octaves, seed = 0 }: Grain): SkShader {
  return Skia.Shader.MakeFractalNoise(freqX, freqY, octaves, seed, 0, 0);
}

/** Whether a tile pays for itself on one drawing this many pixels large. */
export function worthTile({ freqX, freqY, octaves }: Grain, density: number, pixels: number): boolean {
  const points = (TILE / stepFor(freqX / density, octaves, TILE)) * (TILE / stepFor(freqY / density, octaves, TILE));
  return points < pixels;
}

/** Pixels to a unit where this canvas is drawing now. */
export function densityOf(canvas: SkCanvas): number {
  const at = canvas.getTotalMatrix().get();
  return Math.hypot(at[0], at[3]);
}
