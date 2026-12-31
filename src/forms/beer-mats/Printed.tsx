import { createElement, memo } from 'react';
import { Platform, Text, type TextProps } from 'react-native';

import { SheetImage } from '../shared/SheetImage';
import { useSheet, type Sheet } from '../shared/sheets';
import { NOW } from '../shared/turns';

interface PrintedProps {
  sheet: Sheet;
  x?: number;
  y?: number;
  opacity?: number;
  /** Paint it before everything else that is waiting. */
  first?: boolean;
}

/**
 * A drawn sheet as one plain picture. On the web React Native makes three
 * elements of every `Image`, and loads it a second time to find its size; and the mats
 * further along have to be laid out while the bar is sliding.
 */
const Plain = memo(function Plain({ sheet, x = 0, y = 0, opacity, first }: PrintedProps) {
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

/** A drawn sheet, laid so that the object (not its padding) starts at x, y. */
export const Printed = Platform.OS === 'web' ? Plain : SheetImage;

/**
 * Words printed or written on an object. The object grows with the system text size
 * (`Metrics.grown`) and its words with it, so the size they are given is the one they are to be.
 */
export function Words(props: TextProps) {
  return <Text allowFontScaling={false} {...props} />;
}

