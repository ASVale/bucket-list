import { memo, use } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import type { Collection, Stats } from '@/core';
import { font } from '@/theme/fonts';
import { setName } from '@/ui/launcher/format';

import { ChromeButton } from '../shared/ChromeButton';
import { LENGTH, slipPaperSheet } from './draw/paper';
import type { SlipMetrics } from './metrics';
import { colour } from './palette';
import { capsIn, SheetImage, SmallCaps } from './SheetImage';
import { SlipWordsContext } from './wording';

/** The title page: the list's name in print, and the counts typed beside it. */
export function PageHead({ collection, stats, metrics, onBack, onAdd, onFlip }: {
  collection: Collection;
  stats: Stats;
  metrics: SlipMetrics;
  onBack: () => void;
  onAdd: () => void;
  onFlip: () => void;
}) {
  const words = use(SlipWordsContext);
  const { header, width, s, text } = metrics;
  const stacked = text > 1 && !metrics.returned;
  // Back on one side; add and turn over on the other.
  const room = width - 48 - 88;
  const bar = Math.max(40, header.title * 1.24);
  const name = setName(collection.title, { width: room, height: bar, ratio: 0.45, leading: 1.18, min: 13, max: header.title, lines: 2 });
  const { todo, done } = collection.wording;
  return (
    <View style={{ position: 'absolute', top: header.top, left: 0, right: 0, height: header.height }}>
      <View style={[styles.bar, { height: bar }]}>
        <ChromeButton kind="back" color={colour.print} onPress={onBack} />
        <Text
          accessibilityRole="header"
          allowFontScaling={false}
          numberOfLines={2}
          style={[styles.title, { fontSize: name.size, lineHeight: name.size * 1.18 }]}>
          {name.text}
        </Text>
        <View style={{ flexDirection: 'row' }}>
          <ChromeButton kind="add" onPress={onAdd} color={colour.print} />
          <ChromeButton kind="flip" color={colour.print} onPress={onFlip} />
        </View>
      </View>
      <View style={[styles.under, stacked && styles.stacked, { left: 48, right: metrics.returned ? 26 : metrics.slip.left + 2 }]}>
        <SmallCaps size={10 * s * text} style={styles.words}>{`${todo} & ${done}`}</SmallCaps>
        <Text allowFontScaling={false} numberOfLines={1} style={[styles.counts, { fontSize: 9.4 * s * text, lineHeight: 13 * s * text }]}>
          {words.counts(stats.done, stats.todo)}
        </Text>
      </View>
    </View>
  );
}

/** The printed head of the slip, pasted down; the slip itself feeds up under it. */
export const SlipHead = memo(function SlipHead({ metrics, scrollY }: {
  metrics: SlipMetrics;
  scrollY: SharedValue<number>;
}) {
  const words = use(SlipWordsContext);
  const { slip, preamble, columnHead, listTop, columns, s, text } = metrics;
  const fold = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, scrollY.get() / 24)) }));
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: slip.width, height: listTop }}>
      <Animated.View style={[styles.fold, fold]} />
      <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
        <SheetImage sheet={slipPaperSheet(slip.width)} y={-20} />
      </View>
      {preamble > 0 ? (
        <View style={{ height: preamble, justifyContent: 'center' }}>
          <Text allowFontScaling={false} numberOfLines={2} style={[styles.preamble, { fontSize: 9.9 * s * text, lineHeight: 11.8 * s * text, paddingHorizontal: 10 * s }]}>
            {words.preamble}
          </Text>
        </View>
      ) : null}
      <View style={[styles.columns, { height: columnHead }]}>
        <SmallCaps size={capsIn(words.titles, columns.title - 9 * s, 9.8 * s, text)} style={[styles.head, { width: columns.title, paddingLeft: 9 * s }]}>{words.titles}</SmallCaps>
        <SmallCaps size={capsIn(words.dates, columns.returned, 9.8 * s, text)} style={[styles.head, styles.middle, { width: columns.returned }]}>{words.dates}</SmallCaps>
        <Text allowFontScaling={false} accessibilityLabel="Mark out of ten" style={[styles.head, styles.middle, styles.ten, { width: columns.mark, fontSize: 10 * s * text }]}>/10</Text>
      </View>
    </View>
  );
});

/** The slip's own paper, moving with the rows. One length, laid end to end. */
export const FeedingPaper = memo(function FeedingPaper({ metrics, scrollY }: { metrics: SlipMetrics; scrollY: SharedValue<number> }) {
  const { slip, listTop } = metrics;
  const sheet = slipPaperSheet(slip.width);
  const lengths = Math.ceil((slip.height - listTop) / LENGTH) + 2;
  const style = useAnimatedStyle(() => {
    const at = scrollY.get() % (LENGTH * 2);
    return { transform: [{ translateY: -(at < 0 ? at + LENGTH * 2 : at) }] };
  });
  return (
    <View pointerEvents="none" style={[styles.feed, { top: listTop - 1 }]}>
      <Animated.View style={style}>
        {Array.from({ length: lengths + 1 }, (_, index) => (
          <View key={index} style={{ position: 'absolute', top: index * LENGTH, width: slip.width, height: LENGTH, transform: [{ scaleY: index % 2 ? -1 : 1 }] }}>
            <SheetImage sheet={sheet} />
          </View>
        ))}
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5 },
  title: { flex: 1, marginLeft: 3, fontFamily: font.fell.italic, color: colour.print, letterSpacing: -0.3 },
  under: { position: 'absolute', bottom: 7, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  stacked: { flexDirection: 'column', alignItems: 'flex-start' },
  words: { color: colour.print, flexShrink: 1 },
  counts: { fontFamily: font.elite.regular, color: colour.printSoft },
  preamble: { fontFamily: font.fell.italic, color: '#4A3A26', textAlign: 'center' },
  columns: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 2, borderBottomWidth: 1, borderColor: colour.print },
  head: { color: colour.print },
  middle: { textAlign: 'center' },
  ten: { fontFamily: font.fell.smallCaps },
  fold: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 10, boxShadow: '0px 4px 7px rgba(50,30,5,0.5)' },
  feed: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
});
