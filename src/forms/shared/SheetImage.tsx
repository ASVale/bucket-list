import { createElement, memo } from 'react';
import { Image, Platform, View, type ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { without } from './baseline';
import { useSheet, type Sheet } from './sheets';
import { NOW } from './turns';

/** A drawn sheet, laid so that the object (not the space round it) starts at x, y. */
export const SheetImage = memo(function SheetImage({ sheet, x = 0, y = 0, opacity, tint, first }: {
  sheet: Sheet;
  x?: number;
  y?: number;
  opacity?: number;
  tint?: ColorValue;
  /** Paint it before everything else that is waiting: it has just been picked up. */
  first?: boolean;
}) {
  const uri = useSheet(sheet, first ? NOW : undefined);
  if (!uri) return tint ? null : <Standing sheet={sheet} x={x} y={y} opacity={opacity} />;
  const place = {
    position: 'absolute',
    left: x - sheet.pad,
    top: y - sheet.pad,
    width: sheet.w + sheet.pad * 2,
    height: sheet.h + sheet.pad * 2,
    opacity,
  } as const;
  // A browser has a picture element of its own; one that is tinted still needs React Native's.
  if (PLAIN && tint === undefined) {
    return createElement('img', { src: uri, alt: '', 'aria-hidden': true, draggable: false, decoding: 'sync', style: { ...place, ...UNTOUCHED } });
  }
  return <Image accessible={false} fadeDuration={0} source={{ uri }} resizeMode="stretch" style={[place, { tintColor: tint }]} />;
});

/**
 * In a browser React Native makes three elements of every `Image` and loads the
 * picture a second time to find out its size, and a form has dozens of sheets
 * on show. A sheet's size is known and it is stretched to it, so one plain
 * `<img>` shows the same thing; `decoding: 'sync'` puts it up in the frame its
 * flat shape goes, with no gap between them.
 */
const PLAIN = Platform.OS === 'web' && !without('img');
/** As React Native's was: not to be dragged off, picked out as text or held for a menu. */
const UNTOUCHED = { userSelect: 'none', WebkitUserDrag: 'none', WebkitTouchCallout: 'none' } as const;

/** Its shape in one flat colour, until it has been painted. */
function Standing({ sheet: { w, h, stand }, x, y, opacity }: { sheet: Sheet; x: number; y: number; opacity?: number }) {
  if (!stand) return null;
  const { colour, radius, shape } = stand;
  const place = { position: 'absolute', left: x, top: y, width: w, height: h, opacity } as const;
  if (!shape) return <View pointerEvents="none" style={[place, { backgroundColor: colour, borderRadius: radius }]} />;
  return (
    <View pointerEvents="none" style={place}>
      <Svg width={w} height={h} viewBox={`0 0 ${shape.w} ${shape.h}`}>
        {shape.parts.map(({ d, stroke, colour: own = colour }) => (
          <Path key={d} d={d} fill={stroke ? 'none' : own} stroke={stroke ? own : undefined} strokeWidth={stroke} />
        ))}
      </Svg>
    </View>
  );
}
