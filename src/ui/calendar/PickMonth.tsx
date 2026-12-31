import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { bestOf, type Days, type Page } from '@/core/calendar';
import { monthName } from '@/core/schedule/calendar';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { useLarger } from '../shell/larger';
import { Sketch } from '../sketch/Sketch';
import { TextButton } from '../sketch/buttons';
import { Drawing } from './art/Drawing';
import { LEAF, PAGE } from './look';
import { things } from './words';

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));

/** Every year there is a page for, and the twelve months of one of them. */
export function PickMonth({ pages, at, days, onPage }: { pages: readonly Page[]; at: number; days: Days; onPage: (index: number) => void }) {
  const [year, setYear] = useState(pages[at]!.year);
  const { width } = useWindowDimensions();
  const { k, big } = useLarger();
  // September on one line.
  const two = big || (k > 1.15 && width < 360);
  const years = useMemo(() => [...new Set(pages.map((page) => page.year))].reverse(), [pages]);
  const where = useMemo(() => new Map(pages.map(({ key }, index) => [key, index])), [pages]);
  const board = pages.findIndex((page) => page.kind === 'board' && page.year === year);
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" accessibilityLabel="Year" style={styles.years} contentContainerStyle={styles.yearsIn}>
        {years.map((one) => (
          <Pressable
            key={one}
            accessibilityRole="tab"
            aria-selected={one === year}
            onPress={() => {
              haptic.step();
              setYear(one);
            }}
            style={({ pressed }) => [styles.year, { opacity: pressed ? 0.6 : 1 }]}>
            <View>
              {one === year ? <Sketch mark="swipe" color="#FFE14D" seed={one} style={styles.swipe} /> : null}
              <Text maxFontSizeMultiplier={1.6} style={[styles.yearText, one !== year && styles.other]}>{one}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
      <View style={styles.months}>
        {MONTHS.map((month) => {
          const key = `${year}-${month}`;
          const index = where.get(key);
          const there = days.byMonth.get(key) ?? [];
          const name = monthName(`${key}-01`);
          return (
            <Pressable
              key={month}
              accessibilityRole="button"
              accessibilityLabel={`${name} ${year}, ${there.length ? things(there.length) : 'nothing'}`}
              aria-current={index === at || undefined}
              aria-disabled={index === undefined}
              disabled={index === undefined}
              onPress={() => {
                haptic.tap();
                onPage(index!);
              }}
              style={({ pressed }) => [styles.month, { width: two ? '50%' : '33.333%' }, index === at && styles.here, pressed && styles.pressed]}>
              <Text maxFontSizeMultiplier={big ? 1.6 : 1.35} style={[styles.name, index === undefined && styles.none]}>{name}</Text>
              <Text maxFontSizeMultiplier={1.6} style={styles.count}>{index === undefined ? '' : there.length || 'nothing'}</Text>
              <View pointerEvents="none" style={styles.objects}>
                {bestOf(there, 2).map((one, i) => (
                  <View key={one.key} style={i ? styles.second : undefined}><Drawing collection={one.collection} item={one.item} size={34} /></View>
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
      {board < 0 ? null : <TextButton label={`${year}’s Wrapped, at the back`} onPress={() => onPage(board)} style={styles.board} />}
    </>
  );
}

const styles = StyleSheet.create({
  years: { flexGrow: 0, marginHorizontal: -16, borderBottomWidth: 2, borderBottomColor: PAGE.ink },
  yearsIn: { paddingHorizontal: 12, gap: 2 },
  year: { minHeight: 48, minWidth: 44, paddingHorizontal: 8, justifyContent: 'center' },
  yearText: { fontFamily: font.dmSerif.regular, fontSize: 23, lineHeight: 30, color: PAGE.ink },
  other: { color: LEAF.quiet },
  swipe: { left: -4, right: -4, top: 14, bottom: 2 },
  months: { flexDirection: 'row', flexWrap: 'wrap' },
  month: { minHeight: 84, paddingHorizontal: 8, paddingVertical: 6, borderBottomWidth: 1, borderRightWidth: 1, borderColor: PAGE.rule, justifyContent: 'space-between' },
  here: { backgroundColor: '#FFF3B8' },
  pressed: { backgroundColor: PAGE.pressed },
  name: { fontFamily: font.jost.semibold, fontSize: 15, lineHeight: 20, color: PAGE.ink },
  none: { color: '#746D5D' },
  count: { fontFamily: font.inter.medium, fontSize: 13, lineHeight: 18, color: LEAF.quiet },
  objects: { position: 'absolute', right: 4, bottom: 6, flexDirection: 'row' },
  second: { marginLeft: -14 },
  board: { marginTop: 8 },
});
