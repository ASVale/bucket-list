import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { SheetImage } from '../shared/SheetImage';
import { boardSheet, hookSheet, wallSheet } from './draw/room';
import { COURSES, RAIL } from './metrics';

/** A stretch of the brickwork, from `top` down the wall, so that the courses run on from one stretch to the next. */
export const Wall = memo(function Wall({ width, height, top = 0 }: { width: number; height: number; top?: number }) {
  const sheet = wallSheet(width);
  const over = top % COURSES;
  const count = Math.ceil((height + over) / COURSES);
  return (
    <View pointerEvents="none" style={[styles.wall, { width, height }]}>
      {Array.from({ length: count }, (_, at) => <SheetImage key={at} sheet={sheet} y={at * COURSES - over} />)}
    </View>
  );
});

/** The board, and its hooks. */
export const Rail = memo(function Rail({ width, cell, across }: { width: number; cell: number; across: number }) {
  const from = (width - cell * across) / 2;
  return (
    <View pointerEvents="none" style={styles.rail}>
      <SheetImage sheet={boardSheet(width + 24, RAIL.h)} x={-12} />
      {Array.from({ length: across }, (_, at) => <SheetImage key={at} sheet={hookSheet()} x={from + cell * (at + 0.5) - 8} y={1} />)}
    </View>
  );
});

const styles = StyleSheet.create({
  wall: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
  rail: { position: 'absolute', left: 0, top: RAIL.y, right: 0, height: RAIL.h },
});
