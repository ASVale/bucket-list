import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';

import type { SharedListSummary } from '@/services/backend/types';
import { useStore } from '@/state/store';

/**
 * Which of somebody's lists you keep too. A ready-made set you have made your
 * own is not one of them, although it stayed where it was: its items are yours
 * to change, so ticks on the two do not mean the same.
 */
export function useInCommon(lists: readonly SharedListSummary[] | undefined): SharedListSummary[] {
  const yours = useStore(
    useShallow((state) => (lists ?? []).filter(({ listId }) => state.meta[listId]?.origin === 'own').map(({ listId }) => listId)),
  );
  return useMemo(() => (lists ?? []).filter((list) => list.inCommon && !yours.includes(list.listId)), [lists, yours]);
}
