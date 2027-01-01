import IconFlag from '@tabler/icons-react-native/IconFlag';
import IconFlagFilled from '@tabler/icons-react-native/IconFlagFilled';
import { memo, useCallback, useMemo, useState, type Ref } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';

import type { ItemView } from '@/core';
import type { ListViewLink } from '@/forms/contract';
import { score, stamp } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import type { FormTab, FormTabs } from '@/forms/shared/tabs';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { Print } from '@/ui/pictures/Print';

import { POSTER } from './palette';
import { Bead, LeafLabel } from './parts';
import { offsetsOf, rowHeight, type DrawerRow, type Section } from './rows';
import type { PosterWords } from './wording';

export interface DrawerProps {
  tabs: FormTabs;
  words: PosterWords;
  rows: DrawerRow[];
  /** The groups of the to-do tab, for the index along the top. */
  sections: Section[];
  columns: number;
  nextId: string | null;
  selectedId: string | null;
  canShortlist: boolean;
  colourOf(id: string): string;
  listRef?: Ref<FlatList<DrawerRow>>;
  onChoose(item: ItemView): void;
  onFlag(item: ItemView): void;
  onSection(section: Section): void;
  /** The timeline, where the list has one to go to. */
  timeline?: ListViewLink;
  /** Other ways of looking at the list, offered at the foot. */
  others: ListViewLink[];
  bottomInset: number;
  /** Said in place of rows when a tab has none. */
  nothing: { title: string; line: string };
}

/** How much larger the lettering is than usual: the rows and tabs are as much taller. */
const useText = () => grown(useWindowDimensions().fontScale, PAINTED);

/** The two tabs, and under them everything on the one that is up. */
export function Drawer(props: DrawerProps) {
  const { tabs, words, rows, sections, columns, nextId, selectedId, canShortlist, colourOf, listRef, onChoose, onFlag, onSection, timeline, others, bottomInset, nothing } = props;
  const text = useText();
  const offsets = useMemo(() => offsetsOf(rows, text), [rows, text]);
  const getItemLayout = useCallback(
    (_data: ArrayLike<DrawerRow> | null | undefined, index: number) => ({ length: rowHeight(rows[index]?.kind ?? 'items', text), offset: offsets[index] ?? 0, index }),
    [rows, offsets, text],
  );
  const renderItem = useCallback(
    ({ item: row }: { item: DrawerRow }) => {
      switch (row.kind) {
        case 'head':
          return <Head title={row.title} note={row.note} quiet={row.quiet} />;
        case 'note':
          return (
            <View style={[styles.note, { height: rowHeight('note', text) }]}>
              <Text maxFontSizeMultiplier={PAINTED} style={styles.noteText}>
                {row.text}
              </Text>
            </View>
          );
        case 'how':
          return (
            <View style={[styles.how, { height: rowHeight('how', text) }]}>
              <Text maxFontSizeMultiplier={PAINTED} style={styles.howText}>
                {row.text}
              </Text>
            </View>
          );
        case 'link':
          return timeline ? <YearsLink words={words} onPress={timeline.onPress} /> : null;
        case 'items':
          return (
            <View style={[styles.line, { height: rowHeight('items', text) }]}>
              {row.items.map((item) => (
                <Cell
                  key={item.id}
                  item={item}
                  words={words}
                  quiet={row.quiet}
                  isNext={item.id === nextId}
                  selected={item.id === selectedId}
                  canFlag={canShortlist && item.status === 'todo'}
                  colour={colourOf(item.id)}
                  onPress={onChoose}
                  onFlag={onFlag}
                />
              ))}
              {row.items.length < columns ? <View style={styles.cellGap} /> : null}
            </View>
          );
      }
    },
    [timeline, words, nextId, selectedId, canShortlist, colourOf, onChoose, onFlag, columns, text],
  );
  const foot =
    others.length > 0 ? (
      <View style={[styles.foot, { paddingBottom: bottomInset + 18 }]}>
        <Text maxFontSizeMultiplier={PAINTED} style={styles.footLead}>ALSO</Text>
        {others.map((view) => (
          <Pressable
            key={view.id}
            accessibilityRole="button"
            accessibilityLabel={view.label}
            onPress={() => {
              haptic.tap();
              view.onPress();
            }}
            style={({ pressed }) => [styles.footLink, { opacity: pressed ? 0.6 : 1 }]}>
            <view.icon size={16} color={POSTER.gold} strokeWidth={1.8} />
            <Text maxFontSizeMultiplier={PAINTED} style={styles.footText}>
              {view.label.toUpperCase()}
            </Text>
          </Pressable>
        ))}
      </View>
    ) : (
      <View style={{ height: bottomInset + 18 }} />
    );

  return (
    <View style={styles.fill}>
      <View {...tabs.listProps} style={styles.tabs}>
        <Tab tab={tabs.todo} />
        <Tab tab={tabs.done} />
      </View>
      {tabs.tab === 'todo' && sections.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.index} contentContainerStyle={styles.indexRow}>
          {sections.map((section) => (
            <Pressable
              key={section.title}
              accessibilityRole="button"
              accessibilityLabel={`${section.title}, ${section.done} of ${section.total} ${words.done}. Show it`}
              onPress={() => {
                haptic.tap();
                onSection(section);
              }}
              style={({ pressed }) => [styles.chip, { height: Math.round(44 * text), opacity: pressed ? 0.6 : 1 }]}>
              <Text maxFontSizeMultiplier={PAINTED} style={styles.chipName}>
                {section.short}
              </Text>
              <Text maxFontSizeMultiplier={PAINTED} style={styles.chipCount}>
                {section.done}/{section.total}
              </Text>
              <View style={styles.chipBar}>
                <View style={[styles.chipDone, { width: `${section.total > 0 ? (section.done / section.total) * 100 : 0}%` }]} />
              </View>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <FlatList
        key={`${tabs.tab}-${columns}`}
        ref={listRef}
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        extraData={selectedId}
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={9}
        style={styles.fill}
        ListEmptyComponent={
          <View style={styles.nothing}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.nothingTitle}>{nothing.title}</Text>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.nothingLine}>{nothing.line}</Text>
          </View>
        }
        ListFooterComponent={foot}
      />
    </View>
  );
}

/** A tab cut like the poster's labels: leaf when it is the one up, a gold line when it is not. */
function Tab({ tab }: { tab: FormTab }) {
  const [width, setWidth] = useState(0);
  const height = Math.round(44 * useText());
  const measure = (event: LayoutChangeEvent) => setWidth(Math.round(event.nativeEvent.layout.width));
  return (
    <Pressable {...tab.props} onLayout={measure} style={({ pressed }) => [styles.tab, { height }, !tab.selected && styles.tabDown, { opacity: pressed ? 0.75 : 1 }]}>
      {tab.selected ? <LeafLabel width={width} height={height} cut={7} /> : null}
      <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={[styles.tabText, { color: tab.selected ? POSTER.ink : POSTER.goldPale }]}>
        {tab.label.toUpperCase()}
      </Text>
      <Text maxFontSizeMultiplier={PAINTED} style={[styles.tabCount, { color: tab.selected ? POSTER.ink : POSTER.soft }]}>
        {tab.count}
      </Text>
    </Pressable>
  );
}

const Head = memo(function Head({ title, note, quiet }: { title: string; note: string; quiet: boolean }) {
  return (
    <View style={[styles.head, { height: rowHeight('head', useText()) }]}>
      <Text accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={[styles.headText, quiet && { color: POSTER.soft }]}>
        {title.toUpperCase()}
      </Text>
      <View style={[styles.headRule, quiet && { backgroundColor: POSTER.faintRule }]} />
      <Text maxFontSizeMultiplier={PAINTED} style={styles.headNote}>
        {note}
      </Text>
    </View>
  );
});

function YearsLink({ words, onPress }: { words: PosterWords; onPress(): void }) {
  const text = useText();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={words.years}
      accessibilityHint={words.yearsHint}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.years, { height: rowHeight('link', text) - 10, opacity: pressed ? 0.65 : 1 }]}>
      {/* A run of years, as they are down the timeline. */}
      <View style={styles.yearsMark} aria-hidden>
        {[0, 1, 2].map((dot) => (
          <View key={dot} style={[styles.yearsDot, dot === 0 && { backgroundColor: POSTER.marker }]} />
        ))}
      </View>
      <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.yearsText}>
        {words.years}
      </Text>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.yearsArrow}>→</Text>
    </Pressable>
  );
}

interface CellProps {
  item: ItemView;
  words: PosterWords;
  quiet: boolean;
  isNext: boolean;
  selected: boolean;
  canFlag: boolean;
  colour: string;
  onPress(item: ItemView): void;
  onFlag(item: ItemView): void;
}

/** One thing on the list: its bead, its name, and what there is to say of it. */
const Cell = memo(function Cell({ item, words, quiet, isNext, selected, canFlag, colour, onPress, onFlag }: CellProps) {
  const done = item.status === 'done';
  const times = 1 + (item.visits?.length ?? 0);
  const long = item.title.length > 32;
  const state = done ? 'done' : isNext ? 'next' : item.shortlisted && canFlag ? 'short' : 'todo';
  const facts = done
    ? [stamp(item.doneAt), item.score === undefined ? '' : score(item.score), times > 1 ? `×${times}` : ''].filter(Boolean).join('  ·  ')
    : isNext
      ? 'NEXT'
      : '';
  const said =
    `${item.title}, ${done ? words.done : isNext ? 'next' : item.shortlisted && canFlag ? 'on the shortlist' : words.todo}` +
    (done && times > 1 ? `, ${words.times(times)}` : '') +
    (item.picture ? ', has a picture' : '');
  return (
    <View style={[styles.cell, selected && styles.cellOn]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={said}
        accessibilityHint="Shows it on the poster"
        onPress={() => {
          haptic.tap();
          onPress(item);
        }}
        style={({ pressed }) => [styles.cellMain, { opacity: pressed ? 0.6 : 1 }]}>
        <Bead id={item.id} state={state} colour={colour} />
        <View style={styles.cellWords}>
          <Text numberOfLines={long ? 2 : 1} maxFontSizeMultiplier={PAINTED} style={[styles.name, quiet && !isNext && styles.nameQuiet, long && styles.nameLong]}>
            {item.title}
          </Text>
          {facts ? (
            <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={[styles.facts, isNext && { color: POSTER.marker }]}>
              {facts}
            </Text>
          ) : null}
        </View>
        {item.picture ? (
          <View style={styles.thumb}>
            <Print picture={item.picture} size={30} tilt={(item.id.length % 2 ? 1 : -1) * 4} />
          </View>
        ) : null}
      </Pressable>
      {canFlag ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={item.shortlisted ? `Take ${item.title} off the shortlist` : `Put ${item.title} on the shortlist`}
          aria-pressed={!!item.shortlisted}
          onPress={() => {
            haptic.step();
            onFlag(item);
          }}
          style={({ pressed }) => [styles.flag, { opacity: pressed ? 0.5 : 1 }]}>
          {item.shortlisted ? <IconFlagFilled size={18} color={POSTER.pink} /> : <IconFlag size={18} color={POSTER.quiet} strokeWidth={1.6} />}
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, paddingTop: 9, paddingBottom: 5 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  tabDown: { borderWidth: 1, borderColor: POSTER.rule },
  tabText: { fontFamily: font.jost.bold, fontSize: 12.5, lineHeight: 17, letterSpacing: 1.9, paddingLeft: 1.9 },
  tabCount: { fontFamily: font.dmMono.medium, fontSize: 12, lineHeight: 17 },
  index: { flexGrow: 0 },
  indexRow: { paddingHorizontal: 14, gap: 6, paddingBottom: 2 },
  chip: { minWidth: 62, paddingHorizontal: 8, justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: POSTER.rule },
  chipName: { fontFamily: font.jost.bold, fontSize: 10.5, lineHeight: 13, letterSpacing: 1.3, color: POSTER.goldPale },
  chipCount: { fontFamily: font.dmMono.medium, fontSize: 10.5, lineHeight: 14, color: POSTER.soft },
  chipBar: { height: 2.5, marginTop: 3, backgroundColor: 'rgba(232,207,134,0.2)' },
  chipDone: { height: 2.5, backgroundColor: '#F0643C' },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 16, paddingBottom: 6 },
  headText: { fontFamily: font.jost.bold, fontSize: 11, lineHeight: 14, letterSpacing: 2.2, color: POSTER.gold },
  headRule: { flex: 1, height: StyleSheet.hairlineWidth, marginBottom: 4, backgroundColor: POSTER.rule },
  headNote: { fontFamily: font.dmMono.medium, fontSize: 11, lineHeight: 14, color: POSTER.soft },
  how: { paddingHorizontal: 16, justifyContent: 'center' },
  howText: { fontFamily: font.caveat.semibold, fontSize: 17.5, lineHeight: 19, color: POSTER.marker },
  note: { paddingHorizontal: 16, justifyContent: 'center' },
  noteText: { fontFamily: font.caveat.semibold, fontSize: 18, lineHeight: 21, color: POSTER.marker },
  line: { flexDirection: 'row', paddingHorizontal: 8, gap: 6 },
  cell: { flex: 1, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: POSTER.faintRule },
  cellOn: { backgroundColor: POSTER.raised },
  cellGap: { flex: 1 },
  cellMain: { flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 8 },
  cellWords: { flex: 1 },
  name: { fontFamily: font.jost.semibold, fontSize: 16, lineHeight: 21, color: POSTER.cream },
  // Two lines, and what is said under them, in the height of a row.
  nameLong: { fontSize: 13.5, lineHeight: 15.5 },
  nameQuiet: { fontFamily: font.jost.medium, color: '#C4CCDF' },
  facts: { fontFamily: font.dmMono.medium, fontSize: 10.5, lineHeight: 14, letterSpacing: 0.3, color: POSTER.soft },
  thumb: { marginRight: 8 },
  flag: { width: 44, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  years: { marginHorizontal: 14, marginTop: 4, marginBottom: 6, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: POSTER.rule, borderStyle: 'dashed' },
  yearsMark: { width: 14, height: 30, alignItems: 'center', justifyContent: 'space-between', borderLeftWidth: 0 },
  yearsDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: POSTER.gold },
  yearsText: { flex: 1, fontFamily: font.caveat.bold, fontSize: 21, lineHeight: 26, color: POSTER.marker },
  yearsArrow: { fontFamily: font.jost.semibold, fontSize: 17, color: POSTER.marker },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, paddingHorizontal: 16, paddingTop: 16 },
  footLead: { fontFamily: font.jost.bold, fontSize: 10.5, letterSpacing: 2, color: POSTER.quiet, marginRight: 6 },
  footLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10 },
  footText: { fontFamily: font.jost.semibold, fontSize: 11.5, letterSpacing: 1.5, color: POSTER.goldPale },
  nothing: { paddingHorizontal: 22, paddingVertical: 26, gap: 4 },
  nothingTitle: { fontFamily: font.jost.bold, fontSize: 17, lineHeight: 23, color: POSTER.cream },
  nothingLine: { fontFamily: font.caveat.semibold, fontSize: 20, lineHeight: 24, color: POSTER.marker },
});
