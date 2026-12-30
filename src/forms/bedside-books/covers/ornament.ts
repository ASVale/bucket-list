import { disc, leaf } from './shapes';

/** A printer's flower: petals round a pip, how many and how fat decided by the book. */
export function flower(x: number, y: number, r: number, seed: number): string {
  const petals = 5 + (seed % 4);
  let d = disc(x, y, r * 0.12);
  for (let at = 0; at < petals; at++) {
    const angle = -90 + (360 / petals) * at;
    const [c, s] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
    d += leaf(x + c * r * 0.2, y + s * r * 0.2, r * 0.8, angle, 0.24 + (seed % 3) * 0.04);
    const half = ((angle + 180 / petals) * Math.PI) / 180;
    d += disc(x + Math.cos(half) * r * 0.74, y + Math.sin(half) * r * 0.74, r * 0.06);
  }
  return d;
}
