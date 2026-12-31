import { memo, useCallback, type ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';

import type { ItemView } from '@/core';
import { dayMonthYear, score } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import type { FormTabs } from '@/forms/shared/tabs';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { markOf, type Mark } from './cuisine';
import { whyNotWords, type WhyNot } from './model';
import { ink } from './palette';
import { Circled, DoubleRule, Plate } from './parts';
import { price, timesWord, type Words } from './wording';

/**
 * The list under the map, set as the menu card of the place: two courses (still
 * to do, and done) as its two tabs, a line for every place with dotted leaders
 * out to its price, and what is cooked there in italics underneath, as a menu
 * describes a dish. Tags, dates and scores are written on it in biro.
 */
export type MenuRow =
  | { kind: 'place'; id: string; item: ItemView; why: WhyNot | null; next: boolean }
  /** On a ready-made set: where the shortlist ends and everything else begins. */
  | { kind: 'rest'; id: string; count: number };

interface Props {
  tabs: FormTabs;
  rows: readonly MenuRow[];
  marks: ReadonlyMap<string, Mark>;
  selectedId: string | null;
  onPressRow(item: ItemView): void;
  words: Words;
  /** What to say when the tab has nothing on it. */
  empty: string;
  /** Under the last row: what is missing from the map, and why. */
  footnote: string;
  /** Phone only: the card can be pulled up over the map or let down. */
  raised?: boolean;
  onRaise?(raised: boolean): void;
  /** Room to leave under the last row. */
  bottomPad: number;
  /** How a place is ticked off, over the first of them. */
  how: string;
  /** A line under the tabs: what the filters have left. */
  summary: string;
  /** Let go of every filter. Offered beside the summary. */
  onClear?(): void;
}

function MenuCard({ tabs, rows, marks, selectedId, onPressRow, words, empty, footnote, raised, onRaise, bottomPad, summary, how, onClear }: Props) {
  const drag = usePanGesture({
    enabled: !!onRaise,
    // Said here as well as on the detector: on the web the detector's own is lost when the gesture is set again.
    // @ts-expect-error -- taken, but not in the published type
    touchAction: 'none',
    minDistance: 8,
    runOnJS: true,
    onDeactivate: (event) => {
      if (Math.abs(event.translationY) < 24) return;
      haptic.step();
      onRaise?.(event.translationY < 0);
    },
  });

  const renderRow = useCallback(
    ({ item: row }: { item: MenuRow }): ReactElement =>
      row.kind === 'rest' ? (
        <View style={styles.rest}>
          <View style={styles.restRule} />
          <Text maxFontSizeMultiplier={PAINTED} style={styles.restText}>{`AND THE REST · ${row.count}`}</Text>
          <View style={styles.restRule} />
        </View>
      ) : (
        <Line row={row} mark={markOf(marks, row.item.group)} selected={row.id === selectedId} onPress={onPressRow} words={words} />
      ),
    [marks, selectedId, onPressRow, words],
  );

  return (
    <View style={styles.card}>
      <GestureDetector gesture={drag} touchAction="none">
        <View collapsable={false}>
          {onRaise ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={raised ? 'Show more of the map' : 'Show more of the list'}
              onPress={() => {
                haptic.tap();
                onRaise(!raised);
              }}
              hitSlop={{ top: 6, bottom: 12 }}
              style={styles.grab}>
              <View style={styles.grabBar} />
              <View style={[styles.grabBar, styles.grabThin]} />
            </Pressable>
          ) : (
            <View style={styles.topGap} />
          )}
          <View {...tabs.listProps} style={styles.tabs}>
            {[tabs.todo, tabs.done].map((one) => (
              <Pressable key={one.id} {...one.props} style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
                <View style={styles.tabWords}>
                  {one.selected ? <Fleuron /> : null}
                  <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={[styles.tabLabel, !one.selected && styles.tabLabelOff]}>
                    {one.label}
                  </Text>
                  <Text maxFontSizeMultiplier={PAINTED} style={[styles.tabCount, !one.selected && styles.tabLabelOff]}>{one.count}</Text>
                </View>
                {one.selected ? <DoubleRule style={styles.tabRule} /> : <View style={styles.tabRuleOff} />}
              </Pressable>
            ))}
          </View>
          {summary ? (
            <View style={styles.summaryRow}>
              <Text maxFontSizeMultiplier={PAINTED} numberOfLines={2} style={styles.summary}>
                {summary}
              </Text>
              {onClear ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Show everything again" onPress={onClear} style={({ pressed }) => [styles.clear, pressed && styles.pressed]}>
                  <Text maxFontSizeMultiplier={PAINTED} style={styles.clearText}>SHOW ALL</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      </GestureDetector>
      <FlatList
        key={tabs.tab}
        data={rows}
        keyExtractor={(row) => row.id}
        renderItem={renderRow}
        extraData={selectedId}
        initialNumToRender={10}
        maxToRenderPerBatch={12}
        windowSize={7}
        keyboardShouldPersistTaps="handled"
        accessibilityLabel={tabs.tab === 'todo' ? tabs.todo.label : tabs.done.label}
        ListHeaderComponent={how ? <Text maxFontSizeMultiplier={PAINTED} style={styles.how}>{how}</Text> : undefined}
        contentContainerStyle={{ paddingBottom: bottomPad + 14 }}
        ListEmptyComponent={<Text maxFontSizeMultiplier={PAINTED} style={styles.empty}>{empty}</Text>}
        ListFooterComponent={footnote && rows.length > 0 ? <Text maxFontSizeMultiplier={PAINTED} style={styles.footnote}>{footnote}</Text> : undefined}
      />
    </View>
  );
}

/** The printer's flower beside the course now showing. */
function Fleuron() {
  return (
    <Svg width={15} height={15} viewBox="0 0 15 15" style={styles.fleuron}>
      <Path d="M7.5 1.2c2.6 2 3.6 4 0 6.3-3.6-2.3-2.6-4.3 0-6.3zM1.2 9.4c2.2-1.6 4.4-1.6 6.3 1.4-2 2.4-4.6 2-6.3-1.4zM13.8 9.4c-2.2-1.6-4.4-1.6-6.3 1.4 2 2.4 4.6 2 6.3-1.4z" fill={ink.tomato} />
    </Svg>
  );
}

interface LineProps {
  row: Extract<MenuRow, { kind: 'place' }>;
  mark: Mark | undefined;
  selected: boolean;
  onPress(item: ItemView): void;
  words: Words;
}

const Line = memo(function Line({ row, mark, selected, onPress, words }: LineProps) {
  const { item, why, next } = row;
  // In larger letters a line that would have been cut goes on under itself.
  const larger = useWindowDimensions().fontScale > 1;
  const done = item.status === 'done';
  const cost = price(item.facts?.price);
  const about = [item.group, item.subtitle].filter(Boolean).join(' · ');
  const tags = (item.tags ?? []).join(', ');
  const marks = done ? [dayMonthYear(item.doneAt), timesWord(item.visits?.length ?? 0)].filter(Boolean).join(' · ') : tags;
  const spoken = [
    item.title, about, cost, done ? words.done : words.todo, next ? 'next' : '', item.score !== undefined ? `scored ${score(item.score)}` : '',
    tags && `tagged ${tags}`, item.picture ? 'has a picture' : '', why ? whyNotWords(why) : '',
  ].filter(Boolean).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityHint={why ? 'Opens its card' : 'Flies the map to it and opens its card'}
      aria-selected={selected}
      onPress={() => {
        haptic.tap();
        onPress(item);
      }}
      style={({ pressed }) => [styles.line, selected && styles.lineSelected, pressed && styles.pressed]}>
      <View style={styles.bullet}>
        <Plate mark={mark} size={32} />
        {done ? (
          <Svg width={20} height={18} viewBox="0 0 20 18" style={styles.tick}>
            <Path d="M2.5 9.5c1.8 1.6 3 3.2 4.2 5.6C9.4 9.4 13 5 17.8 1.8" stroke={ink.biro} strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>
        ) : null}
      </View>
      <View style={styles.words}>
        <View style={styles.first}>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={larger ? 2 : 1} style={styles.title}>
            {item.title}
          </Text>
          {next ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.next}>{'← next'}</Text> : null}
          <View style={styles.leader} />
          {cost ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.price}>{cost}</Text> : null}
        </View>
        <View style={[styles.second, larger && styles.wraps]}>
          {about ? (
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={larger ? 2 : 1} style={styles.about}>
              {about}
            </Text>
          ) : null}
          {marks ? (
            <Text maxFontSizeMultiplier={PAINTED} numberOfLines={larger ? 2 : 1} style={styles.hand}>
              {marks}
            </Text>
          ) : null}
        </View>
        {why ? <Text maxFontSizeMultiplier={PAINTED} style={styles.why}>{whyNotWords(why)}</Text> : null}
      </View>
      {item.score !== undefined ? <Circled text={score(item.score)} size={22} /> : null}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: ink.card },
  grab: { height: 20, alignItems: 'center', justifyContent: 'center', gap: 2 },
  grabBar: { width: 46, height: 2.5, backgroundColor: ink.tomato },
  grabThin: { height: 1 },
  topGap: { height: 10 },
  tabs: { flexDirection: 'row', paddingHorizontal: 14, gap: 10 },
  tab: { flex: 1, minHeight: 44, justifyContent: 'flex-end' },
  tabWords: { flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingBottom: 5 },
  fleuron: { marginRight: -1, alignSelf: 'center' },
  tabLabel: { fontFamily: font.dmSerif.regular, fontSize: 21, lineHeight: 26, color: ink.sepia, flexShrink: 1 },
  tabLabelOff: { color: ink.sepiaFaint },
  tabCount: { fontFamily: font.cormorant.bold, fontSize: 17, lineHeight: 22, color: ink.tomato, fontVariant: ['lining-nums'] },
  tabRule: {},
  tabRuleOff: { height: 1, marginBottom: 4.5, backgroundColor: ink.cardEdge },
  summaryRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, minHeight: 44 },
  summary: { flex: 1, fontFamily: font.cormorant.semiboldItalic, fontSize: 15.5, lineHeight: 19, color: ink.sepiaSoft, fontVariant: ['lining-nums'] },
  clear: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center' },
  clearText: { fontFamily: font.sofia.bold, fontSize: 12.5, letterSpacing: 1.8, color: ink.tomato },

  line: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingLeft: 12, paddingRight: 10, paddingVertical: 5, gap: 9 },
  lineSelected: { backgroundColor: ink.cardShade },
  bullet: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', right: -6, top: -4 },
  words: { flex: 1 },
  first: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  title: { fontFamily: font.dmSerif.regular, fontSize: 18, lineHeight: 23, color: ink.sepia, flexShrink: 1 },
  next: { fontFamily: font.reenie.regular, fontSize: 20, lineHeight: 21, color: ink.biro, paddingRight: 5, flexShrink: 0 },
  leader: { flex: 1, minWidth: 12, height: 1, borderBottomWidth: 1.5, borderStyle: 'dotted', borderColor: ink.sepiaFaint, marginBottom: 4 },
  price: { fontFamily: font.cormorant.bold, fontVariant: ['lining-nums'], fontSize: 17, lineHeight: 22, color: ink.sepia, flexShrink: 0 },
  second: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  wraps: { flexWrap: 'wrap', rowGap: 0 },
  about: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 16, lineHeight: 20, color: ink.sepiaSoft, flexShrink: 1 },
  hand: { fontFamily: font.reenie.regular, fontSize: 20, lineHeight: 21, color: ink.biro, flexShrink: 2, paddingRight: 5 },
  why: { fontFamily: font.sofia.medium, fontSize: 12.5, lineHeight: 16, letterSpacing: 0.3, color: ink.tomatoDeep },
  pressed: { opacity: 0.6 },

  rest: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  restRule: { flex: 1, height: 1, backgroundColor: ink.cardEdge },
  restText: { fontFamily: font.sofia.bold, fontSize: 12, letterSpacing: 2.2, color: ink.sepiaFaint },
  how: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 16, lineHeight: 18, color: ink.tomatoDeep, paddingHorizontal: 14, paddingTop: 5, paddingBottom: 1 },
  empty: { fontFamily: font.cormorant.semiboldItalic, fontVariant: ['lining-nums'], fontSize: 18, lineHeight: 24, color: ink.sepiaSoft, paddingHorizontal: 22, paddingTop: 22, textAlign: 'center' },
  footnote: { fontFamily: font.sofia.medium, fontSize: 13, lineHeight: 18, color: ink.sepiaSoft, paddingHorizontal: 16, paddingTop: 12 },
});

export default memo(MenuCard);
