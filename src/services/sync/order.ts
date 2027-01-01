/** Which things were moved between one order and the next, and putting moves onto another order. */

/**
 * The fewest things that, moved one by one, make `after` out of `before`. What is only in
 * `after` counts as moved, and what has gone is no concern of anybody's.
 */
export function movedIn(before: readonly string[], after: readonly string[]): string[] {
  if (before === after) return [];
  const was = new Map(before.map((id, at) => [id, at]));
  // The longest run that is in the same order in both stays; everything else has moved.
  const ends: number[] = [];
  const previous = new Array<number>(after.length).fill(-1);
  after.forEach((id, at) => {
    const place = was.get(id);
    if (place === undefined) return;
    let low = 0;
    let high = ends.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (was.get(after[ends[middle]!]!)! < place) low = middle + 1;
      else high = middle;
    }
    if (low > 0) previous[at] = ends[low - 1]!;
    ends[low] = at;
  });
  const stays = new Set<number>();
  for (let at = ends.at(-1) ?? -1; at !== -1; at = previous[at]!) stays.add(at);
  return after.filter((_, at) => !stays.has(at));
}

/** `theirs`, with each of `moved` put after whatever it comes after in `mine`. */
export function placed(theirs: readonly string[], mine: readonly string[], moved: ReadonlySet<string>): string[] {
  if (moved.size === 0) return [...theirs];
  const result = theirs.filter((id) => !moved.has(id));
  const there = new Set(result);
  let last: string | null = null;
  for (const id of mine) {
    if (moved.has(id)) {
      result.splice(last === null ? 0 : result.indexOf(last) + 1, 0, id);
      there.add(id);
    }
    if (there.has(id)) last = id;
  }
  return result;
}
