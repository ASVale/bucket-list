/**
 * What a photograph is put in when it is kept with a list: each style has a
 * mount of its own, out of its own world. The beer mat and the sticker print it
 * on the object itself, so they have none; the rest have a plain print.
 */
import { type ComponentType } from 'react';
import { View } from 'react-native';

import type { FormId, ItemView } from '@/core';
import { font, type FontName } from '@/theme/fonts';
import { useFontsReady } from '@/theme/loading';

import type { Artwork } from '../useArtwork';
import { Bookplate, ChartInset, LogPage, Napkin, PinnedPrint, Programme, SheetInset } from './printed';
import type { MountProps } from './shared';
import { FilmFrame, GiftTag, Plate, Sleeve } from './things';

interface Mount {
  Draw: ComponentType<MountProps>;
  /** Width as a share of height. */
  ratio: number;
  /** All of them among what the form itself loads: a test checks. */
  fonts: readonly FontName[];
}

export const MOUNTS: Partial<Record<FormId, Mount>> = {
  'end-credits': { Draw: FilmFrame, ratio: 1.12, fonts: [font.cinzel.bold] },
  'the-hob': { Draw: Plate, ratio: 0.95, fonts: [font.gochi.regular] },
  'world-map': { Draw: PinnedPrint, ratio: 0.88, fonts: [font.jost.bold] },
  'scarf-rail': { Draw: Programme, ratio: 0.73, fonts: [font.anton.regular, font.barlow.semibold, font.barlow.bold] },
  'water-map': { Draw: ChartInset, ratio: 0.86, fonts: [font.cormorant.boldItalic] },
  'bedside-books': { Draw: Bookplate, ratio: 0.8, fonts: [font.baskerville.italic, font.fell.smallCaps] },
  'table-map': { Draw: Napkin, ratio: 0.86, fonts: [font.reenie.regular] },
  'tape-shelf': { Draw: Sleeve, ratio: 0.76, fonts: [font.marker.regular, font.archivo.bold] },
  'contour-map': { Draw: SheetInset, ratio: 0.9, fonts: [font.fell.smallCaps] },
  'fell-skyline': { Draw: LogPage, ratio: 0.86, fonts: [font.dmSerif.regular, font.caveat.semibold] },
  'parcel-pile': { Draw: GiftTag, ratio: 0.76, fonts: [font.gochi.regular] },
};

/** Under this width there is no room for the small print. */
const SMALL_UNDER = 190;

interface Room {
  width: number;
  height: number;
}

/** The size a photograph takes up in a space, mount and all. */
export function mountSize(formId: FormId, room: Room): Room {
  const ratio = MOUNTS[formId]?.ratio ?? 1;
  const width = Math.min(room.width, room.height * ratio);
  return { width: Math.round(width), height: Math.round(width / ratio) };
}

const NONE: readonly FontName[] = [];

/** A photograph in its style's mount. It is a picture: whatever holds it says whose. Only for a form with one in `MOUNTS`. */
export function MountedPhoto({ formId, item, art, room }: { formId: FormId; item: ItemView; art: Artwork | null; room: Room }) {
  const mount = MOUNTS[formId];
  const ready = useFontsReady(mount?.fonts ?? NONE);
  const { width, height } = mountSize(formId, room);
  return (
    <View style={{ width, height }} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {ready && mount ? <mount.Draw item={item} art={art} width={width} height={height} small={width < SMALL_UNDER} /> : null}
    </View>
  );
}
