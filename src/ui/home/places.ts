/**
 * Where each list stands on its page, and where one that has been picked up would go.
 * Only sums: what is drawn from them is in `MovePage.tsx`.
 */

/** From the top left of the page's lists. */
export interface Place {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Laid {
  lists: Record<string, Place>;
  /** How far down each heading is, by the group it is over. */
  heads: Record<string, number>;
  height: number;
}

/** A group of lists by their ids, in order. A list is only moved within its own. */
export interface Ids {
  id: string;
  titled: boolean;
  ids: readonly string[];
}

/** How tall something was found to be, or what it is taken to be until then. */
export type Tall = (id: string, otherwise: number) => number;
export type Lay = (groups: readonly Ids[], tall: Tall) => Laid;

/** Room round a heading, and under the last row before the next. */
const HEAD = { above: 16, first: 4, line: 23, below: 18 } as const;
const AFTER = 28;

/** In rows, every list the same size, with a heading over each group. */
export function inEvenRows({ across, cell, gap, down, k }: {
  across: number;
  cell: { width: number; height: number };
  gap: number;
  down: number;
  /** How much larger than usual the words are. */
  k: number;
}): Lay {
  return (groups, tall) => {
    const laid: Laid = { lists: {}, heads: {}, height: 0 };
    let y = 0;
    for (const { id, titled, ids } of groups) {
      if (titled) {
        y += y ? HEAD.above : HEAD.first;
        laid.heads[id] = y;
        y += tall(id, HEAD.line * k) + HEAD.below;
      }
      for (let from = 0; from < ids.length; from += across) {
        const row = ids.slice(from, from + across);
        const height = Math.max(cell.height, ...row.map((one) => tall(one, cell.height)));
        row.forEach((one, at) => {
          // A name beside its picture can be the taller of the two, and the picture is then halfway down it.
          const own = tall(one, cell.height);
          laid.lists[one] = { x: at * (cell.width + gap), y: y + (height - own) / 2, width: cell.width, height: own };
        });
        y += height + (from + across < ids.length ? down : AFTER);
      }
    }
    laid.height = y;
    return laid;
  };
}

/** In columns taken in turn, each list as tall as it is. */
export function inColumns({ columns, width, gap, down, guess }: {
  columns: number;
  /** Of one column. */
  width: number;
  gap: number;
  down: number;
  /** About how tall one is, until it has been drawn. */
  guess: number;
}): Lay {
  return (groups, tall) => {
    const laid: Laid = { lists: {}, heads: {}, height: 0 };
    const feet = Array.from({ length: columns }, () => 0);
    groups.flatMap(({ ids }) => ids).forEach((id, at) => {
      const column = at % columns;
      const height = tall(id, guess);
      laid.lists[id] = { x: column * (width + gap), y: feet[column], width, height };
      feet[column] += height + down;
    });
    laid.height = Math.max(0, ...feet);
    return laid;
  };
}

/** The same ids with one of them taken out and put back at `to`. */
export function putAt(ids: readonly string[], id: string, to: number): string[] {
  const rest = ids.filter((one) => one !== id);
  return [...rest.slice(0, to), id, ...rest.slice(to)];
}

export const sameOrder = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id, at) => id === b[at]);

/**
 * Where a list would stand at each place in its group, the others having made room.
 * Worked out from the order it was picked up in, so that the answer to "which is it
 * nearest to" never depends on the last answer, and cannot flicker between two.
 */
export function stopsFor(groups: readonly Ids[], group: string, id: string, lay: Lay, tall: Tall): Place[] {
  const ids = groups.find((one) => one.id === group)?.ids ?? [];
  return ids.map((_, to) => lay(groups.map((one) => (one.id === group ? { ...one, ids: putAt(ids, id, to) } : one)), tall).lists[id]);
}

/** Somewhere to put it down, and the place in the group that is. */
export interface Target {
  x: number;
  y: number;
  place: number;
}

/** Each place, and the room left over beside the last one, which means the last as well. */
export function targetsOf(stops: readonly Place[]): Target[] {
  const last = stops[stops.length - 1];
  const beside = [...new Set(stops.map(({ x }) => x))].filter((x) => x > last.x);
  return [...stops.map(({ x, y }, place) => ({ x, y, place })), ...beside.map((x) => ({ x, y: last.y, place: stops.length - 1 }))];
}

/** A list that has been picked up. */
export interface Held {
  /** Where the list, the finger and the page were when it was. */
  from: { x: number; y: number };
  finger: Spot;
  scroll: number;
  /** How far to either side it may go: past that, the page is cut off. */
  sides: readonly [number, number];
  targets: readonly Target[];
}
interface Spot {
  pageX: number;
  pageY: number;
}

/** Where a list in the hand is now, and the place in its group that is nearest. */
export function carried({ from, finger, scroll, sides, targets }: Held, now: Spot, scrolled: number): { x: number; y: number; place: number } {
  'worklet';
  const x = Math.min(sides[1], Math.max(sides[0], from.x + now.pageX - finger.pageX));
  const y = from.y + now.pageY - finger.pageY + scrolled - scroll;
  let place = 0;
  let least = Infinity;
  for (const target of targets) {
    const far = (target.x - x) ** 2 + (target.y - y) ** 2;
    if (far < least) [place, least] = [target.place, far];
  }
  return { x, y, place };
}

/** This near the top or bottom of the page it starts to scroll, and faster the nearer. */
const EDGE = 90;
const SLOWEST = 0.12;
const FASTEST = 1.1;

/** How fast the page goes by itself, in points a millisecond, with the finger this far down what can be seen of it. Less than nothing is up. */
export function pull(down: number, height: number): number {
  'worklet';
  const edge = Math.min(EDGE, height * 0.2);
  const into = down < edge ? down - edge : down > height - edge ? down - height + edge : 0;
  if (into === 0) return 0;
  const share = Math.min(1, Math.abs(into) / edge);
  return Math.sign(into) * (SLOWEST + (FASTEST - SLOWEST) * share * share);
}

/** How far the page may take itself: until the first or the last place the list could go to is in view, there being nothing to go further for. */
export function reachOf(stops: readonly Place[], view: number, most: number): [number, number] {
  const first = Math.min(...stops.map(({ y }) => y));
  const last = Math.max(...stops.map(({ y, height }) => y + height));
  const up = Math.max(0, first - EDGE);
  return [up, Math.max(up, Math.min(most, last + EDGE - view))];
}

/** Which of them are within so far of what can be seen. */
export function nearBy(lists: Readonly<Record<string, Place>>, top: number, foot: number): Set<string> {
  return new Set(Object.entries(lists).filter(([, { y, height }]) => y + height >= top && y <= foot).map(([id]) => id));
}
