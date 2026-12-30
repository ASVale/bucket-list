import { BookFront } from '../../launcher/art/Book';
import type { DressedItemProps } from './shared';

/** A book: the front of it, in the cloth its spine has on the pile. */
export const BookItem = ({ item, width, height }: DressedItemProps) => <BookFront item={item} width={width} height={height} />;
