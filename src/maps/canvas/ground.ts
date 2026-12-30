import type { MapDress } from '../dress';
import { hashOf } from '../pins/art';

/** The printed surface the sheet lies on, as one path the size of the screen. */
export function patternPath(pattern: MapDress['sheet']['pattern'], width: number, height: number): string {
  let d = '';
  if (pattern === 'dots') {
    const step = width > 700 ? 16 : 13;
    for (let y = step / 2; y < height; y += step) {
      for (let x = step / 2; x < width; x += step) d += `M${x} ${y}h1.3v1.3h-1.3z`;
    }
  } else if (pattern === 'graph') {
    for (let x = 0.5; x < width; x += 12) d += `M${x} 0V${height}`;
    for (let y = 0.5; y < height; y += 12) d += `M0 ${y}H${width}`;
  } else if (pattern === 'wood') {
    // Boards with their seams, and a few lines of grain wandering along each.
    const board = 84;
    for (let top = 0, n = 0; top < height; top += board, n++) {
      d += `M0 ${top + 0.5}H${width}`;
      for (let line = 1; line <= 4; line++) {
        const y = top + (board * line) / 5 + (hashOf(`grain${n}`, line) % 9) - 4;
        const bend = (hashOf(`bend${n}`, line) % 13) - 6;
        d += `M0 ${y}C${width * 0.3} ${y + bend} ${width * 0.6} ${y - bend} ${width} ${y + bend / 2}`;
      }
    }
  }
  return d;
}

/** Slanting stripes across a box, for the place that is next. */
export function stripesPath(box: { x: number; y: number; width: number; height: number }, gap: number): string {
  let d = '';
  const run = box.height;
  for (let x = box.x - run; x < box.x + box.width; x += gap) {
    d += `M${Math.round(x * 100) / 100} ${box.y + box.height}l${run} ${-run}`;
  }
  return d;
}

/** "ATLANTIC OCEAN" as a map letters it: spaced out. */
export function spaced(name: string): string {
  return name.toUpperCase().split(' ').map((word) => word.split('').join(' ')).join('   ');
}

/**
 * The way a coin goes over a patch to take its covering off: back and forth,
 * a little aslant, never quite the same twice. `along` is how far through the
 * whole each corner is (0 to 1), so that something can ride the end of it.
 */
export function rubStrokes(
  box: { x0: number; y0: number; x1: number; y1: number },
  id: string,
): { d: string; width: number; xs: number[]; ys: number[]; along: number[] } {
  const w = Math.max(box.x1 - box.x0, 1e-3);
  const h = Math.max(box.y1 - box.y0, 1e-3);
  const rows = Math.max(4, Math.min(9, Math.round(4 + (h / w) * 3)));
  const step = h / rows;
  const over = Math.max(w * 0.06, step * 0.4);
  const xs: number[] = [];
  const ys: number[] = [];
  for (let row = 0; row < rows; row++) {
    const wobble = ((hashOf(id, row) % 100) / 100 - 0.5) * step * 0.5;
    const y = box.y0 + (row + 0.5) * step + wobble;
    const leftward = row % 2 === 1;
    xs.push(leftward ? box.x1 + over : box.x0 - over, leftward ? box.x0 - over : box.x1 + over);
    ys.push(y + step * 0.22, y - step * 0.22);
  }
  const along = [0];
  for (let i = 1; i < xs.length; i++) along.push(along[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));
  const total = along[along.length - 1] || 1;
  const r = (value: number) => Math.round(value * 100) / 100;
  return {
    d: xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${r(x)} ${r(ys[i])}`).join(''),
    width: step * 1.7,
    xs,
    ys,
    along: along.map((value) => value / total),
  };
}
