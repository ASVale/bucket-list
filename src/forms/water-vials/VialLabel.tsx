import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';

import type { Metrics } from './layout';
import { lookOf, shortName, tempOf } from './look';
import { palette } from './palette';

/**
 * What is written under a vial. A water that has been swum has a proper paper
 * label with its temperature; one still waiting has only its name, in pencil.
 */
export function VialLabel({
  item,
  m,
  filled = item.status === 'done',
}: {
  item: ItemView;
  m: Metrics;
  filled?: boolean;
}) {
  const temp = tempOf(item);
  const name = shortName(item);
  // One size for the whole rack, set by the column; only a name that would not
  // fit on one line is set smaller, and past a point it is cut instead.
  const room = Math.min(m.pitch, 100) - 14;
  const text = grown(useWindowDimensions().fontScale, PAINTED);
  const larger = text > 1;
  // In larger letters the longest word decides, so that none is broken in two.
  const longest = Math.max(...name.split(/[\s-]+/).map((word) => word.length));
  const usual = Math.min(12.5, room / 6, Math.max(9, room / (name.length * 0.57)));
  const size = larger ? Math.max(usual / text, Math.min(12.5, room / 6, (m.pitch - 13) / (longest * 0.66 * text))) : usual;
  const lean = (lookOf(item).seed - 0.5) * 2.6;

  if (!filled) {
    return (
      <View style={styles.bare}>
        <Text
          numberOfLines={2}
          maxFontSizeMultiplier={PAINTED}
          style={[styles.name, styles.waiting, { fontSize: size, lineHeight: size * 1.22 }]}>
          {name}
        </Text>
      </View>
    );
  }
  return (
    <View style={[styles.paper, { transform: [{ rotate: `${lean.toFixed(2)}deg` }] }]}>
      <Text
        numberOfLines={temp && !larger ? 1 : 2}
        maxFontSizeMultiplier={PAINTED}
        style={[styles.name, { fontSize: size, lineHeight: size * 1.22 }]}>
        {name}
      </Text>
      {temp ? (
        <Text maxFontSizeMultiplier={PAINTED} style={styles.temp}>
          {temp}
        </Text>
      ) : null}
    </View>
  );
}

/** A manila tag tied round the neck of the vial at the top of the queue. */
export function NextTag({ m }: { m: Metrics }) {
  const { radius, rimY, pitch } = m;
  const text = grown(useWindowDimensions().fontScale, PAINTED);
  const knotX = pitch / 2 + radius * 0.72;
  const knotY = rimY + radius * 0.46;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Two turns of string round the neck. */}
      {[0, 2.6].map((offset) => (
        <View
          key={offset}
          style={[
            styles.string,
            { left: pitch / 2 - radius, top: knotY - 3 + offset, width: radius * 2, height: 4 },
          ]}
        />
      ))}
      <View
        style={[
          styles.tail,
          { left: knotX, top: knotY, height: radius * 0.62, transformOrigin: 'top' },
        ]}
      />
      <View style={[styles.tag, { left: knotX - 21 * text, top: knotY + radius * 0.5, width: 36 * text }]}>
        <View style={styles.eyelet} />
        <Text maxFontSizeMultiplier={PAINTED} style={styles.tagText}>
          next
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bare: { paddingTop: 5, paddingHorizontal: 3, alignItems: 'center' },
  paper: {
    marginHorizontal: 3,
    paddingTop: 5,
    paddingBottom: 5,
    paddingHorizontal: 3,
    alignItems: 'center',
    backgroundColor: palette.paper,
    borderRadius: 1.5,
    boxShadow: '0px 0px 0px 0.5px rgba(120, 112, 86, 0.28), 1px 2px 3px rgba(23, 59, 68, 0.2)',
  },
  name: { fontFamily: font.inter.semibold, color: palette.ink, textAlign: 'center' },
  waiting: { fontFamily: font.inter.medium, color: palette.soft },
  temp: {
    fontFamily: font.mono.medium,
    fontSize: 10.5,
    lineHeight: 14,
    color: palette.soft,
  },
  string: {
    position: 'absolute',
    borderBottomWidth: 1.2,
    borderColor: palette.string,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  tail: {
    position: 'absolute',
    width: 1.2,
    backgroundColor: palette.string,
    transform: [{ rotate: '6deg' }],
  },
  tag: {
    position: 'absolute',
    paddingTop: 6,
    paddingBottom: 1,
    alignItems: 'center',
    backgroundColor: palette.manila,
    borderWidth: 0.5,
    borderColor: palette.manilaEdge,
    borderRadius: 2,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    transform: [{ rotate: '7deg' }],
    boxShadow: '1px 2px 3px rgba(23, 59, 68, 0.28)',
  },
  eyelet: {
    position: 'absolute',
    top: 2.5,
    width: 4.5,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: '#8A6A3A',
    borderWidth: 1,
    borderColor: '#C9A766',
  },
  tagText: {
    fontFamily: font.caveat.bold,
    fontSize: 15,
    lineHeight: 17,
    color: '#4A3B22',
  },
});
