import { useCallback } from 'react';

import { keepWritten, personalOf, type ItemView } from '@/core';
import { useListMeta } from '@/state/useList';
import { useStore } from '@/state/store';

import { usePeople } from './people';
import { goingFromGroup } from './words';

/** What to say before things are taken off a group's list. Undefined for any other list, whose things take everything with them. */
export function useGoing(listId: string): ((things: readonly ItemView[]) => string) | undefined {
  const meta = useListMeta(listId);
  const groupId = meta?.visibility === 'group' ? meta.groupId : undefined;
  const { company, count } = usePeople(groupId);
  const alone = company !== null && count === 1;
  const say = useCallback((things: readonly ItemView[]) => {
    const shelf = useStore.getState();
    const own = personalOf(shelf, listId);
    // By the rule itself, so that what is said is what happens.
    const after = own && keepWritten(shelf, listId, things.map(({ id }) => id), new Date()).trackers[own].entries;
    const notes = new Map(things.map(({ id, note }) => [id, note]));
    return goingFromGroup(things, {
      alone,
      kept: after ? (id, field) => (field === 'note' ? after[id]?.note?.includes(notes.get(id) ?? '') === true : after[id]?.[field] !== undefined) : null,
    });
  }, [listId, alone]);
  return groupId ? say : undefined;
}
