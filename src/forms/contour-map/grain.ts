import { AlphaType, ColorType, Skia, type SkImage } from '@shopify/react-native-skia';

/**
 * Two small tiles whose edges meet, made once and kept: the sheet's own paper,
 * and how unevenly paint takes to it. 256 square, so a few milliseconds.
 */
export const TILE = 256;

const hash = (n: number) => {
  let h = Math.imul(n ^ (n >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Smooth noise that repeats every TILE: `cell` must divide it. */
function layer(cell: number, seed: number): Float32Array {
  const across = TILE / cell;
  const knots = Float32Array.from({ length: across * across }, (_, i) => hash(i + seed * 7919));
  const out = new Float32Array(TILE * TILE);
  for (let y = 0; y < TILE; y++) {
    const gy = Math.floor(y / cell);
    let fy = y / cell - gy;
    fy = fy * fy * (3 - 2 * fy);
    const [top, low] = [gy * across, ((gy + 1) % across) * across];
    for (let x = 0; x < TILE; x++) {
      const gx = Math.floor(x / cell);
      let fx = x / cell - gx;
      fx = fx * fx * (3 - 2 * fx);
      const next = (gx + 1) % across;
      const a = knots[top + gx] * (1 - fx) + knots[top + next] * fx;
      const b = knots[low + gx] * (1 - fx) + knots[low + next] * fx;
      out[y * TILE + x] = a * (1 - fy) + b * fy;
    }
  }
  return out;
}

function image(paint: (bytes: Uint8Array, at: number, i: number) => void): SkImage | null {
  const bytes = new Uint8Array(TILE * TILE * 4);
  for (let i = 0; i < TILE * TILE; i++) paint(bytes, i * 4, i);
  const data = Skia.Data.fromBytes(bytes);
  return Skia.Image.MakeImage({ width: TILE, height: TILE, alphaType: AlphaType.Premul, colorType: ColorType.RGBA_8888 }, data, TILE * 4);
}

let paper: SkImage | null = null;
/** Brown specks and threads on nothing, to lie over everything printed. */
export function paperTile(): SkImage | null {
  if (paper) return paper;
  const [cloud, fine, speck] = [layer(32, 1), layer(2, 2), layer(1, 3)];
  // Threads: a few short bent hairs, pressed in when the sheet was made.
  const threads = new Float32Array(TILE * TILE);
  for (let n = 0; n < 34; n++) {
    let [x, y] = [hash(n * 5 + 1) * TILE, hash(n * 5 + 2) * TILE];
    let way = hash(n * 5 + 3) * Math.PI * 2;
    const long = 7 + hash(n * 5 + 4) * 16;
    for (let step = 0; step < long; step++) {
      threads[(Math.floor(y + TILE) % TILE) * TILE + (Math.floor(x + TILE) % TILE)] = 0.09 + hash(n) * 0.09;
      way += (hash(n * 99 + step) - 0.5) * 0.5;
      x += Math.cos(way);
      y += Math.sin(way);
    }
  }
  paper = image((bytes, at, i) => {
    const a = Math.min(0.3, Math.max(0, (cloud[i] - 0.35) * 0.085 + (fine[i] - 0.4) * 0.09 + (speck[i] - 0.45) * 0.075 + threads[i]));
    bytes[at] = Math.round(92 * a);
    bytes[at + 1] = Math.round(68 * a);
    bytes[at + 2] = Math.round(34 * a);
    bytes[at + 3] = Math.round(255 * a);
  });
  return paper;
}

let blot: SkImage | null = null;
/** Red: slow blotches, where a wash was wetter. Green: fine grain, where paint sits in the hollows. */
export function blotTile(): SkImage | null {
  if (blot) return blot;
  const [a, b, c, d, e] = [layer(64, 11), layer(32, 12), layer(16, 13), layer(4, 14), layer(2, 15)];
  blot = image((bytes, at, i) => {
    bytes[at] = Math.round(255 * Math.min(1, Math.max(0, (a[i] * 0.5 + b[i] * 0.32 + c[i] * 0.18 - 0.5) * 1.7 + 0.5)));
    bytes[at + 1] = Math.round(255 * (d[i] * 0.55 + e[i] * 0.45));
    bytes[at + 3] = 255;
  });
  return blot;
}
