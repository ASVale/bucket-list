/**
 * How every award is drawn: flat layers on a small grid, printed from one
 * drawer of inks. A layer names an ink, never a colour, so the same drawing can
 * come out printed, blind-embossed (not earned yet) or in foil.
 */

/** `[path, ink]` is filled; `[path, ink, width]` is a stroke. */
export type Layer = readonly [d: string, ink: Ink, width?: number];

export const INKS = {
  /** Key plate: a warm black. */
  k: '#2A2320',
  /** Bare paper. */
  w: '#FBF3DF',
  r: '#CF3F33',
  o: '#E07F3A',
  y: '#EDB533',
  g: '#2F7D5B',
  /** Leaf green. */
  f: '#8DA84A',
  t: '#2B8A8A',
  l: '#A9D3E2',
  b: '#2F5D9B',
  n: '#1F3157',
  p: '#EFA9A3',
  u: '#7E3557',
  /** Sand, wood, leather. */
  s: '#DDBB8C',
  z: '#8A5832',
  e: '#9AA1A5',
  d: '#515B64',
} as const;
export type Ink = keyof typeof INKS;

const n = (value: number) => String(Math.round(value * 100) / 100);

/** Ellipse. */
export const E = (x: number, y: number, rx: number, ry = rx) =>
  `M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(rx * 2)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-rx * 2)} 0Z`;

/** Rectangle, corners rounded by `r`. */
export const R = (x: number, y: number, w: number, h: number, r = 0) =>
  r === 0
    ? `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h${n(-w)}Z`
    : `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}q${n(r)} 0 ${n(r)} ${n(r)}v${n(h - 2 * r)}q0 ${n(r)} ${n(-r)} ${n(r)}` +
      `h${n(2 * r - w)}q${n(-r)} 0 ${n(-r)} ${n(-r)}v${n(2 * r - h)}q0 ${n(-r)} ${n(r)} ${n(-r)}Z`;

/** Polygon through the points; `L` leaves it open. */
export const P = (...xy: number[]) => `${L(...xy)}Z`;
export const L = (...xy: number[]) => {
  let d = `M${n(xy[0])} ${n(xy[1])}`;
  for (let i = 2; i < xy.length; i += 2) d += `L${n(xy[i])} ${n(xy[i + 1])}`;
  return d;
};

/** Rectangle turned by `deg` about its middle. */
export const T = (cx: number, cy: number, w: number, h: number, deg: number) => {
  const a = (deg * Math.PI) / 180;
  const at = (x: number, y: number) => [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)];
  return P(...at(-w / 2, -h / 2), ...at(w / 2, -h / 2), ...at(w / 2, h / 2), ...at(-w / 2, h / 2));
};

/** A star or a cog: `points` points between two radii. */
export const S = (x: number, y: number, outer: number, inner: number, points: number, turn = 0) => {
  const xy: number[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (Math.PI * i) / points - Math.PI / 2 + (turn * Math.PI) / 180;
    const r = i % 2 ? inner : outer;
    xy.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  return P(...xy);
};

/** Soft petals or pleats round a circle. */
export const petals = (x: number, y: number, r: number, count: number, bulge: number) => {
  let d = '';
  for (let i = 0; i <= count; i++) {
    const a = (Math.PI * 2 * i) / count - Math.PI / 2;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) d = `M${n(px)} ${n(py)}`;
    else {
      const m = a - Math.PI / count;
      d += `Q${n(x + Math.cos(m) * (r + bulge))} ${n(y + Math.sin(m) * (r + bulge))} ${n(px)} ${n(py)}`;
    }
  }
  return `${d}Z`;
};

/** Mix two hex colours: 0 is all `a`, 1 is all `b`. */
export function mix(a: string, b: string, t: number): string {
  const part = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) => Math.round(part(a, i) + (part(b, i) - part(a, i)) * t).toString(16).padStart(2, '0'))
    .join('')}`;
}
