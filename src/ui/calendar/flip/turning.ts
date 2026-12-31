/**
 * Which month is on which sheet. The wire holds sheets in numbered places, and
 * one number says how far through them it is: at 5 the fifth lies flat, at 5.4
 * it is part-way over and the sixth shows underneath. Turning only ever moves
 * that number, so a flip can be caught, reversed or added to at any moment, and
 * what is under the finger is always the sheet that was there before.
 *
 * A place is not a month. Going back three years turns four sheets, so the
 * places in between are given the last few months before the one asked for.
 */
export interface Turning {
  /** Pages in all. */
  count: number;
  /** The place it is going to, or is at. */
  at: number;
  /** The place of the sheet on top at this moment; the next one shows under it while it lifts. */
  seen: number;
  /** The page on each place near enough to matter. */
  sheets: ReadonlyMap<number, number>;
}

/** Never more sheets than this between where it is and where it is going. */
export const MOST = 4;

/** Fills in the places either side, and lets go of those out of sight. */
function laid(turning: Turning): Turning {
  const { at, seen, count } = turning;
  const page = turning.sheets.get(at)!;
  const low = Math.min(at, seen) - 1;
  const high = Math.max(at, seen) + 1;
  const sheets = new Map<number, number>();
  for (let place = low; place <= high; place++) {
    // What is on its way past stays as it is; beyond where it stops, the months run on.
    const passing = at >= seen ? place >= seen && place <= at : place >= at && place <= seen + 1;
    const its = (passing ? turning.sheets.get(place) : undefined) ?? page + place - at;
    if (its >= 0 && its < count) sheets.set(place, its);
  }
  return { ...turning, sheets };
}

export const hung = (count: number, page: number): Turning => laid({ count, at: 0, seen: 0, sheets: new Map([[0, page]]) });

export const pageOn = ({ sheets, at }: Turning): number => sheets.get(at)!;

/** To a page: one sheet for each month, or a few for a long way. */
export function turnedTo(turning: Turning, page: number): Turning {
  const { at, seen, count } = turning;
  const from = pageOn(turning);
  const to = Math.max(0, Math.min(count - 1, page));
  if (to === from) return turning;
  const way = to > from ? 1 : -1;
  const sheets = new Map(turning.sheets);
  /** In sight, so it cannot become another month. */
  const showing = (place: number) => place === seen || (at !== seen && place === seen + 1);

  let place = at;
  for (let left = Math.min(MOST, Math.abs(to - from)) - 1; left >= 0; left--) {
    const its = to - way * left;
    do place += way;
    while (showing(place) && sheets.get(place) !== its);
    sheets.set(place, its);
  }
  // Pressed faster than it turns: a sheet still out of sight becomes the month asked for.
  while (Math.abs(place - seen) > MOST + 1 && !showing(place - way)) place -= way;
  sheets.set(place, to);
  return laid({ count, at: place, seen, sheets });
}

/** On by so many from where it is going, however far it has got. */
export const turnedBy = (turning: Turning, by: number): Turning => turnedTo(turning, pageOn(turning) + by);

/** A finger left it at this place. */
export const leftAt = (turning: Turning, place: number): Turning =>
  place !== turning.at && turning.sheets.has(place) ? laid({ ...turning, at: place }) : turning;

/** Another sheet has come to the top. */
export const passed = (turning: Turning, seen: number): Turning =>
  seen === turning.seen || !turning.sheets.has(seen) ? turning : laid({ ...turning, seen });
