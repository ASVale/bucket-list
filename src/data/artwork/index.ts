/** Artwork the owner of the app holds the rights to: see assets/licensed/README.md. Empty unless they add some. */
import { ARTWORK } from './generated';
import type { ArtworkKind } from './types';

export type { ArtworkIndex, ArtworkKind } from './types';

export const artworkFor = (kind: ArtworkKind, itemId: string): number | undefined =>
  Object.hasOwn(ARTWORK[kind], itemId) ? ARTWORK[kind][itemId] : undefined;
