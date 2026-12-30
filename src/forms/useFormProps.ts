import { useCallback, useEffect, useMemo, useRef } from 'react';

import { pick, type ItemId, type ItemView, type PickPool } from '@/core';

import type { ListFormActions } from './contract';

/**
 * The randomiser as forms see it: `pick(pool)` rolls again on every call and
 * never repeats an item until every candidate has come up. The memory of what
 * has been offered lives here, per pool, for as long as the screen is open.
 */
export function usePicker(items: readonly ItemView[]): ListFormActions['pick'] {
  const latest = useRef(items);
  useEffect(() => {
    latest.current = items;
  }, [items]);
  const seen = useRef<Record<PickPool, ItemId[]>>({ todo: [], undone: [], done: [], both: [] });

  return useCallback((pool: PickPool = 'todo') => {
    const result = pick(latest.current, { pool, seen: seen.current[pool] });
    seen.current[pool] = result.seen;
    return result.item;
  }, []);
}

/** Split a list of views into the pieces `ListFormProps` asks for. */
export function useSplit(items: ItemView[]) {
  return useMemo(
    () => ({
      todo: items.filter((item) => item.status === 'todo'),
      shortlist: items.filter((item) => item.shortlisted),
      rest: items.filter((item) => item.status === 'todo' && !item.shortlisted),
      done: items.filter((item) => item.status === 'done'),
    }),
    [items],
  );
}
