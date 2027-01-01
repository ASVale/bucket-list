/** Helpers for saying what a comment is about. */
import { isOpenToOthers, type CollectionId, type ItemId } from '@/core';

import type { CommentTarget, ListSharing, UserId } from './types';

/** A stable name for a target, for caching and storage. "me" becomes `myId`. */
export function commentTargetKey(target: CommentTarget, myId: UserId): string {
  if (target.on === 'community-list') return `community:${target.listId}`;
  const where =
    'groupId' in target
      ? `group:${target.groupId}`
      : `user:${target.owner === 'me' ? myId : target.owner}`;
  return `item:${where}:${target.listId}:${target.itemId}`;
}

/**
 * Where comments on an item of one of your own lists belong, given how the
 * list is shared. Null for a list nobody else can open: show the note, not comments.
 */
export function itemCommentTarget(sharing: ListSharing, itemId: ItemId): CommentTarget | null {
  const listId: CollectionId = sharing.listId;
  if (!isOpenToOthers(sharing.visibility)) return null;
  return sharing.groupId
    ? { on: 'item', listId, itemId, groupId: sharing.groupId }
    : { on: 'item', listId, itemId, owner: 'me' };
}
