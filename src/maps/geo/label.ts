/**
 * Where to letter a name on a shape. The middle of its box will not do: the
 * middle of Norway's is in Sweden, and of Croatia's in Bosnia. This finds the
 * place in the largest piece that is furthest from any edge, and how long a
 * line of lettering through it can be.
 */
export interface LabelSpot {
  x: number;
  y: number;
  /** The length of a level line through the spot, from edge to edge. */
  room: number;
  /** How far the spot is from the nearest edge. */
  reach: number;
}

type Ring = { xs: number[]; ys: number[]; x0: number; y0: number; x1: number; y1: number };

/** The largest piece of an outline as `d3-geo` writes one (absolute M, L and Z only), thinned to about `most` corners. */
function largestRing(d: string, most: number): Ring | null {
  let best: Ring | null = null;
  let bestArea = 0;
  for (const piece of d.split('M')) {
    const numbers = piece.match(/-?\d+(?:\.\d+)?/g);
    if (!numbers || numbers.length < 6) continue;
    const count = numbers.length >> 1;
    const stride = Math.max(1, Math.ceil(count / most));
    const xs: number[] = [];
    const ys: number[] = [];
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < count; i += stride) {
      const x = Number(numbers[i * 2]);
      const y = Number(numbers[i * 2 + 1]);
      xs.push(x);
      ys.push(y);
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    const area = (x1 - x0) * (y1 - y0);
    if (xs.length >= 3 && area > bestArea) {
      bestArea = area;
      best = { xs, ys, x0, y0, x1, y1 };
    }
  }
  return best;
}

/** How far inside the ring a point is; negative when it is outside. */
function depth(ring: Ring, px: number, py: number): number {
  const { xs, ys } = ring;
  let inside = false;
  let least = Infinity;
  for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
    const ax = xs[i];
    const ay = ys[i];
    const bx = xs[j];
    const by = ys[j];
    if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
    const dx = bx - ax;
    const dy = by - ay;
    const length2 = dx * dx + dy * dy;
    const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length2));
    const qx = ax + t * dx - px;
    const qy = ay + t * dy - py;
    const distance2 = qx * qx + qy * qy;
    if (distance2 < least) least = distance2;
  }
  const distance = Math.sqrt(least);
  return inside ? distance : -distance;
}

/** The stretch of a level line at `py` that lies inside the ring and holds `px`. */
function chord(ring: Ring, px: number, py: number): [number, number] {
  const { xs, ys } = ring;
  let left = -Infinity;
  let right = Infinity;
  for (let i = 0, j = xs.length - 1; i < xs.length; j = i++) {
    const ay = ys[i];
    const by = ys[j];
    if (ay > py === by > py) continue;
    const x = ((xs[j] - xs[i]) * (py - ay)) / (by - ay) + xs[i];
    if (x <= px && x > left) left = x;
    if (x > px && x < right) right = x;
  }
  return [Number.isFinite(left) ? left : px, Number.isFinite(right) ? right : px];
}

// A sheet is laid out again each time the list changes, with the same outlines:
// the answer for each is kept, the longest unused dropped.
const KEEP = 420;
const known = new Map<string, LabelSpot | null>();

export function labelSpot(d: string, most = 90): LabelSpot | null {
  const before = known.get(d);
  if (before !== undefined) return before;
  const found = findSpot(d, most);
  if (known.size >= KEEP) known.delete(known.keys().next().value as string);
  known.set(d, found);
  return found;
}

function findSpot(d: string, most: number): LabelSpot | null {
  const ring = largestRing(d, most);
  if (!ring) return null;
  let best = { x: (ring.x0 + ring.x1) / 2, y: (ring.y0 + ring.y1) / 2, reach: -Infinity };
  const look = (x0: number, y0: number, x1: number, y1: number, steps: number) => {
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j <= steps; j++) {
        const x = x0 + ((x1 - x0) * i) / steps;
        const y = y0 + ((y1 - y0) * j) / steps;
        const reach = depth(ring, x, y);
        if (reach > best.reach) best = { x, y, reach };
      }
    }
  };
  look(ring.x0, ring.y0, ring.x1, ring.y1, 14);
  // Once more, closely, round the best of those.
  const stepX = (ring.x1 - ring.x0) / 14;
  const stepY = (ring.y1 - ring.y0) / 14;
  look(best.x - stepX, best.y - stepY, best.x + stepX, best.y + stepY, 6);
  if (best.reach <= 0) return null;
  const [left, right] = chord(ring, best.x, best.y);
  // A name is centred on its line, but not dragged out to the end of a long thin arm.
  const half = Math.min(best.x - left, right - best.x) + Math.abs(best.x - left - (right - best.x)) / 4;
  const middle = (left + right) / 2;
  const x = best.x + Math.max(-half / 2, Math.min(half / 2, middle - best.x));
  const room = 2 * Math.min(x - left, right - x);
  return { x, y: best.y, room, reach: best.reach };
}

type Box = { x0: number; y0: number; x1: number; y1: number };

/**
 * The box round an outline as `d3-geo` writes one (absolute M, L and Z only),
 * and round the largest of its pieces. Read from the text, so that a sheet can
 * be laid out without a drawing library.
 */
export function boxesOfPath(d: string): { box: Box; main: Box } | null {
  let box: Box | null = null;
  let main: Box | null = null;
  let mainArea = -1;
  for (const piece of d.split('M')) {
    const numbers = piece.match(/-?\d+(?:\.\d+)?/g);
    if (!numbers || numbers.length < 2) continue;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    for (let i = 0; i + 1 < numbers.length; i += 2) {
      const x = Number(numbers[i]);
      const y = Number(numbers[i + 1]);
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    const area = (x1 - x0) * (y1 - y0);
    if (area > mainArea) {
      mainArea = area;
      main = { x0, y0, x1, y1 };
    }
    box = box
      ? { x0: Math.min(box.x0, x0), y0: Math.min(box.y0, y0), x1: Math.max(box.x1, x1), y1: Math.max(box.y1, y1) }
      : { x0, y0, x1, y1 };
  }
  return box && main ? { box, main } : null;
}
