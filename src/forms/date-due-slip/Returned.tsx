import { memo, use } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { dayMonthYear } from '../shared/dates';
import { miniCardSheet } from './draw/paper';
import { DateStamp, PenMark, type Face } from './Impression';
import type { SlipMetrics } from './metrics';
import { colour } from './palette';
import { capsIn, SheetImage, SmallCaps } from './SheetImage';
import { typedWidth, wobble } from './slip';
import { SlipWordsContext } from './wording';

/**
 * An iPad has the whole page beside the slip, and this is what a librarian
 * keeps there: the cards of the last few to come back, newest on top.
 */
export const Returned = memo(function Returned({ done, metrics, face, onOpen }: {
  done: readonly ItemView[];
  metrics: SlipMetrics;
  face: Face;
  onOpen(id: string): void;
}) {
  const words = use(SlipWordsContext);
  const { returned, s } = metrics;
  if (!returned) return null;
  // The red rule across a card is where it is: the words over it have only so much room.
  const text = Math.min(metrics.text, 1.2);
  const { left, top, width, height, card } = returned;
  const label = Math.round(30 * s * metrics.text);
  const room = height - label;
  const count = Math.min(done.length, Math.max(1, Math.floor((room + 14) / (card + 14))));
  const pitch = count > 1 ? Math.min(card + 26, (room - card) / (count - 1)) : 0;
  return (
    <View style={{ position: 'absolute', left, top, width, height }}>
      <SmallCaps size={capsIn(words.returns, width, 11.5 * s, metrics.text)} style={styles.label}>{words.returns}</SmallCaps>
      {done.length === 0 ? (
        <View style={{ position: 'absolute', top: label, width, height: card, transform: [{ rotate: '1.4deg' }] }}>
          <SheetImage sheet={miniCardSheet(width, card)} />
          <Text allowFontScaling={false} style={[styles.none, { fontSize: 19 * text, lineHeight: 22 * text }]}>{words.noReturns}</Text>
        </View>
      ) : null}
      {done.slice(0, count).map((item, index) => {
        const room = width - 24;
        const large = 16 * text;
        const long = typedWidth(item.title) * large > room;
        const size = long ? 13.5 * text : large;
        return (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={[item.title, item.doneAt ? dayMonthYear(item.doneAt) : ''].filter(Boolean).join(', ')}
            accessibilityHint="Opens its card"
            onPress={() => onOpen(item.id)}
            style={({ pressed }) => ({
              position: 'absolute',
              left: wobble(item.id, 8) * 5,
              top: label + index * pitch,
              width,
              height: card,
              opacity: pressed ? 0.8 : 1,
              transform: [{ rotate: `${wobble(item.id, 9) * 1.9}deg` }],
            })}>
            <SheetImage sheet={miniCardSheet(width, card)} />
            <View style={styles.words}>
              <Text allowFontScaling={false} numberOfLines={2} style={[styles.title, { fontSize: size, lineHeight: size * 1.18 }]}>{item.title}</Text>
              {item.subtitle && !long ? <Text allowFontScaling={false} numberOfLines={1} style={[styles.author, { fontSize: 12.5 * text, lineHeight: 16 * text }]}>{item.subtitle}</Text> : null}
            </View>
            <View style={styles.record}>
              <View style={{ width: metrics.columns.returned, height: '100%' }}>
                <DateStamp face={face} id={item.id} iso={item.doneAt} metrics={metrics} />
              </View>
              <View style={{ width: metrics.columns.mark, height: '100%', justifyContent: 'center' }}>
                {item.score !== undefined ? <PenMark score={item.score} metrics={metrics} /> : null}
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  label: { color: colour.print, textAlign: 'center' },
  none: { margin: 14, marginTop: 16, fontFamily: font.caveat.semibold, color: colour.pencil },
  words: { position: 'absolute', left: 12, right: 10, top: 6, height: 42, justifyContent: 'center' },
  title: { fontFamily: font.elite.regular, color: colour.typed },
  author: { fontFamily: font.elite.regular, color: colour.typedSoft },
  record: { position: 'absolute', left: 6, right: 4, bottom: 4, height: 46, flexDirection: 'row', justifyContent: 'space-between' },
});
