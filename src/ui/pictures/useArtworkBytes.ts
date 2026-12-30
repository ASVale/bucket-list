import { useMemo } from 'react';

import type { ItemView } from '@/core';
import { artworkFor, type ArtworkKind } from '@/data/artwork';
import { readBundled } from '@/services/pictures/bundled';
import { read as readPicture } from '@/services/pictures/look';

export interface ArtworkBytes {
  /** The same for the same picture, and never for another. */
  key: string;
  /** Null when there is nothing there to read. */
  read: () => Promise<Uint8Array | null>;
}

/** `useArtwork` for a form that draws its picture itself. */
export function useArtworkBytes(item: ItemView, kind: ArtworkKind): ArtworkBytes | null {
  const own = item.picture?.id;
  const bundled = artworkFor(kind, item.id);
  return useMemo(() => {
    const plain = async () => (bundled === undefined ? null : readBundled(bundled));
    if (own) return { key: own, read: async () => (await readPicture(own, 'small').catch(() => null)) ?? plain() };
    return bundled === undefined ? null : { key: `${kind}-${item.id}`, read: plain };
  }, [own, bundled, kind, item.id]);
}
