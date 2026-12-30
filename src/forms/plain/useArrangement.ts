import { useCallback, useMemo, useState } from 'react';

import {
  applyFilter,
  groupsOf,
  isDue,
  sortViews,
  tagsOf,
  type ItemId,
  type ItemView,
  type SortKey,
  type Status,
} from '@/core';
import { useSettings } from '@/state/settings';

/** How many done items show under the to-do list before "Show all". */
export const RECENT = 5;

export interface Arrangement {
  status: Status | 'all';
  group?: string;
  tag?: string;
  due?: 'soon' | 'overdue';
  query: string;
  sort: SortKey;
  /** The whole done section is showing rather than the most recent few. */
  allDone: boolean;
}

const START: Arrangement = { status: 'all', query: '', sort: 'rank', allDone: false };

/**
 * What is on the page and in what order. Plain data: no layout, no drawing.
 * `wholeDone` never shortens the done section; checklists ask for it.
 * `usual` is the order the page opened in. `apart` is for a ready-made set: what is
 * on the shortlist is `main`, and what else there is to do is `rest`.
 */
export function useArrangement(items: ItemView[], wholeDone = false, apart = false) {
  // A checklist is worked through in its own order.
  const [usual] = useState(() => (wholeDone ? START.sort : useSettings.getState().openingSort));
  const [arrangement, setArrangement] = useState<Arrangement>(() => ({ ...START, sort: usual }));
  const { status, group, tag, due, query, sort, allDone } = arrangement;

  const change = useCallback(
    (part: Partial<Arrangement>) => setArrangement((current) => ({ ...current, ...part })),
    [],
  );
  const clearFilters = useCallback(
    () => change({ status: 'all', group: undefined, tag: undefined, due: undefined, query: '' }),
    [change],
  );

  const groups = useMemo(() => groupsOf(items), [items]);
  const tags = useMemo(() => tagsOf(items), [items]);
  const dueCounts = useMemo(
    () => ({
      any: items.some((item) => item.dueOn),
      overdue: items.filter((item) => isDue(item, 'overdue')).length,
      soon: items.filter((item) => isDue(item, 'soon')).length,
    }),
    [items],
  );

  const page = useMemo(() => {
    const matching = applyFilter(items, { status, group, tag, due, query });
    const narrowed = Boolean(group || tag || due || query.trim());
    if (sort !== 'rank') {
      const sorted = sortViews(matching, sort);
      return { matching, narrowed, main: sorted, rest: [], done: [], doneTotal: 0, collapsible: false };
    }
    const todo = matching.filter((item) => item.status === 'todo');
    const done = matching.filter((item) => item.status === 'done');
    // Only shorten the done section when it is in the way: something is still
    // to do above it and nobody is looking for anything in particular.
    const collapsible =
      !wholeDone && status === 'all' && !narrowed && todo.length > 0 && done.length > RECENT + 1;
    return {
      matching,
      narrowed,
      main: apart ? todo.filter((item) => item.shortlisted) : todo,
      rest: apart ? todo.filter((item) => !item.shortlisted) : [],
      done: collapsible && !allDone ? done.slice(0, RECENT) : done,
      doneTotal: done.length,
      collapsible,
    };
  }, [items, status, group, tag, due, query, sort, allDone, wholeDone, apart]);

  /** Make sure an item is on the page, undoing only what hides it. */
  const uncover = useCallback(
    (id: ItemId) => {
      if (!page.matching.some((item) => item.id === id)) clearFilters();
      if (![...page.main, ...page.rest, ...page.done].some((item) => item.id === id)) change({ allDone: true });
    },
    [page, clearFilters, change],
  );

  return { arrangement, usual, change, clearFilters, uncover, groups, tags, dueCounts, ...page };
}

export type ArrangementState = ReturnType<typeof useArrangement>;
