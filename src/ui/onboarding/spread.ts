/**
 * Take turns between interests, so that someone who likes films and football
 * is not offered six lists of films first. Within an interest the given order
 * stands. Anything that goes with none of them comes last.
 */
export function spread<T extends { interests: readonly string[] }>(lists: readonly T[], interests: readonly string[]): T[] {
  const left = new Set(lists);
  const out: T[] = [];
  let found = true;
  while (found) {
    found = false;
    for (const interest of interests) {
      for (const list of left) {
        if (!list.interests.includes(interest)) continue;
        left.delete(list);
        out.push(list);
        found = true;
        break;
      }
    }
  }
  return [...out, ...left];
}
