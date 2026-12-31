import { use } from 'react';
import { StyleSheet, Pressable, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { cardSheet } from './draw/paper';
import { DateStamp, PenMark, type Face as StampFace } from './Impression';
import type { SlipMetrics } from './metrics';
import { colour } from './palette';
import { capsIn, SheetImage, SmallCaps } from './SheetImage';
import { backBy, imprint, shelfMark } from './slip';
import { RIFFLE } from './useLibrarian';
import { SlipWordsContext } from './wording';

/** One of the cards thumbed past on the way to the chosen one. */
function Passed({ index, riffle, metrics }: { index: number; riffle: SharedValue<number>; metrics: SlipMetrics }) {
  const { card, pocket: { s } } = metrics;
  const reach = (34 + index * 9) * s;
  const style = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, riffle.get() - index));
    return {
      opacity: t > 0 && t < 1 ? 1 : 0,
      transform: [{ translateY: -reach * Math.sin(t * Math.PI) }, { rotate: `${(index % 2 ? 1.6 : -1.9) + t}deg` }],
    };
  });
  return (
    <Animated.View style={[styles.card, { left: metrics.pocket.left + (metrics.pocket.width - card.width) / 2 + (index - 1.5) * 5, top: metrics.pocket.top + 8 * s, width: card.width, height: card.height }, style]}>
      <SheetImage sheet={cardSheet(card.width, card.height)} />
    </Animated.View>
  );
}

/** The catalogue cards behind the lip of the pocket, and the one pulled out. */
export function LibraryCards({ card: item, riffle, rise, metrics, face, onOpen }: {
  card: ItemView | null;
  riffle: SharedValue<number>;
  rise: SharedValue<number>;
  metrics: SlipMetrics;
  face: StampFace;
  onOpen(id: string): void;
}) {
  const { card, pocket: { s } } = metrics;
  const style = useAnimatedStyle(() => ({
    opacity: rise.get() > 0.01 ? 1 : 0,
    transform: [{ translateY: -(card.rise + 8 * s) * rise.get() }, { rotate: `${-2.4 + rise.get() * 3.4}deg` }],
  }));
  return (
    <>
      {Array.from({ length: RIFFLE }, (_, index) => (
        <Passed key={index} index={index} riffle={riffle} metrics={metrics} />
      ))}
      {item ? (
        <Animated.View
          style={[styles.card, { left: metrics.pocket.left + (metrics.pocket.width - card.width) / 2, top: metrics.pocket.top + 8 * s, width: card.width, height: card.height }, style]}>
          <SheetImage sheet={cardSheet(card.width, card.height)} />
          <Face item={item} metrics={metrics} face={face} onOpen={onOpen} />
        </Animated.View>
      ) : null}
    </>
  );
}

function Face({ item, metrics, face, onOpen }: {
  item: ItemView;
  metrics: SlipMetrics;
  face: StampFace;
  onOpen(id: string): void;
}) {
  const { card, columns, rowHeight, text } = metrics;
  const words = use(SlipWordsContext);
  const left = 68;
  const room = card.width - left - 14;
  // As large as the longest word allows, and smaller again for long titles.
  const longest = Math.max(...item.title.split(/\s+/).map((word) => word.length));
  const size = Math.max(13, Math.min(26 * text, room / (longest * 0.6), Math.sqrt((room * 74 * text * text) / (item.title.length * 0.74))));
  // On one line, as large as goes: never less than usual.
  const typed = (words: string, usual: number) => Math.max(usual, Math.min(usual * text, room / (words.length * 0.6)));
  const done = item.status === 'done';
  const due = backBy(item, words.by, words.today);
  const about = imprint(item);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[item.title, item.subtitle, item.group, about, due?.text].filter(Boolean).join(', ')}
      accessibilityHint="Opens its card"
      onPress={() => onOpen(item.id)}
      style={StyleSheet.absoluteFill}>
      <Text allowFontScaling={false} style={[styles.mark, { fontSize: 17 * text }]}>{shelfMark(item)}</Text>
      <SmallCaps size={capsIn(item.group ?? words.shelf, room, 15, text)} style={[styles.shelf, { left, width: room }]}>{item.group ?? words.shelf}</SmallCaps>
      <View style={{ position: 'absolute', left, top: 51, width: room }}>
        <Text allowFontScaling={false} numberOfLines={3} style={[styles.title, { fontSize: size, lineHeight: size * 1.14 }]}>
          {item.title}
        </Text>
        {item.subtitle ? <Text allowFontScaling={false} numberOfLines={1} style={[styles.author, { fontSize: typed(item.subtitle, 16), lineHeight: 21 * text }]}>{item.subtitle}</Text> : null}
        {about ? <Text allowFontScaling={false} numberOfLines={1} style={[styles.about, { fontSize: typed(about, 13.5), lineHeight: 18 * text }]}>{about}</Text> : null}
        {due ? <Text allowFontScaling={false} style={[styles.due, { fontSize: 21 * text, lineHeight: 26 * text }, due.late && { color: colour.loan }]}>{due.text}</Text> : null}
        {done ? (
          <View style={{ flexDirection: 'row', height: rowHeight * 0.8, alignItems: 'center', marginLeft: -6 }}>
            <View style={{ width: columns.returned, height: '100%' }}>
              <DateStamp face={face} id={item.id} iso={item.doneAt} metrics={metrics} />
            </View>
            <View style={{ width: columns.mark, height: '100%', justifyContent: 'center' }}>
              {item.score !== undefined ? <PenMark score={item.score} metrics={metrics} /> : null}
            </View>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', transformOrigin: '50% 100%' },
  mark: { position: 'absolute', left: 6, top: 12, width: 48, textAlign: 'center', fontFamily: font.elite.regular, color: colour.loan },
  shelf: { position: 'absolute', top: 12, color: colour.print },
  title: { fontFamily: font.elite.regular, color: colour.typed },
  author: { fontFamily: font.elite.regular, color: colour.typed, marginTop: 5 },
  about: { fontFamily: font.elite.regular, color: colour.typedSoft },
  due: { fontFamily: font.caveat.semibold, color: colour.pencil, transform: [{ rotate: '-1.5deg' }] },
});
