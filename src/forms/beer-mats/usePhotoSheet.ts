import { useEffect, useMemo, useState } from 'react';

import type { ItemView } from '@/core';
import { useArtworkBytes } from '@/ui/pictures/useArtworkBytes';

import { knownPhotoSheet, printPhoto } from './draw/photo';
import type { Sheet } from './draw/sheet';
import type { MatDesign } from './palette';

/**
 * An item's mat with its picture printed on it. Null for one with no picture,
 * which has its own drawing; 'waiting' while the picture is fetched and printed.
 */
export function usePhotoSheet(item: ItemView, design: MatDesign, size: number): Sheet | 'waiting' | null {
  const art = useArtworkBytes(item, 'pub-signs');
  const key = art?.key;
  const read = art?.read;
  const [printed, setPrinted] = useState<{ for: string; sheet: Sheet | null } | null>(null);
  const wanted = key ? `${key}/${size}` : null;
  // Looked for on every draw: the sheets are kept in a limited cupboard.
  const known = key ? knownPhotoSheet(design, key, size) : undefined;
  const missing = wanted !== null && !known && printed?.for !== wanted;
  useEffect(() => {
    if (!missing || !read || !key || !wanted) return;
    let live = true;
    const settle = (sheet: Sheet | null) => live && setPrinted({ for: wanted, sheet });
    read()
      .then((bytes) => settle(live && bytes ? printPhoto(design, key, bytes, size) : null))
      .catch(() => settle(null));
    return () => {
      live = false;
    };
  }, [missing, read, key, wanted, design, size]);
  return useMemo(() => {
    if (wanted === null) return null;
    if (known) return known;
    return printed?.for === wanted ? printed.sheet : 'waiting';
  }, [wanted, known, printed]);
}
