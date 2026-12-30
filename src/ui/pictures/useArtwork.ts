import { createContext, use, useEffect, useMemo, useState } from 'react';
import type { ImageSourcePropType } from 'react-native';

import type { ItemPicture, ItemView, PictureCrop } from '@/core';
import { artworkFor, type ArtworkKind } from '@/data/artwork';
// Straight from where they are looked up: a form has no use for the camera, or for how pictures are kept.
import { find, peek } from '@/services/pictures/look';
import type { Part } from '@/services/pictures/shelf.types';

/** Something to print on an object. Draw it with `Art`. */
export interface Artwork {
  source: ImageSourcePropType;
  /** It came with the app, so it is artwork with a shape of its own and not a photograph. */
  bundled?: true;
  /** Only a part of it is meant: a picture still being cut. */
  cut?: { width: number; height: number; crop: PictureCrop };
}

/** A picture's address: undefined while it is looked for, null when it has gone. */
export function usePictureUri(picture: ItemPicture | undefined, part: Part = 'small'): string | null | undefined {
  const id = picture?.id;
  const known = useMemo(() => (id ? peek(id, part) : null), [id, part]);
  const [found, setFound] = useState<{ id: string; uri: string | null } | null>(null);
  useEffect(() => {
    if (!id || known !== undefined) return;
    let live = true;
    const settle = (uri: string | null) => live && setFound({ id, uri });
    find(id, part).then(settle, () => settle(null));
    return () => {
      live = false;
    };
  }, [id, part, known]);
  if (known !== undefined) return known;
  return found && found.id === id ? found.uri : undefined;
}

/** The picture being cut, shown on its own object before it is kept. */
export const TryOut = createContext<{ itemId: string; art: Artwork } | null>(null);

/**
 * What to print on an item's object: the person's own picture, or the artwork
 * the app came with, or null for the object's own drawing. 'waiting' for the
 * moment it takes to find a picture: leave its place blank rather than show
 * the drawing and swap it.
 */
export function useArtwork(item: ItemView, kind?: ArtworkKind): Artwork | 'waiting' | null {
  const trying = use(TryOut);
  const uri = usePictureUri(item.picture);
  const bundled = kind ? artworkFor(kind, item.id) : undefined;
  return useMemo(() => {
    if (trying?.itemId === item.id) return trying.art;
    if (uri) return { source: { uri } };
    if (uri === undefined) return 'waiting';
    return bundled === undefined ? null : { source: bundled, bundled: true };
  }, [trying, uri, bundled, item.id]);
}
