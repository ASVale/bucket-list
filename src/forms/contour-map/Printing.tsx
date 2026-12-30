import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { Camera } from '@/maps/canvas/useCamera';

import { SheetImage } from '../shared/SheetImage';
import { useSheet } from '../shared/sheets';
import { coarse } from './decode';
import { STRIP, type Furniture } from './furniture';
import type { Layout } from './layout';
import { Lines } from './Lines';
import { colour } from './palette';
import { wholeSheet } from './print';
import type { FaceOf } from './Printed';
import { sheet } from './sheet';

/**
 * All that is printed, under everything that is drawn by hand. It waits for its
 * own picture, so that the hills and their names are not drawn again when it comes.
 */
export const Printing = memo(function Printing({ layout, of, face, camera }: { layout: Layout; of: Furniture; face: FaceOf & { ready: boolean }; camera: Camera }) {
  const { map } = layout;
  const { k, tx, ty } = camera;
  const whole = useMemo(() => wholeSheet(layout, of, face), [layout, of, face]);
  const printed = useSheet(whole) !== '';
  // From its middle, as a view is scaled.
  const moved = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.get() + ((k.get() - 1) * map.w) / 2 }, { translateY: ty.get() + ((k.get() - 1) * map.h) / 2 }, { scale: k.get() },
    ],
  }));
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.print, { width: map.w, height: map.h }, moved]}>
        <SheetImage sheet={whole} />
        {printed ? null : <Outline layout={layout} />}
      </Animated.View>
      <Lines layout={layout} of={of} face={face} camera={camera} shown={printed} />
    </>
  );
});

/** Units between the points that are kept: well under a point apart on the whole sheet. */
const STEP = 90;
let land: { others: string; britain: string } | null = null;

/** The sea and the land and nothing more: what is there at once, while the rest is being printed. */
export const Outline = memo(function Outline({ layout: { frame, origin, s } }: { layout: Layout }) {
  const [x, y] = [frame.x0 + STRIP, frame.y0 + STRIP];
  const [width, height] = [frame.x1 - STRIP - x, frame.y1 - STRIP - y];
  land ??= { others: coarse(sheet.others, STEP), britain: coarse(sheet.britain, STEP) };
  const place = `translate(${origin.x - x} ${origin.y - y}) scale(${s})`;
  return (
    <View style={[styles.room, { left: x, top: y, width, height }]}>
      <Svg width={width} height={height}>
        <Path d={land.others} transform={place} fill={colour.abroad} />
        <Path d={land.britain} transform={place} fill={colour.land} />
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({
  print: { position: 'absolute', left: 0, top: 0 },
  room: { position: 'absolute', overflow: 'hidden', backgroundColor: colour.sea },
});
