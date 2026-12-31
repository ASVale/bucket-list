import { router } from 'expo-router';

import { hasDraft, useDraft } from '../newlist/draft';
import type { HomeTab } from './homeStore';

/**
 * Start a list from one of the tabs, or from anywhere else. From Errands it begins as a list to be used
 * again, which is never a bucket list; what sort it is can be changed as it is
 * made. A name that says what it is about settles that by itself, and a list half
 * made before is carried on with as it was.
 */
export function startList(tab?: HomeTab, title?: string): void {
  forgetSort();
  const draft = useDraft.getState();
  if (tab === 'errands' && !title && !hasDraft(draft)) draft.setKind('checklist');
  router.push((title ? `/new?title=${encodeURIComponent(title)}` : '/new') as never);
}

/** A sort chosen for a list that was never begun says nothing about the next one. */
export function forgetSort(): void {
  const draft = useDraft.getState();
  if (draft.kind && !hasDraft(draft)) draft.clear();
}
