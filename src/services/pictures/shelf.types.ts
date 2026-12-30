import type { PictureId } from '@/core';

/** The whole picture, for looking at and cutting again, or the small square one that is printed. */
export type Part = 'whole' | 'small';

export interface Kept {
  id: PictureId;
  /** Both parts together. */
  bytes: number;
}
