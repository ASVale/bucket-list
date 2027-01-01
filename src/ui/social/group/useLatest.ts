import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';

import type { CollectionId, ItemId } from '@/core';
import { commentTargetKey, getBackend } from '@/services/backend';
import { socialCache } from '@/services/backend/cache';
import type { Comment, CommentTarget, Page } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { useCommentCounts } from '@/state/social';

import { worthALook } from './order';

export interface Latest {
  itemId: ItemId;
  comment: Comment;
}

/**
 * The last thing said on a group's list, or null: the newest of what was said about a few
 * things, for a service that does not send it with the list. Null for one that does.
 */
export function useLatestComment(groupId: string | null, listId: CollectionId, lastTicked: ItemId | undefined): Latest | null {
  const userId = useSession((state) => state.session?.userId);
  const { data: counts } = useCommentCounts(groupId, listId);
  const ids = worthALook(counts ?? {}, lastTicked).join('\n');
  const keys = useMemo(
    () => (userId && groupId && ids ? ids.split('\n') : []).map((itemId) => {
      const target: CommentTarget = { on: 'item', groupId: groupId!, listId, itemId };
      return { itemId, target, key: `comments/${commentTargetKey(target, userId!)}` };
    }),
    [userId, ids, groupId, listId],
  );
  useEffect(() => {
    for (const { key, target } of keys) void socialCache.load(key, () => getBackend().comments.list(target, { cursor: null }));
  }, [keys]);
  const subscribe = useCallback((listener: () => void) => {
    const stops = keys.map(({ key }) => socialCache.subscribe(key, listener));
    return () => stops.forEach((stop) => stop());
  }, [keys]);
  // The newest is first on each page. A comment is the same object until it changes, so this is still.
  const read = () => {
    let latest: Comment | null = null;
    for (const { key } of keys) {
      const [first] = socialCache.read<Page<Comment>>(key).data?.items ?? [];
      if (first && (!latest || Date.parse(first.createdAt) > Date.parse(latest.createdAt))) latest = first;
    }
    return latest;
  };
  const comment = useSyncExternalStore(subscribe, read, read);
  return useMemo(() => {
    const at = comment && keys.find(({ key }) => socialCache.read<Page<Comment>>(key).data?.items.includes(comment));
    return comment && at ? { itemId: at.itemId, comment } : null;
  }, [comment, keys]);
}
