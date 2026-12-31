import type { CollectionId } from '@/core';
import { useListMeta } from '@/state/useList';

/** Whether this is a group's copy of a list, which is drawn in the second of its design's colours. */
export const useOurs = (id: CollectionId): boolean => useListMeta(id)?.visibility === 'group';
