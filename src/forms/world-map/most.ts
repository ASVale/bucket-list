import type { Box } from '@/maps/geo/view';

interface Point {
  x: number;
  y: number;
}

/** This share of them is most of them. */
const SHARE = 0.8;
/** Fewer than this are all shown at once. */
const ENOUGH = 8;
/** The far ones are left off only where the rest gain this much by it. */
const GAIN = 1.8;

const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const around = (points: readonly Point[]): Box => ({
  x0: Math.min(...points.map(({ x }) => x)),
  y0: Math.min(...points.map(({ y }) => y)),
  x1: Math.max(...points.map(({ x }) => x)),
  y1: Math.max(...points.map(({ y }) => y)),
});

/**
 * Where most of a list stands, when a few things far away would otherwise make
 * specks of it: the sites of the United Kingdom are in Britain, and one is in
 * the middle of the Pacific. Null where all of it may as well be shown.
 */
export function mostOf(points: readonly Point[], gain = GAIN): Box | null {
  if (points.length < ENOUGH) return null;
  const x = middle(points.map((point) => point.x));
  const y = middle(points.map((point) => point.y));
  const near = [...points].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)).slice(0, Math.ceil(points.length * SHARE));
  const all = around(points);
  const most = around(near);
  const size = ({ x0, y0, x1, y1 }: Box) => Math.max(x1 - x0, y1 - y0);
  return size(all) > size(most) * gain ? most : null;
}
