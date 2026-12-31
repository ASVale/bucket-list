import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { font } from '@/theme/fonts';

import { catalogue } from '../catalogue';
import { Drawn, Words } from './Drawn';
import { tapeSheet } from './draw/board';
import { evenWidth, LABEL_LEADING, linesFor } from './lettering';
import type { Metrics } from './metrics';
import { C } from './palette';

const SAYS = catalogue['shadow-board'].howToTick;

/** How big the strip of tape is that says how a job is ticked off. */
export function howToSize(m: Metrics) {
  const size = 15.5 * m.text;
  const most = Math.min(m.usable - 6, 620 * m.text) - 24;
  const lines = linesFor(SAYS, most / size);
  const across = lines === 1 ? oneLine(size, most) : evenWidth(SAYS, size, most, lines);
  return { size, across: Math.ceil(across) + 6, w: Math.ceil(across) + 28, h: Math.ceil(lines * size * LABEL_LEADING) + 9 };
}

/** The width of it on one line. */
const oneLine = (size: number, most: number) => {
  let width = most;
  while (width > 60 && linesFor(SAYS, (width - 4) / size) === 1) width -= 4;
  return width;
};

/** Stuck across the top of the board, and it stays there. */
export const HowTo = memo(function HowTo({ metrics: m, fit: { size, across, w, h } }: { metrics: Metrics; fit: ReturnType<typeof howToSize> }) {
  return (
    <View style={[styles.strip, { left: (m.width - w) / 2, width: w, height: h }]}>
      <Drawn sheet={tapeSheet(w, h, 1)} />
      <Words style={[styles.words, { width: across, fontSize: size, lineHeight: size * LABEL_LEADING }]}>{SAYS}</Words>
    </View>
  );
});

const styles = StyleSheet.create({
  strip: { position: 'absolute', top: 7, alignItems: 'center', justifyContent: 'center' },
  words: { fontFamily: font.barlow.semibold, color: C.ink, textAlign: 'center' },
});
