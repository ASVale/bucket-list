import type { Spot } from './place';

/** The points of a packed line, x then y: each after the first is a step from the one before. Read by hand, as there are sixty thousand of them. */
function steps(packed: string): number[] {
  const out: number[] = [];
  const at = [0, 0];
  let [value, minus, reading, which] = [0, false, false, 0];
  for (let i = 0; i <= packed.length; i++) {
    const code = i < packed.length ? packed.charCodeAt(i) : 32;
    if (code >= 48 && code <= 57) {
      value = value * 10 + code - 48;
      reading = true;
      continue;
    }
    if (reading) {
      at[which] += minus ? -value : value;
      out.push(at[which]);
      which = 1 - which;
    }
    value = 0;
    reading = false;
    minus = code === 45;
  }
  // An x without its y.
  if (which === 1) out.pop();
  return out;
}

export function points(packed: string): Spot[] {
  const all = steps(packed);
  const out: Spot[] = [];
  for (let i = 0; i < all.length; i += 2) out.push({ x: all[i], y: all[i + 1] });
  return out;
}

const half = (a: number, b: number) => (a + b) / 2;

/** A closed line as a soft curve: through the middle of each side, leaning on its corners. */
export function ring(packed: string): string {
  const all = steps(packed);
  const n = all.length;
  if (n < 6) return '';
  let d = `M${half(all[n - 2], all[0])} ${half(all[n - 1], all[1])}`;
  for (let i = 0; i < n; i += 2) {
    const next = (i + 2) % n;
    d += `Q${all[i]} ${all[i + 1]} ${half(all[i], all[next])} ${half(all[i + 1], all[next + 1])}`;
  }
  return `${d}Z`;
}

/** An open line, the same way. */
export function strand(packed: string): string {
  const all = steps(packed);
  const n = all.length;
  if (n < 4) return '';
  let d = `M${all[0]} ${all[1]}`;
  for (let i = 2; i < n - 2; i += 2) {
    d += `Q${all[i]} ${all[i + 1]} ${half(all[i], all[i + 2])} ${half(all[i + 1], all[i + 3])}`;
  }
  return `${d}L${all[n - 2]} ${all[n - 1]}`;
}

export const rings = (packed: readonly string[]): string => packed.map(ring).join('');

/** Closed lines with only the points at least this far apart, straight from one to the next, and what is too small for three of them left out. */
export function coarse(packed: readonly string[], step: number): string {
  let d = '';
  for (const line of packed) {
    const all = steps(line);
    let [part, count, x, y] = ['', 0, Infinity, Infinity];
    for (let i = 0; i < all.length; i += 2) {
      if (Math.abs(all[i] - x) + Math.abs(all[i + 1] - y) < step) continue;
      [x, y] = [all[i], all[i + 1]];
      part += `${count++ === 0 ? 'M' : 'L'}${x} ${y}`;
    }
    if (count > 2) d += `${part}Z`;
  }
  return d;
}

/**
 * Where a height can be written on its line: the flattest stretch of the
 * longest ring, and which way it runs there (never upside down).
 */
export function numberSpot(packed: readonly string[], room: number): (Spot & { turn: number }) | null {
  const longest = packed.reduce((a, b) => (b.length > a.length ? b : a), '');
  const all = points(longest);
  if (all.length < 12) return null;
  let best: (Spot & { turn: number }) | null = null;
  let least = Infinity;
  for (let i = 0; i < all.length; i++) {
    const a = all[i];
    let far = 0;
    let bend = 0;
    let j = i;
    const first = Math.atan2(all[(i + 1) % all.length].y - a.y, all[(i + 1) % all.length].x - a.x);
    while (far < room && j < i + 12) {
      const [p, q] = [all[j % all.length], all[(j + 1) % all.length]];
      far += Math.hypot(q.x - p.x, q.y - p.y);
      const way = Math.atan2(q.y - p.y, q.x - p.x) - first;
      bend = Math.max(bend, Math.abs(Math.atan2(Math.sin(way), Math.cos(way))));
      j++;
    }
    if (far < room) continue;
    const b = all[j % all.length];
    let turn = Math.atan2(b.y - a.y, b.x - a.x);
    if (Math.abs(turn) > Math.PI / 2) turn -= Math.sign(turn) * Math.PI;
    const cost = bend + Math.abs(turn) * 0.35;
    if (cost < least) {
      least = cost;
      best = { x: half(a.x, b.x), y: half(a.y, b.y), turn };
    }
  }
  return best;
}
