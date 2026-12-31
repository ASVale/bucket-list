import IconChevronLeft from '@tabler/icons-react-native/IconChevronLeft';
import IconChevronRight from '@tabler/icons-react-native/IconChevronRight';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { countOf, monthInOtherYears, monthTitle, type CalendarDate, type MemoryLists } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { LiveView } from '@/ui/a11y/Live';
import { PLAIN } from '@/ui/a11y/textScale';

import { HAND_ROOM } from '../launcher/format';
import { useLarger, wholeWords } from '../shell/larger';
import { album } from './album';
import { Corners } from './Mounted';
import { Picture } from './Picture';

/** How many pictures are stuck in before you ask for more. */
const PAGE = 12;

const wrap = (month: number) => ((month + 11) % 12) + 1;

/** A month in every other year, and the months either side a tap away. */
export function MonthPages({ lists, today, width, columns }: {
  lists: MemoryLists;
  today: CalendarDate;
  width: number;
  columns: number;
}) {
  const reduced = useReducedMotion();
  const { k } = useLarger();
  const thisMonth = Number(today.slice(5, 7));
  const [month, setMonth] = useState(thisMonth);
  const [most, setMost] = useState(PAGE);
  const years = useMemo(() => monthInOtherYears(lists, month, today), [lists, month, today]);
  const total = years.reduce((sum, { memories }) => sum + memories.length, 0);
  /** The nearest month before this one with anything in it, for a way out of an empty one. */
  const somewhere = useMemo(() => {
    if (total > 0) return null;
    for (let back = 1; back < 12; back++) {
      const other = wrap(month - back);
      if (monthInOtherYears(lists, other, today).length > 0) return other;
    }
    return null;
  }, [total, lists, month, today]);

  const turnTo = (to: number) => {
    haptic.step();
    setMonth(to);
    setMost(PAGE);
  };

  const gap = 24;
  // Between the two arrows, and never broken.
  const name = k > 1 ? wholeWords(monthTitle(month), 40 * k, width - 92, 0.46) : 40;
  const cell = Math.floor((width - gap * (columns - 1)) / columns);
  const pages = years.map(({ year, memories }, at) => {
    const before = years.slice(0, at).reduce((sum, one) => sum + one.memories.length, 0);
    return { year, before, count: memories.length, memories: memories.slice(0, Math.max(0, most - before)) };
  });

  return (
    <View>
      <View style={styles.pager}>
        <Turn to={wrap(month - 1)} back onPress={turnTo} />
        <LiveView style={styles.heading} arrives={false}>
          <Text style={[styles.month, { fontSize: name, lineHeight: name * 1.1 }]} accessibilityRole="header" allowFontScaling={false}>
            {monthTitle(month)}
          </Text>
          <Text style={styles.sub} maxFontSizeMultiplier={PLAIN}>
            in other years
          </Text>
        </LiveView>
        <Turn to={wrap(month + 1)} onPress={turnTo} />
      </View>

      <Animated.View key={month} entering={reduced ? undefined : FadeIn.duration(200)}>
        {pages.map(({ year, before, count, memories }) =>
          memories.length === 0 ? null : (
            <View key={year} style={styles.year}>
              <View style={styles.yearRow}>
                <Text style={styles.yearText} accessibilityRole="header" accessibilityLabel={`${year}, ${countOf(count, 'thing')}`} maxFontSizeMultiplier={PLAIN}>
                  {year}
                </Text>
                <View style={styles.line} />
              </View>
              <View style={[styles.grid, { gap }]}>
                {memories.map((memory, index) => (
                  <Picture key={memory.key} memory={memory} width={cell} index={before + index} />
                ))}
              </View>
            </View>
          ),
        )}
        {total > most ? (
          <Quiet label={`Turn the page: ${total - most} more`} onPress={() => setMost((now) => now + PAGE)} />
        ) : null}
        {total === 0 ? (
          <View style={styles.empty}>
            <View style={styles.gap}>
              <Corners width={150} height={104} />
            </View>
            <Text style={styles.emptyText} maxFontSizeMultiplier={PLAIN}>
              Nothing ticked off in {monthTitle(month)} before this year.
            </Text>
            {somewhere ? <Quiet label={`Go back to ${monthTitle(somewhere)}`} onPress={() => turnTo(somewhere)} /> : null}
          </View>
        ) : null}
        {month !== thisMonth && total > 0 ? (
          <Quiet label={`Back to ${monthTitle(thisMonth)}`} onPress={() => turnTo(thisMonth)} />
        ) : null}
      </Animated.View>
    </View>
  );
}

function Turn({ to, back = false, onPress }: { to: number; back?: boolean; onPress: (to: number) => void }) {
  const Icon = back ? IconChevronLeft : IconChevronRight;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={monthTitle(to)}
      onPress={() => onPress(to)}
      style={({ pressed }) => [styles.turn, { opacity: pressed ? 0.5 : 1 }]}>
      <Icon size={26} color={album.pencil} strokeWidth={2} />
    </Pressable>
  );
}

/** Underlined words in white pencil. */
export function Quiet({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.quiet, { opacity: pressed ? 0.6 : 1 }]}>
      <Text style={styles.quietText} maxFontSizeMultiplier={PLAIN}>
        {label}
      </Text>
      <View style={styles.underline} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -8 },
  turn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  heading: { flexShrink: 1, alignItems: 'center' },
  month: { fontFamily: font.caveat.bold, color: album.pencil, paddingHorizontal: HAND_ROOM },
  sub: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 20, color: album.soft, textAlign: 'center' },
  year: { marginTop: 22 },
  yearRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  yearText: { fontFamily: font.caveat.bold, fontSize: 27, lineHeight: 32, color: album.pencil, paddingRight: HAND_ROOM },
  line: { flex: 1, height: 1, backgroundColor: album.line },
  grid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' },
  empty: { alignItems: 'center', gap: 16, paddingTop: 34 },
  gap: { width: 150, height: 104 },
  emptyText: { maxWidth: 300, fontFamily: font.inter.regular, fontSize: 16, lineHeight: 23, color: album.pencil, textAlign: 'center' },
  quiet: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: 14 },
  quietText: { fontFamily: font.inter.medium, fontSize: 15, color: album.pencil },
  underline: { height: 1, marginTop: 1, backgroundColor: album.line },
});
