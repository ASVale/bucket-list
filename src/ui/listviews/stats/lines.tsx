import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FactSummary, ItemId, ItemView } from '@/core';
import { score } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { useWordSize } from '../../sketch/useWordSize';
import { colors, minTouch, space } from '../../tokens';
import { SCALE } from './Section';

type Open = (itemId: ItemId) => void;

interface ItemLineProps {
  /** What this line is: "First", "Coldest". */
  lead?: string;
  item: ItemView;
  value: string;
  open: Open;
}

/** A ruled line about one item. Tapping it opens the item. */
export function ItemLine({ lead, item, value, open }: ItemLineProps) {
  const { large } = useWordSize();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${lead ? `${lead}: ` : ''}${item.title}, ${value}`}
      accessibilityHint="Opens it"
      onPress={() => {
        haptic.tap();
        open(item.id);
      }}
      style={({ pressed }) => [styles.line, large && styles.wrap, { opacity: pressed ? 0.55 : 1 }]}>
      <View style={[styles.words, large && styles.beside]}>
        {lead ? (
          <Text maxFontSizeMultiplier={SCALE} style={styles.lead}>
            {lead}
          </Text>
        ) : null}
        <Text numberOfLines={large ? undefined : 2} maxFontSizeMultiplier={SCALE} style={styles.title}>
          {item.title}
        </Text>
      </View>
      <Text maxFontSizeMultiplier={SCALE} style={styles.value}>
        {value}
      </Text>
    </Pressable>
  );
}

/** A ruled line that is only a fact. */
export function PlainLine({ lead, title, value }: { lead: string; title: string; value: string }) {
  const { large } = useWordSize();
  return (
    <View accessible style={[styles.line, large && styles.wrap]}>
      <View style={[styles.words, large && styles.beside]}>
        <Text maxFontSizeMultiplier={SCALE} style={styles.lead}>
          {lead}
        </Text>
        <Text maxFontSizeMultiplier={SCALE} style={styles.title}>
          {title}
        </Text>
      </View>
      <Text maxFontSizeMultiplier={SCALE} style={styles.value}>
        {value}
      </Text>
    </View>
  );
}

export function Scores({ heading, items, open }: { heading: string; items: ItemView[]; open: Open }) {
  return (
    <View>
      <Text maxFontSizeMultiplier={SCALE} style={styles.heading}>
        {heading}
      </Text>
      {items.map((item) => (
        <ItemLine key={item.id} item={item} value={score(item.score)} open={open} />
      ))}
    </View>
  );
}

const others = (count: number) => (count > 0 ? ` (and ${count} more)` : '');

/** The two ends of one measurement, and what it all adds up to. */
export function FactPair({ fact, doneWord, open }: { fact: FactSummary; doneWord: string; open: Open }) {
  const { low, high, total, known, done } = fact;
  return (
    <View style={styles.pair}>
      <ItemLine lead={high.label + others(high.alsoCount)} item={high.item} value={high.value} open={open} />
      <ItemLine lead={low.label + others(low.alsoCount)} item={low.item} value={low.value} open={open} />
      {total ? (
        <Text maxFontSizeMultiplier={SCALE} style={styles.total}>
          <Text style={styles.sum}>{total.value}</Text> altogether
          {known < done ? `, across the ${known} of ${done} ${doneWord} that say` : ''}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    minHeight: minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#A9BDB4',
  },
  words: { flex: 1 },
  // In big words a long value goes under what it is about.
  wrap: { flexWrap: 'wrap', rowGap: 0 },
  beside: { flexGrow: 1, flexShrink: 1, flexBasis: 170 },
  lead: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 17, color: colors.pencil },
  title: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: colors.ink },
  value: { fontFamily: font.mono.bold, fontSize: 15, color: colors.ink },
  heading: {
    fontFamily: font.inter.medium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.pencil,
    marginTop: space.sm,
  },
  pair: { marginBottom: space.md },
  total: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil, paddingTop: space.sm },
  sum: { fontFamily: font.mono.bold, color: colors.ink },
});
