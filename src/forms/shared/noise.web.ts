interface Noise {
  freqX: number;
  freqY: number;
  octaves: number;
  seed: number;
  /** An SVG `feColorMatrix`: twenty numbers. */
  matrix?: readonly number[];
}

const TILE = 256;
const made = new Map<string, string>();

/**
 * Fractal noise as a CSS background. SVG's `feTurbulence` is the same noise that
 * Skia's `FractalNoise` draws, and a browser has it built in: no canvas and no
 * engine. It is drawn once, on a tile whose edges meet, and repeated.
 */
export function noiseBackground({ freqX, freqY, octaves, seed, matrix }: Noise): string {
  const key = [freqX, freqY, octaves, seed, matrix].join();
  let image = made.get(key);
  if (!image) {
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}">` +
      // sRGB, as Skia works; the SVG default (linear) comes out paler.
      `<filter id="n" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
      `<feTurbulence type="fractalNoise" baseFrequency="${freqX} ${freqY}" numOctaves="${octaves}" seed="${seed}" stitchTiles="stitch"/>` +
      (matrix ? `<feColorMatrix values="${matrix.join(' ')}"/>` : '') +
      `</filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`;
    image = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    made.set(key, image);
  }
  return image;
}
