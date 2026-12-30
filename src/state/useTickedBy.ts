import { useEffect, useEffectEvent, useMemo, useRef } from 'react';

import type { CollectionId, ItemId } from '@/core';
import type { GroupProgress } from '@/services/backend/types';

import { useSession } from './session';
import { useGroupProgress } from './social';
import { useListMeta } from './useList';

const NOBODY: Readonly<Record<ItemId, string>> = {};

/** First names of whoever ticked each item, leaving out the user's own ticks. */
export function othersTicks(
  ticks: GroupProgress['ticks'],
  myId: string | undefined,
): Readonly<Record<ItemId, string>> {
  const names: Record<ItemId, string> = {};
  for (const [itemId, { by }] of Object.entries(ticks)) {
    // `by` is null for someone who has left the group, or is blocked.
    if (by?.id !== myId || !myId) names[itemId] = by?.displayName.trim().split(/\s+/)[0] || 'Someone';
  }
  return names;
}

/**
 * Who ticked what on a list shared with a group, for forms that show it.
 * @param doneCount asks again when it changes, so ticks from both sides arrive
 */
export function useTickedBy(
  id: CollectionId,
  wanted: boolean,
  doneCount: number,
): Readonly<Record<ItemId, string>> {
  const meta = useListMeta(id);
  const myId = useSession((state) => state.profile?.id);
  const groupId = wanted && meta?.visibility === 'group' ? (meta.groupId ?? null) : null;
  const progress = useGroupProgress(groupId, id);

  const refresh = useEffectEvent(() => void progress.refresh());
  const seen = useRef(doneCount);
  useEffect(() => {
    if (seen.current === doneCount) return;
    seen.current = doneCount;
    // Several strikes in a row ask once, after the last.
    const timer = setTimeout(refresh, 400);
    return () => clearTimeout(timer);
  }, [doneCount]);

  const ticks = progress.data?.ticks;
  return useMemo(() => (groupId && ticks && myId ? othersTicks(ticks, myId) : NOBODY), [groupId, ticks, myId]);
}
