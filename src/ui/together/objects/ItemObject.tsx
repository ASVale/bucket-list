import { memo, type ComponentType } from 'react';
import { View } from 'react-native';

import type { Collection, FormId, ItemView } from '@/core';
import { useObjectFonts } from '@/theme/loading';

import { BookItem } from './BookItem';
import { CardItem } from './CardItem';
import { CountryItem } from './CountryItem';
import { CreditItem } from './CreditItem';
import { FellItem } from './FellItem';
import { FlapItem } from './FlapItem';
import { HillItem } from './HillItem';
import { MatItem } from './MatItem';
import { PanItem } from './PanItem';
import { ParcelItem } from './ParcelItem';
import { PlaceItem } from './PlaceItem';
import { ScarfItem } from './ScarfItem';
import { SMALL_UNDER, sizeIn, type DressedItemProps, type ItemObjectProps, type Size } from './shared';
import { SlateItem } from './SlateItem';
import { StickerItem } from './StickerItem';
import { TapeItem } from './TapeItem';
import { TicketItem } from './TicketItem';
import { VialItem } from './VialItem';
import { WaterItem } from './WaterItem';

const OBJECTS: Partial<Record<FormId, ComponentType<ItemObjectProps>>> = {
  'cinema-tickets': TicketItem,
  'chalkboard-menu': SlateItem,
  'departure-board': FlapItem,
  'sticker-album': StickerItem,
  'beer-mats': MatItem,
  'water-vials': VialItem,
};

/** The eleven drawn from the thing alone. */
export const DRESSED: Partial<Record<FormId, ComponentType<DressedItemProps>>> = {
  'end-credits': CreditItem,
  'the-hob': PanItem,
  'world-map': CountryItem,
  'scarf-rail': ScarfItem,
  'water-map': WaterItem,
  'bedside-books': BookItem,
  'table-map': PlaceItem,
  'tape-shelf': TapeItem,
  'contour-map': HillItem,
  'fell-skyline': FellItem,
  'parcel-pile': ParcelItem,
};

/**
 * One thing on a list as the object it would be in that list's world: a film is
 * a ticket, a pub a beer mat, anything else an index card. Drawn as large as
 * sits well in the room it is given; `sizeIn` says how large that is. It is a
 * picture, so whatever holds it must say its name.
 */
export const ItemObject = memo(function ItemObject({
  collection,
  item,
  room,
  plain = false,
}: {
  collection: Collection;
  item: ItemView;
  room: Size;
  /** For pages with many of them: no grain, which is a canvas each. */
  plain?: boolean;
}) {
  const ready = useObjectFonts(collection.formId);
  const { width, height } = sizeIn(collection.formId, room);
  const small = width < SMALL_UNDER;
  const Shape = OBJECTS[collection.formId] ?? DRESSED[collection.formId] ?? CardItem;
  return (
    <View
      style={{ width, height }}
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {ready ? (
        <Shape collection={collection} item={item} width={width} height={height} small={small} plain={plain || small} />
      ) : null}
    </View>
  );
});
