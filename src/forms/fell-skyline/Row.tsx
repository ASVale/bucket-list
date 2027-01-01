import { memo } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';

import { dayMonthYear, score } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { OutlineMark } from './Outline';
import { paper } from './palette';
import { metresOf } from './range/model';
import { besides, feet, type Wording } from './wording';

export const ROW_H = 68;
const MARK_W = 78;
const MARK_H = 42;

interface Props {
  item: ItemView;
  w: Wording;
  heights: ArrayLike<number> | null;
  /** Among the many nobody has chosen yet: said more quietly. */
  quiet: boolean;
  isNext: boolean;
  /** Its card is up. */
  open: boolean;
  /** Room for the note beside the name. */
  wide: boolean;
  /** A small phone: the name has the line to itself. */
  tight: boolean;
  /** A small phone and larger letters: the words have the outline's room as well. */
  cramped: boolean;
  onPress(id: string): void;
}

/** One line of the log: the thing's own outline, its name, which book, how high. */
export const Row = memo(function Row({ item, w, heights, quiet, isNext, open, wide, tight, cramped, onPress }: Props) {
  const text = grown(useWindowDimensions().fontScale, PAINTED);
  const height = Math.round(ROW_H * text);
  const done = item.status === 'done';
  const metres = metresOf(item);
  const guide = w.guide(item.group);
  const when = done ? dayMonthYear(item.doneAt) : '';
  const marks = done ? score(item.score) : '';
  const times = done ? w.times(item) : '';
  // A line that has its date to carry too says only which book, unless there is room for more.
  // On a small phone the date is all there is room for.
  const under = done && when && (tight || (!guide && !wide))
    ? ''
    : guide
    ? guide.number ? ((done && !wide) || (tight && (isNext || text > 1)) ? `Book ${guide.number}` : `Book ${guide.number} · ${guide.short}`) : guide.name
    : besides(item);

  // With nothing else to stand under the name, this does, and leaves the name its whole line.
  const nextBelow = isNext && (tight || !under);

  const spoken = [
    item.title,
    metres ? `${metres} metres` : '',
    guide ? (guide.number ? `book ${guide.number}, ${guide.name}` : guide.name) : '',
    done ? w.doneOn(when) : isNext ? w.isNext : item.shortlisted && !quiet ? w.onList : w.notYet,
    times,
  ].filter(Boolean).join(', ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      onPress={() => {
        haptic.tap();
        onPress(item.id);
      }}
      style={({ pressed }) => [styles.row, { height }, open && styles.open, pressed && styles.pressed]}>
      <View style={styles.gutter}>
        {!done && !quiet && item.rank ? <Text maxFontSizeMultiplier={PAINTED} style={styles.rank}>{item.rank}</Text> : null}
        {done ? <View style={styles.sunDot} /> : null}
      </View>
      {cramped ? <View style={styles.instead} /> : <View style={styles.mark}>
        <OutlineMark heights={heights} width={MARK_W} height={MARK_H} done={done} flagged={!!item.shortlisted && !quiet} quiet={quiet} />
      </View>}
      <View style={styles.words}>
        <View style={styles.titleLine}>
          <Text numberOfLines={tight && text > 1 ? 2 : 1} maxFontSizeMultiplier={PAINTED} style={[styles.title, quiet && styles.titleQuiet]}>
            {item.title}
          </Text>
          {isNext && !nextBelow ? <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.next}>{w.isNext}</Text> : null}
        </View>
        <View style={styles.underLine}>
          {nextBelow ? <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.next}>{w.isNext}</Text> : null}
          {under ? (
            <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={[styles.under, quiet && styles.underQuiet]}>
              {under}
            </Text>
          ) : null}
          {done && when ? (
            <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.when}>
              {when}
            </Text>
          ) : null}
          {marks ? <Text maxFontSizeMultiplier={PAINTED} style={styles.marks}>{marks}</Text> : null}
        </View>
      </View>
      {wide && done && item.note ? (
        <Text numberOfLines={2} maxFontSizeMultiplier={PAINTED} style={styles.note}>
          {item.note}
        </Text>
      ) : null}
      {metres ? (
        <View style={styles.height}>
          <Text maxFontSizeMultiplier={PAINTED} style={[styles.metres, quiet && styles.metresQuiet]}>
            {metres}
            <Text maxFontSizeMultiplier={PAINTED} style={styles.unit}> m</Text>
          </Text>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.feet}>{feet(metres)} ft</Text>
        </View>
      ) : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'center', paddingRight: 14,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: paper.rule,
  },
  open: { backgroundColor: paper.sheetDeep },
  pressed: { backgroundColor: paper.sheetDeep },
  gutter: { width: 34, alignItems: 'center', justifyContent: 'center' },
  rank: { fontFamily: font.dmMono.medium, fontSize: 11.5, color: paper.red, letterSpacing: -0.2 },
  sunDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: paper.goldWash, borderWidth: 1, borderColor: paper.gold },
  mark: { width: MARK_W + 10, height: MARK_H, marginRight: 10, paddingLeft: 8 },
  instead: { width: 10 },
  words: { flex: 1, minWidth: 0, justifyContent: 'center' },
  titleLine: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  title: { flexShrink: 1, fontFamily: font.dmSerif.regular, fontSize: 19, lineHeight: 24, color: paper.ink, letterSpacing: 0.1 },
  titleQuiet: { fontSize: 17, color: paper.soft },
  next: {
    flexShrink: 0, fontFamily: font.sofia.bold, fontSize: 10.5, letterSpacing: 1.1, textTransform: 'uppercase', color: paper.sheet,
    backgroundColor: paper.red, paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 2, overflow: 'hidden',
  },
  underLine: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 1 },
  under: { flexShrink: 1, fontFamily: font.sofia.semibold, fontSize: 12.5, letterSpacing: 0.9, textTransform: 'uppercase', color: paper.slate },
  underQuiet: { color: paper.faint },
  when: { flexShrink: 1, fontFamily: font.caveat.semibold, fontSize: 17, lineHeight: 18, color: paper.pencil },
  marks: {
    flexShrink: 0, fontFamily: font.dmMono.medium, fontSize: 10.5, color: paper.gold, borderWidth: 1, borderColor: paper.gold,
    borderRadius: 3, paddingHorizontal: 4, paddingVertical: 0.5, overflow: 'hidden',
  },
  note: { width: 190, marginHorizontal: 12, fontFamily: font.caveat.medium, fontSize: 17, lineHeight: 19, color: paper.pencil },
  height: { alignItems: 'flex-end', marginLeft: 8, minWidth: 58 },
  metres: { fontFamily: font.dmMono.medium, fontSize: 15, color: paper.ink, letterSpacing: -0.3 },
  metresQuiet: { color: paper.soft },
  unit: { fontSize: 11, color: paper.faint },
  feet: { fontFamily: font.dmMono.medium, fontSize: 10.5, color: paper.faint, marginTop: 1, letterSpacing: -0.2 },
});
