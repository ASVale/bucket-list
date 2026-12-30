import { createElement, memo } from 'react';
import { Platform, Text, type TextProps } from 'react-native';

import { SheetImage } from '../shared/SheetImage';
import { useSheet, type Sheet } from '../shared/sheets';
import { NOW } from '../shared/turns';

interface DrawnProps {
  sheet: Sheet;
  x?: number;
  y?: number;
  opacity?: number;
  /** Paint it before everything else that is waiting. */
  first?: boolean;
}

/**
 * A drawn sheet as one plain picture. On the web React Native makes three
 * elements of every `Image`, and loads it a second time to find its size; a row
 * of the board has twenty, and has to be built while the board is sliding.
 */
const Plain = memo(function Plain({ sheet, x = 0, y = 0, opacity, first }: DrawnProps) {
  const uri = useSheet(sheet, first ? NOW : undefined);
  // Until it is painted, its flat shape.
  if (!uri) return <SheetImage sheet={sheet} x={x} y={y} opacity={opacity} first={first} />;
  return createElement('img', {
    src: uri,
    alt: '',
    'aria-hidden': true,
    draggable: false,
    // At once, in the same frame as its shape goes.
    decoding: 'sync',
    style: {
      position: 'absolute',
      left: x - sheet.pad,
      top: y - sheet.pad,
      width: sheet.w + sheet.pad * 2,
      height: sheet.h + sheet.pad * 2,
      opacity,
      pointerEvents: 'none',
    },
  });
});

export const Drawn = Platform.OS === 'web' ? Plain : SheetImage;

/**
 * Words on an object. The board works out its own sizes from the text size the
 * phone is set to (see `measure`), so they must not be scaled a second time.
 */
export function Words(props: TextProps) {
  return <Text allowFontScaling={false} {...props} />;
}
