import type { SkCanvas } from '@shopify/react-native-skia';

import { paintOf, pathOf } from './sheet';

/**
 * Invented pub emblems, all plain geometry in a box from −12 to 12. None is
 * taken from a brewery or a pub company.
 */
interface Emblem {
  fill?: string;
  line?: string;
}

const point = (angle: number, radius: number) => {
  const turn = ((angle - 90) * Math.PI) / 180;
  return `${(Math.cos(turn) * radius).toFixed(2)} ${(Math.sin(turn) * radius).toFixed(2)}`;
};
const star = (points: number, outer: number, inner: number) =>
  `M${Array.from({ length: points * 2 }, (_, i) =>
    point((i * 180) / points, i % 2 ? inner : outer),
  ).join('L')}Z`;
const dot = (x: number, y: number, r: number) =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
const spokes = (count: number, from: number, to: number) =>
  Array.from({ length: count }, (_, i) => `M${point((i * 360) / count, from)}L${point((i * 360) / count, to)}`).join('');

/** Rows of bracts, narrowing: a hop cone. */
const cone = [
  [-5, -5, 2.5], [0, -6, 2.7], [5, -5, 2.5],
  [-5.4, -0.6, 2.6], [0, -1.2, 2.8], [5.4, -0.6, 2.6],
  [-3, 3.8, 2.6], [3, 3.8, 2.6],
  [0, 8.2, 2.5],
].map(([x, y, r]) => dot(x, y, r)).join('');

export const EMBLEMS: Emblem[] = [
  { fill: star(5, 11.5, 4.7) },
  // Zigzag crown.
  { fill: `M-10 7L-11 -4L-5.4 1L0 -8L5.4 1L11 -4L10 7Z${dot(-11, -6, 1.6)}${dot(0, -10.2, 1.7)}${dot(11, -6, 1.6)}`, line: 'M-9.4 10H9.4' },
  // Anchor-like cross.
  { line: 'M0 -5.5V10M-5 -2H5M-9.5 3Q-8 10.5 0 10.5Q8 10.5 9.5 3M-11.4 5.4L-9.5 2.6L-6.8 4.8M11.4 5.4L9.5 2.6L6.8 4.8M0 -11a2.7 2.7 0 1 0 0.01 0Z' },
  { fill: `${cone}`, line: 'M0 -9V-12M0 -10Q-6 -12 -8.5 -8.6M0 -10Q6 -12 8.5 -8.6' },
  // Sun.
  { fill: dot(0, 0, 4.6), line: spokes(12, 7.4, 11.4) },
  // Moon and a small star.
  { fill: `M4.6 -10A10.6 10.6 0 1 0 9.6 6.6A8.8 8.8 0 0 1 4.6 -10Z${dot(7.4, -2.6, 1.7)}` },
  // Shield with a chevron.
  { line: 'M-8.5 -10.5H8.5V1Q8.5 8 0 11.5Q-8.5 8 -8.5 1ZM-8.5 -1.5L0 -6L8.5 -1.5M-8.5 3.4L0 -1.1L8.5 3.4' },
  // Wheel.
  { fill: dot(0, 0, 2.6), line: `M0 -10.6a10.6 10.6 0 1 0 0.01 0Z${spokes(8, 3.4, 10.4)}` },
  // Two ears of barley, crossed.
  { fill: [-7, -3.2, 0.6].flatMap((y) => [-1, 1].flatMap((side) => [dot(side * (6.6 + y * 0.16) - 2, y, 1.9), dot(side * (6.6 + y * 0.16) + 2, y, 1.9)])).join('') + dot(-7.8, -10.4, 1.8) + dot(7.8, -10.4, 1.8), line: 'M-7.6 -8.5L5 10.5M7.6 -8.5L-5 10.5' },
  // Waves.
  { line: [-6.5, 0, 6.5].map((y) => `M-11 ${y}q2.75 -4.6 5.5 0t5.5 0t5.5 0t5.5 0`).join('') },
  // Battlements.
  { fill: 'M-10.5 10.5V-8.5H-6.5V-4.5H-2V-8.5H2V-4.5H6.5V-8.5H10.5V10.5H3.2V5A3.2 3.2 0 0 0 -3.2 5V10.5Z' },
  // Diamond set in diamond.
  { fill: 'M0 -5L5 0L0 5L-5 0Z', line: 'M0 -11.4L11.4 0L0 11.4L-11.4 0Z' },
];

/** Print an emblem centred at x, y, `size` across. */
export function drawEmblem(
  canvas: SkCanvas,
  index: number,
  x: number,
  y: number,
  size: number,
  colour: string,
  alpha = 1,
) {
  const emblem = EMBLEMS[index % EMBLEMS.length];
  canvas.save();
  canvas.translate(x, y);
  canvas.scale(size / 24, size / 24);
  if (emblem.fill) canvas.drawPath(pathOf(emblem.fill), paintOf(colour, alpha));
  if (emblem.line) canvas.drawPath(pathOf(emblem.line), paintOf(colour, alpha, 1.9));
  canvas.restore();
}
