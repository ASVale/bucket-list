import { useCallback, useEffect, useRef, useState } from 'react';

import type { AlsoTicked, ItemId, ItemView } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { moment } from '@/forms/shared/moments';
import type { PersonCard } from '@/services/backend/types';
import { useGroupProgress } from '@/state/social';
import { useStore } from '@/state/store';
import { useList, type ListState } from '@/state/useList';

import { announce } from '../../a11y/announce';
import { useMe } from '../Chain';
import { inHeldOrder } from './order';
import { asList, onDay } from './words';

export interface Ticked {
  /** Undefined until the group has been heard. Null when they have left, or are blocked. */
  by: PersonCard | null | undefined;
  at: string;
}

/**
 * Who has ticked what on a group's list, and ticking it for them all.
 *
 * Whether a thing is done is for the list on the device to say, which has a tick the
 * moment it is made and with no connection. Who made it comes from the group, and
 * until that is heard one the group does not know of is taken for one's own.
 */
export function useGroupList(groupId: string | null, listId: string) {
  const list = useList(listId);
  const progress = useGroupProgress(groupId, listId);
  const me = useMe();
  const refresh = useRef(progress.refresh);
  useEffect(() => {
    refresh.current = progress.refresh;
  });

  const tickOf = (item: Pick<ItemView, 'id' | 'status' | 'doneAt'>): Ticked | null => {
    if (item.status !== 'done') return null;
    return progress.data?.ticks[item.id] ?? { by: progress.data ? me : undefined, at: item.doneAt ?? new Date().toISOString() };
  };
  const tick = useCallback((itemId: ItemId, at?: string): AlsoTicked | null => {
    const store = useStore.getState();
    const also = store.tick(listId, itemId, at ? new Date(at) : undefined);
    moment('ticked');
    haptic.ticked();
    announce(also ? `Ticked. ${alsoLine(also.title)}` : 'Ticked');
    void refresh.current();
    return also;
  }, [listId]);
  const untick = useCallback((itemId: ItemId) => {
    useStore.getState().untick(listId, itemId);
    haptic.warned();
    announce('Not ticked');
    void refresh.current();
  }, [listId]);

  return { list, progress, tickOf, tick, untick };
}

export const alsoLine = (title: string): string => `Also ticked on your own ${asList(title)}`;

/** Asked before a tick somebody else made is taken off. */
export const takeOffLine = (title: string, by: string, at: string, now: Date): string =>
  `${by.charAt(0).toUpperCase() + by.slice(1)} ticked ${title}, ${onDay(at, now)}. Taking it off puts it back to do for everyone in the group.`;

/**
 * What is still to do, in an order that holds still: a thing just ticked stays where
 * it was, ticked, until the page is left, and one just added comes first.
 */
export function useHeldOrder(list: ListState | null): { shown: ItemView[]; hold: (id: ItemId) => void; let: (id: ItemId) => void } {
  const [first, setFirst] = useState<readonly ItemId[] | null>(list ? list.todo.map(({ id }) => id) : null);
  if (first === null && list) setFirst(list.todo.map(({ id }) => id));
  const [held, setHeld] = useState<readonly ItemId[]>([]);
  return {
    shown: inHeldOrder(list?.items ?? [], first ?? [], held),
    hold: (id) => setHeld((was) => [...was, id]),
    let: (id) => setHeld((was) => was.filter((one) => one !== id)),
  };
}
