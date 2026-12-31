import type { FormId } from '@/core';
import type { CommunityListSummary } from '@/services/backend/types';

import { communityLook } from '../onboarding/looks';
import type { ObjectLook } from '../styles/previewData';

/** Low, wide objects: a strip of film, a wall map, a skyline. */
const LOW: Partial<Record<FormId, number>> = { 'cinema-tickets': 88, 'departure-board': 94, 'end-credits': 88, 'world-map': 110, 'fell-skyline': 96 };

export const objectHeight = (formId: FormId, room: number) => Math.min(room, LOW[formId] ?? 116);

/** A list as its picture, with nothing said about anyone's progress. */
export function listLook(list: CommunityListSummary, formId: FormId = list.formId): ObjectLook {
  return { ...communityLook({ ...list, formId }), stats: null };
}
