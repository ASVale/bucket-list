import type { Arrangement } from './useArrangement';

/** What decides which rows are on the page. */
type Shown = Pick<Arrangement, 'sort' | 'status' | 'group' | 'tag' | 'due' | 'query'>;

interface Place {
  /** Where to scroll to, or null to stay put. */
  to: number | null;
  /** Where the page was before the search began, to go back to when it ends. */
  kept: number | null;
}

/**
 * Where the page should be once what is on it has changed: at the top of what
 * is new, except that ending a search goes back to where it was begun.
 * @param title how far down the rows start
 */
export function placeAfter(was: Shown, now: Shown, y: number, title: number, kept: number | null): Place {
  const top = y > title ? title : null;
  const onlySearched =
    was.sort === now.sort && was.status === now.status && was.group === now.group && was.tag === now.tag && was.due === now.due;
  if (!onlySearched) return { to: top, kept: null };
  const [before, after] = [was.query.trim() !== '', now.query.trim() !== ''];
  if (after) return { to: top, kept: before ? kept : y };
  return { to: before ? kept : null, kept: null };
}
