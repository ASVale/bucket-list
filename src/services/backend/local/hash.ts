/** Repeatable pseudo-randomness for the demo data. Not for anything secret. */

/** A number from 0 up to (not including) 1 that depends only on `text`. */
export function fraction(text: string): number {
  // FNV-1a, then a final mix so that similar texts give unrelated numbers.
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  }
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  hash = Math.imul(hash ^ (hash >>> 12), 0x297a2d39);
  return ((hash ^ (hash >>> 15)) >>> 0) / 0x1_0000_0000;
}

/** One of `options`, always the same one for the same `text`. */
export function choose<T>(options: readonly T[], text: string): T {
  return options[Math.floor(fraction(text) * options.length)]!;
}
