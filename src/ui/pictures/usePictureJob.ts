import { useEffect, useRef, useState } from 'react';

import { allPicturesOf, startCrop, type CollectionId, type ItemPicture, type ItemView, type PictureCrop, type Visit } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import {
  bringIn,
  choosePicture,
  discardPicture,
  findPicture,
  forgetPictures,
  keepPicture,
  NoRoomError,
  PictureError,
  takePicture,
  type BadPicture,
  type Negative,
} from '@/services/pictures';
import { getCollection, useStore } from '@/state/store';

/** What is on the bench: a picture just taken or chosen, or the one the item has. */
export interface OnBench extends Negative {
  kept: boolean;
}
export type Trouble = { kind: 'refused'; ask: boolean } | { kind: 'said'; text: string };

const BAD: Record<BadPicture, string> = {
  'too-big': 'That picture is too big to bring in. One under 60 MB will do.',
  'too-small': 'That picture is too small to print. Try a larger one.',
  unreadable: 'That picture could not be opened. A JPEG or a PNG will always do.',
};
const NO_ROOM = 'There is no room for another picture. You can remove some in Settings, under Privacy, then Your pictures.';
const NOT_KEPT = 'It could not be kept. This device may be short of room. Nothing has changed.';

/**
 * Taking, choosing, cutting, keeping and removing one picture: an item's own, or
 * with `visit` the one from a later visit.
 */
export function usePictureJob(listId: CollectionId, item: ItemView, visit?: Visit) {
  const { picture } = visit ?? item;
  /** Put it where it belongs, or take it off. */
  const file = (made?: ItemPicture) =>
    visit
      ? useStore.getState().editVisit(listId, item.id, visit.id, { picture: made })
      : useStore.getState().setPictures(listId, item.id, made ? [made] : []);
  const [bench, setBench] = useState<OnBench | null>(null);
  const [crop, setCrop] = useState<PictureCrop>({ x: 0, y: 0, side: 1 });
  const [busy, setBusy] = useState<'choosing' | 'keeping' | null>(null);
  const [trouble, setTrouble] = useState<Trouble | null>(null);
  /** The file on the bench that is nobody's yet, to throw away if it is not kept. */
  const loose = useRef<string | null>(null);
  const gone = useRef(false);

  const putAway = () => {
    if (loose.current) discardPicture(loose.current);
    loose.current = null;
  };
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      putAway();
    };
  }, []);

  // The one it has already, laid out as it was cut. Not over a new one.
  const [looked, setLooked] = useState(!picture);
  useEffect(() => {
    if (!picture) return;
    let live = true;
    const lay = (uri: string | null) => {
      if (!live) return;
      setLooked(true);
      if (!uri || loose.current) return;
      setBench({ uri, width: picture.width, height: picture.height, kept: true });
      setCrop(picture.crop);
    };
    findPicture(picture.id, 'whole').then(lay, () => lay(null));
    return () => {
      live = false;
    };
  }, [picture]);

  const get = async (from: 'camera' | 'library') => {
    if (busy) return;
    setTrouble(null);
    setBusy('choosing');
    try {
      const picked = await (from === 'camera' ? takePicture() : choosePicture());
      if (picked.kind === 'refused') setTrouble({ kind: 'refused', ask: picked.ask });
      if (picked.kind === 'unavailable') {
        setTrouble({ kind: 'said', text: from === 'camera' ? 'The camera would not open. You can choose a picture instead.' : 'Your pictures would not open. Try again.' });
      }
      if (picked.kind !== 'picked') return;
      const negative = await bringIn(picked.chosen);
      if (gone.current) return discardPicture(negative.uri);
      putAway();
      loose.current = negative.uri;
      setBench({ ...negative, kept: false });
      setCrop(startCrop(negative.width, negative.height));
      haptic.tap();
    } catch (error) {
      setTrouble({ kind: 'said', text: BAD[error instanceof PictureError ? error.why : 'unreadable'] });
    } finally {
      setBusy(null);
    }
  };

  /** True once it is printed. */
  const keep = async (): Promise<boolean> => {
    if (!bench || busy) return false;
    setTrouble(null);
    setBusy('keeping');
    try {
      const made = await keepPicture(bench, crop, { replacing: picture, again: bench.kept });
      const entries = () => useStore.getState().trackers[listId]?.entries;
      if (getCollection(listId)) file(made);
      // The list may have gone meanwhile: then it is nobody's.
      if (!allPicturesOf(entries()?.[item.id]).some(({ id }) => id === made.id)) {
        await forgetPictures([made.id]);
        setTrouble({ kind: 'said', text: NOT_KEPT });
        return false;
      }
      haptic.thud();
      return true;
    } catch (error) {
      const text = error instanceof NoRoomError ? NO_ROOM : error instanceof PictureError ? BAD[error.why] : NOT_KEPT;
      setTrouble({ kind: 'said', text });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const remove = () => {
    putAway();
    setBench(null);
    haptic.warned();
    file();
  };

  return { bench, crop, setCrop, busy, trouble, setTrouble, looked, get, keep, remove };
}

export type PictureJob = ReturnType<typeof usePictureJob>;
