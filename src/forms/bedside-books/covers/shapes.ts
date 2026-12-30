/**
 * Outlines, as SVG path data. Circles and curves are cut with scissors here:
 * they are made of short straight snips, none quite the length of the last.
 */
type Run = () => number;
const n = (value: number) => value.toFixed(2);

export const poly = (points: readonly (readonly [number, number])[]) =>
  `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;

/** Part of a circle, from one angle to another in degrees (0 is to the right, clockwise). */
export function snips(x: number, y: number, r: number, from: number, to: number, run: Run, rough = 0.014): [number, number][] {
  const count = Math.max(5, Math.round((Math.abs(to - from) / 360) * 26));
  return Array.from({ length: count + 1 }, (_, at) => {
    const inside = at > 0 && at < count;
    const angle = ((from + ((to - from) * (at + (inside ? (run() - 0.5) * 0.5 : 0))) / count) * Math.PI) / 180;
    const own = r * (1 + (inside ? (run() - 0.5) * 2 * rough : 0));
    return [x + Math.cos(angle) * own, y + Math.sin(angle) * own];
  });
}
export const cutDisc = (x: number, y: number, r: number, run: Run) => poly(snips(x, y, r, 0, 360, run).slice(0, -1));
export const cutHalf = (x: number, y: number, r: number, run: Run) => poly(snips(x, y, r, 180, 360, run));

/** A true circle, for what is printed and not cut. */
export const disc = (x: number, y: number, r: number) =>
  `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`;

/** A strip whose top edge is a line of hills, down to `bottom`. */
export function ridge(width: number, y: number, bottom: number, tall: number, run: Run, steps = 5): string {
  const heights = Array.from({ length: steps + 1 }, () => y - run() * tall);
  let d = `M-2 ${n(bottom)}L-2 ${n(heights[0])}`;
  const step = (width + 4) / steps;
  for (let at = 1; at <= steps; at++) {
    const x = -2 + at * step;
    d += `C${n(x - step * 0.55)} ${n(heights[at - 1])} ${n(x - step * 0.45)} ${n(heights[at])} ${n(x)} ${n(heights[at])}`;
  }
  return `${d}L${n(width + 2)} ${n(bottom)}Z`;
}

/** A row of scallops, like the sea in a school play. */
export function scallops(width: number, y: number, bottom: number, across: number, shift: number): string {
  const r = width / across / 2;
  let d = `M${n(-r * 2 + shift)} ${n(bottom)}L${n(-r * 2 + shift)} ${n(y)}`;
  for (let at = 0; at < across + 5; at++) d += `a${n(r)} ${n(r * 0.82)} 0 0 0 ${n(r * 2)} 0`;
  return `${d}V${n(bottom)}Z`;
}

/** A leaf from its stalk to its point. */
export function leaf(x: number, y: number, long: number, angle: number, fat = 0.36): string {
  const [c, s] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  const at = (along: number, over: number) => `${n(x + along * long * c - over * long * s)} ${n(y + along * long * s + over * long * c)}`;
  return `M${at(0, 0)}C${at(0.25, -fat)} ${at(0.7, -fat * 0.9)} ${at(1, 0)}C${at(0.72, fat * 0.55)} ${at(0.3, fat * 0.7)} ${at(0, 0)}Z`;
}

/** Four points and a waist. */
export function star(x: number, y: number, r: number): string {
  const w = r * 0.2;
  return `M${n(x)} ${n(y - r)}L${n(x + w)} ${n(y - w)}L${n(x + r)} ${n(y)}L${n(x + w)} ${n(y + w)}L${n(x)} ${n(y + r)}L${n(x - w)} ${n(y + w)}L${n(x - r)} ${n(y)}L${n(x - w)} ${n(y - w)}Z`;
}

/** Points given about 0, 0 at a size of 1, put where they are wanted. `H` and `V` are not understood. */
export function place(d: string, x: number, y: number, scale: number, flip = false): string {
  let across = true;
  return d.replace(/[A-Za-z]|-?\d*\.?\d+/g, (part) => {
    if (/[A-Za-z]/.test(part)) {
      across = true;
      return part;
    }
    const own = Number(part) * scale;
    const put = across ? x + (flip ? -own : own) : y + own;
    across = !across;
    return ` ${n(put)}`;
  });
}

export const BIRD = {
  body: 'M-1.06 .3C-.8 .16 -.55 .06 -.32 .02C-.4 -.34 -.6 -.68 -.94 -.96C-.36 -.9 .06 -.54 .24 -.13C.38 -.23 .54 -.28 .68 -.21L.99 -.1L.73 -.01C.62 .22 .32 .37 -.04 .33C-.34 .31 -.66 .38 -1.04 .54L-.84 .34Z',
  wing: 'M-.02 -.36C.02 -.66 .18 -.9 .46 -1.08C.54 -.68 .5 -.36 .31 -.19C.24 -.27 .12 -.33 -.02 -.36Z',
};
export const FLUKE = 'M-.09 1C-.05 .5 -.1 .2 -.22 .02C-.45 -.02 -.8 -.16 -1 -.62C-.66 -.48 -.28 -.5 0 -.24C.28 -.5 .66 -.48 1 -.62C.8 -.16 .45 -.02 .22 .02C.1 .2 .1 .5 .2 1Z';
export const HEART = {
  left: 'M-.04 .92C-.5 .52 -.98 .14 -.98 -.32C-.98 -.66 -.74 -.86 -.48 -.86C-.26 -.86 -.1 -.72 -.04 -.52Z',
  right: 'M.04 .96C.5 .56 .98 .18 .98 -.28C.98 -.62 .74 -.82 .48 -.82C.26 -.82 .1 -.68 .04 -.48Z',
};
export const FLAME = 'M.02 -1C.1 -.6 .6 -.3 .58 .24C.56 .64 .3 .84 0 .84C-.32 .84 -.56 .62 -.56 .26C-.56 -.06 -.32 -.2 -.26 -.46C-.12 -.36 -.04 -.26 -.02 -.12C.1 -.36 .1 -.7 .02 -1Z';
export const CROWN = 'M-.9 .62L-1 -.42L-.52 .1L-.36 -.66L0 .02L.38 -.7L.53 .1L1 -.4L.88 .62Z';
/** Palm, four fingers and a thumb, cut from one piece. */
export const HAND = 'M-.34 1.05L-.38 .52C-.62 .34 -.8 .08 -.9 -.14C-.92 -.26 -.76 -.32 -.68 -.22C-.58 -.08 -.48 .02 -.38 .06L-.44 -.62C-.44 -.76 -.25 -.77 -.23 -.63L-.14 -.12L-.13 -.86C-.12 -1 .07 -1 .08 -.86L.09 -.13L.2 -.76C.23 -.89 .41 -.86 .4 -.73L.32 -.06L.5 -.48C.56 -.6 .72 -.53 .68 -.4C.6 -.12 .56 .1 .5 .34C.46 .5 .38 .6 .36 .7L.38 1.05Z';
