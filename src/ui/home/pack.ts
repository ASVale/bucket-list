/** Something to lay on the desk. The desk is ruled into equal upright units. */
export interface Parcel {
  id: string;
  /** How many units wide. */
  units: number;
  /** In points. */
  height: number;
}

export interface Placed extends Parcel {
  /** The first unit it covers. */
  x: number;
  y: number;
}

/** How far down the order to look for something that fits a space better. */
const REACH = 4;
/** What it costs, in points, to jump the queue by one place. */
const QUEUE_COST = 16;
/** How much a point of desk left bare underneath counts against a place. */
const BARE_COST = 0.55;

/**
 * Lay objects of different shapes out on a desk with as little bare space as
 * possible, nearly in the order given: a list may move up by a place or two to
 * fill a hole, and never moves far from where its owner put it. Afterwards,
 * anything with a free unit beside it widens into it, so edges line up.
 */
export function pack(
  parcels: readonly Parcel[],
  units: number,
  gap: number,
): { placed: Placed[]; height: number } {
  const skyline = new Array<number>(units).fill(0);
  const left = parcels.map((parcel) => ({ ...parcel, units: Math.min(units, Math.max(1, parcel.units)) }));
  const placed: Placed[] = [];
  let passedOver = 0;

  while (left.length > 0) {
    let best = { cost: Infinity, index: 0, x: 0, y: 0 };
    const reach = passedOver >= REACH ? 1 : Math.min(REACH, left.length);
    for (let index = 0; index < reach; index++) {
      const wide = left[index].units;
      for (let x = 0; x + wide <= units; x++) {
        const under = skyline.slice(x, x + wide);
        const y = Math.max(...under);
        const bare = under.reduce((sum, top) => sum + (y - top), 0) / wide;
        const cost = y + bare * BARE_COST + index * QUEUE_COST;
        if (cost < best.cost) best = { cost, index, x, y };
      }
    }
    const [parcel] = left.splice(best.index, 1);
    passedOver = best.index === 0 ? 0 : passedOver + 1;
    placed.push({ ...parcel, x: best.x, y: best.y });
    skyline.fill(best.y + parcel.height + gap, best.x, best.x + parcel.units);
  }

  for (const one of placed) {
    const free = (unit: number) =>
      unit >= 0 &&
      unit < units &&
      placed.every(
        (other) =>
          other === one ||
          unit < other.x ||
          unit >= other.x + other.units ||
          other.y >= one.y + one.height + gap ||
          other.y + other.height + gap <= one.y,
      );
    if (free(one.x + one.units)) one.units += 1;
    else if (free(one.x - 1)) {
      one.x -= 1;
      one.units += 1;
    }
  }

  const height = placed.reduce((most, { y, height: tall }) => Math.max(most, y + tall), 0);
  return { placed, height };
}
