import { memo, useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import type { ItemView } from '@/core';

import { SheetImage } from '../shared/SheetImage';
import type { Sheet } from '../shared/sheets';
import { panParts } from './draw/pans';
import { Laid, type Wait } from './Laid';
import { foodOf, turnOf, vesselOf } from './look';

/** A dish in its pan, lid on or off. The lid comes off when `open` turns true. */
export const Pan = memo(function Pan({ item, size, open, first, wait }: { item: ItemView; size: number; open?: boolean; first?: boolean; wait?: Wait }) {
  const pan = panParts(item.id, vesselOf(item.title), turnOf(item.id), foodOf(item.title), item.title, size);
  const parts = open ? pan.open() : [pan.shut()];
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      {parts.map(({ sheet, x, y, stand }) => <Laid key={sheet.key} sheet={sheet} x={x} y={y} stand={stand} first={first || open} wait={wait} />)}
      {open ? <LidOff sheet={pan.lid()} size={size} /> : null}
    </View>
  );
});

function LidOff({ sheet, size }: { sheet: Sheet; size: number }) {
  const still = useReducedMotion();
  const off = useSharedValue(0);
  useEffect(() => off.set(withTiming(1, { duration: still ? 60 : 300, easing: Easing.out(Easing.cubic) })), [off, still]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - Math.max(0, off.value - 0.35) / 0.65,
    transform: [{ translateX: -off.value * size * 0.34 }, { translateY: -off.value * size * 0.42 }, { rotate: `${-off.value * 34}deg` }, { scale: 1 + off.value * 0.12 }],
  }));
  return <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size }, style]}><SheetImage sheet={sheet} first /></Animated.View>;
}
