import IconSearch from '@tabler/icons-react-native/IconSearch';
import IconX from '@tabler/icons-react-native/IconX';
import { memo, useCallback, useMemo, useState, type Ref } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { ItemView } from '@/core';
import type { ListViewLink } from '@/forms/contract';
import { dayMonthYear, score } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import type { FormTab, FormTabs } from '@/forms/shared/tabs';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { Print } from '@/ui/pictures/Print';

import { waterColour } from './chart/colour';
import { RING, WET } from './palette';
import { BuoyMark, FloatMark, wavePath, type FloatState } from './parts';
import { kindName, sizeOf } from './regions';
import { offsetsOf, rowHeight, type DrawerRow, type Section } from './rows';
import type { ChartWords } from './wording';

export interface DrawerProps {
  tabs: FormTabs;
  words: ChartWords;
  rows: DrawerRow[];
  sections: Section[];
  /** The one section being shown, or null for all. */
  only: string | null;
  query: string;
  columns: number;
  nextId: string | null;
  selectedId: string | null;
  canShortlist: boolean;
  listRef?: Ref<FlatList<DrawerRow>>;
  onChoose(item: ItemView): void;
  onFlag(item: ItemView): void;
  onSection(section: Section | null): void;
  onQuery(query: string): void;
  /** Little room: the field for finding is folded into a button at the head of the index. */
  tight: boolean;
  /** Other ways of looking at the list, offered at the foot. */
  others: ListViewLink[];
  bottomInset: number;
  /** Said in place of rows when a tab has none. */
  nothing: { title: string; line: string };
}

/** What there is to say of a water in one line of small capitals: "SEA · 570,000 KM²". */
function factsOf(item: ItemView, home: boolean): string {
  if (!home) return item.subtitle ?? '';
  const temp = typeof item.facts?.tempC === 'number' ? `${item.facts.tempC}°C` : '';
  return [item.subtitle, kindName(item.facts?.kind), sizeOf(item.facts?.areaKm2), temp].filter(Boolean).join('  ·  ');
}

/** How much larger the lettering is than usual: the rows, tabs and fields are as much taller. */
const useText = () => grown(useWindowDimensions().fontScale, PAINTED);

/** The two tabs, the finding of things, and under them everything on the tab that is up. */
export function Drawer(props: DrawerProps) {
  const { tabs, words, rows, sections, only, query, columns, nextId, selectedId, canShortlist, listRef, onChoose, onFlag, onSection, onQuery, others, bottomInset, nothing, tight } = props;
  const text = useText();
  const [finding, setFinding] = useState(false);
  const offsets = useMemo(() => offsetsOf(rows, text), [rows, text]);
  const getItemLayout = useCallback(
    (_data: ArrayLike<DrawerRow> | null | undefined, index: number) => ({ length: rowHeight(rows[index]?.kind ?? 'todo', text), offset: offsets[index] ?? 0, index }),
    [rows, offsets, text],
  );
  const renderItem = useCallback(
    ({ item: row }: { item: DrawerRow }) => {
      switch (row.kind) {
        case 'head':
          return <Head title={row.title} note={row.note} quiet={row.quiet} />;
        case 'how':
          return (
            <View style={[styles.note, { height: rowHeight('how', text) }]}>
              <Text maxFontSizeMultiplier={PAINTED} style={styles.how}>
                {row.text}
              </Text>
            </View>
          );
        case 'note':
          return (
            <View style={[styles.note, { height: rowHeight('note', text) }]}>
              <Text maxFontSizeMultiplier={PAINTED} numberOfLines={3} style={styles.noteText}>
                {row.text}
              </Text>
            </View>
          );
        default:
          return (
            <View style={[styles.line, { height: rowHeight(row.kind, text) }]}>
              {row.items.map((item) => (
                <Cell
                  key={item.id}
                  item={item}
                  words={words}
                  quiet={row.kind === 'todo' && row.quiet}
                  isNext={item.id === nextId}
                  selected={item.id === selectedId}
                  canFlag={canShortlist && item.status === 'todo'}
                  onPress={onChoose}
                  onFlag={onFlag}
                />
              ))}
              {row.items.length < columns ? <View style={styles.cellGap} /> : null}
            </View>
          );
      }
    },
    [words, nextId, selectedId, canShortlist, onChoose, onFlag, columns, text],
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
            <view.icon size={16} color={WET.sand} strokeWidth={1.8} />
            <Text maxFontSizeMultiplier={PAINTED} style={styles.footText}>
              {view.label.toUpperCase()}
            </Text>
          </Pressable>
        ))}
      </View>
    ) : (
      <View style={{ height: bottomInset + 18 }} />
    );

  const todoUp = tabs.tab === 'todo';
  const index = todoUp && sections.length > 1;
  const field = !tight || !index || finding || !!query;
  return (
    <View style={styles.fill}>
      <View {...tabs.listProps} style={styles.tabs}>
        <Tab tab={tabs.todo} mark="todo" />
        <Tab tab={tabs.done} mark="done" />
      </View>
      {field ? <View style={[styles.tools, tight && styles.toolsTight]}>
        <View style={[styles.find, { height: Math.round(44 * text) }]}>
          <IconSearch size={16} color={WET.sand} strokeWidth={2} />
          <TextInput
            value={query}
            autoFocus={finding}
            onBlur={() => setFinding(false)}
            onChangeText={onQuery}
            placeholder={words.find}
            placeholderTextColor="rgba(251,235,208,0.5)"
            accessibilityLabel={words.find}
            maxLength={60}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            maxFontSizeMultiplier={PAINTED}
            style={[styles.findInput, { height: Math.round(44 * text) }]}
          />
          {query ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Clear what was typed" onPress={() => onQuery('')} style={styles.findClear}>
              <IconX size={16} color={WET.cream} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>
      </View> : null}
      {index && (!tight || !field) ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.index} contentContainerStyle={styles.indexRow}>
          {tight ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={words.find}
              onPress={() => {
                haptic.tap();
                setFinding(true);
              }}
              style={({ pressed }) => [styles.chip, styles.glass, { height: Math.round(44 * text), width: Math.round(44 * text), borderRadius: 40, opacity: pressed ? 0.6 : 1 }]}>
              <IconSearch size={18} color={WET.cream} strokeWidth={2} />
            </Pressable>
          ) : null}
          <Chip label="All" count="" on={only === null} said="Everything. Show all of it" onPress={() => onSection(null)} />
          {sections.map((section) => (
            <Chip
              key={section.id}
              label={section.short}
              count={`${section.done}/${section.total}`}
              on={only === section.id}
              said={`${section.title}, ${section.done} of ${section.total} ${words.done}. Show it`}
              onPress={() => onSection(section)}
            />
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
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={9}
        keyboardShouldPersistTaps="handled"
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

/**
 * A tab, lettered on the surface: the float before it is the same one that
 * marks the rows under it, so the two tabs are also the key to the list. The
 * one that is up rides a wave.
 */
function Tab({ tab, mark }: { tab: FormTab; mark: FloatState }) {
  const height = Math.round(44 * useText());
  return (
    <Pressable {...tab.props} style={({ pressed }) => [styles.tab, { height, opacity: pressed ? 0.7 : tab.selected ? 1 : 0.62 }]}>
      <FloatMark state={mark} colour="#2E8C96" size={22} />
      <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.tabText}>
        {tab.label.toUpperCase()}
      </Text>
      <Text maxFontSizeMultiplier={PAINTED} style={styles.tabCount}>
        {tab.count}
      </Text>
      {tab.selected ? (
        <Svg width={96} height={8} viewBox="0 6 96 8" style={styles.tabWave} aria-hidden>
          <Path d={wavePath(96, false)} fill="none" stroke={WET.cream} strokeWidth={1.8} strokeLinecap="round" />
        </Svg>
      ) : null}
    </Pressable>
  );
}

function Chip({ label, count, on, said, onPress }: { label: string; count: string; on: boolean; said: string; onPress(): void }) {
  const height = Math.round(44 * useText());
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={said}
      aria-pressed={on}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.chip, on && styles.chipOn, { height, borderRadius: height / 2, opacity: pressed ? 0.6 : 1 }]}>
      <Text maxFontSizeMultiplier={PAINTED} style={[styles.chipName, on && styles.chipNameOn]}>
        {label.toUpperCase()}
      </Text>
      {count ? (
        <Text maxFontSizeMultiplier={PAINTED} style={[styles.chipCount, on && styles.chipNameOn]}>
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}

const Head = memo(function Head({ title, note, quiet }: { title: string; note: string; quiet: boolean }) {
  return (
    <View style={[styles.head, { height: rowHeight('head', useText()) }]}>
      <Text accessibilityRole="header" numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={[styles.headText, quiet && { color: WET.sand }]}>
        {title.toUpperCase()}
      </Text>
      <View style={styles.headRule} />
      <Text maxFontSizeMultiplier={PAINTED} style={styles.headNote}>
        {note.toUpperCase()}
      </Text>
    </View>
  );
});

interface CellProps {
  item: ItemView;
  words: ChartWords;
  quiet: boolean;
  isNext: boolean;
  selected: boolean;
  canFlag: boolean;
  onPress(item: ItemView): void;
  onFlag(item: ItemView): void;
}

/** One thing on the list: its float on the rope, its name, and what there is to say of it. */
const Cell = memo(function Cell({ item, words, quiet, isNext, selected, canFlag, onPress, onFlag }: CellProps) {
  const done = item.status === 'done';
  const times = 1 + (item.visits?.length ?? 0);
  const short = !!item.shortlisted && canFlag;
  const state: FloatState = done ? 'done' : isNext ? 'next' : short ? 'short' : 'todo';
  const facts = done
    ? [dayMonthYear(item.doneAt), times > 1 ? words.times(times) : ''].filter(Boolean).join('  ·  ')
    : factsOf(item, words.home);
  const said =
    `${item.title}, ${done ? words.done : isNext ? 'next' : short ? 'on the shortlist' : words.todo}` +
    (done && times > 1 ? `, ${words.times(times)}` : '') +
    (item.picture ? ', has a picture' : '');
  return (
    <View style={[styles.cell, selected && styles.cellOn]}>
      {/* The rope the floats are threaded on, running on into the next row. */}
      <View pointerEvents="none" style={styles.rope} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={said}
        accessibilityHint="Shows it on the chart"
        onPress={() => {
          haptic.tap();
          onPress(item);
        }}
        style={({ pressed }) => [styles.cellMain, { opacity: pressed ? 0.6 : 1 }]}>
        <FloatMark state={state} colour={waterColour(item)} />
        <View style={styles.cellWords}>
          <View style={styles.nameLine}>
            <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={[styles.name, quiet && !isNext && styles.nameQuiet]}>
              {item.title}
            </Text>
            {isNext ? (
              <Text maxFontSizeMultiplier={PAINTED} style={styles.next}>
                NEXT
              </Text>
            ) : null}
          </View>
          {facts ? (
            <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.facts}>
              {facts.toUpperCase()}
            </Text>
          ) : null}
          {done && item.note ? (
            <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.said}>
              {item.note}
            </Text>
          ) : null}
        </View>
        {done && item.score !== undefined ? (
          <View style={styles.score} accessible accessibilityLabel={`Scored ${score(item.score)} out of ten`}>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.scoreText}>
              {score(item.score)}
            </Text>
          </View>
        ) : null}
        {item.picture ? (
          <View style={styles.thumb}>
            <Print picture={item.picture} size={done ? 40 : 30} tilt={(item.id.length % 2 ? 1 : -1) * 4} />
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
          <BuoyMark on={!!item.shortlisted} />
        </Pressable>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  tabs: { flexDirection: 'row', gap: 4, paddingHorizontal: 12, paddingTop: 21 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  tabText: { fontFamily: font.barlow.bold, fontSize: 15, lineHeight: 19, letterSpacing: 2.2, paddingLeft: 2.2, color: WET.cream, flexShrink: 1 },
  tabCount: { fontFamily: font.barlow.medium, fontSize: 15, lineHeight: 19, color: WET.sand },
  tabWave: { position: 'absolute', bottom: 0, alignSelf: 'center' },
  tools: { paddingHorizontal: 14, paddingTop: 6, paddingBottom: 8 },
  toolsTight: { paddingTop: 5, paddingBottom: 3 },
  glass: { paddingHorizontal: 0, justifyContent: 'center', borderColor: 'rgba(251,235,208,0.4)', backgroundColor: 'rgba(4,16,20,0.3)' },
  find: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 14, borderRadius: 30, borderWidth: 1.2, borderColor: 'rgba(251,235,208,0.4)', backgroundColor: 'rgba(4,16,20,0.3)' },
  findInput: { flex: 1, fontFamily: font.cormorant.semiboldItalic, fontSize: 18, color: WET.cream, paddingVertical: 0, outlineStyle: 'none' } as object,
  findClear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  index: { flexGrow: 0 },
  indexRow: { paddingHorizontal: 14, gap: 6, paddingTop: 5, paddingBottom: 3 },
  chip: { paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: WET.rule },
  chipOn: { backgroundColor: WET.cream, borderColor: WET.cream },
  chipName: { fontFamily: font.barlow.bold, fontSize: 12.5, lineHeight: 16, letterSpacing: 1.2, color: WET.cream },
  chipNameOn: { color: '#12333A' },
  chipCount: { fontFamily: font.barlow.medium, fontSize: 12.5, lineHeight: 16, color: WET.sand },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, paddingHorizontal: 16, paddingBottom: 8 },
  headText: { fontFamily: font.barlow.bold, fontSize: 12.5, lineHeight: 15, letterSpacing: 2.3, color: WET.cream, flexShrink: 1 },
  headRule: { flex: 1, minWidth: 12, height: StyleSheet.hairlineWidth, marginBottom: 5, backgroundColor: WET.rule },
  headNote: { fontFamily: font.barlow.semibold, fontSize: 12, lineHeight: 15, letterSpacing: 1.2, color: WET.sand },
  note: { paddingHorizontal: 18, justifyContent: 'center' },
  how: { fontFamily: font.cormorant.semiboldItalic, fontSize: 15.5, lineHeight: 18, color: WET.cream },
  noteText: { fontFamily: font.cormorant.semiboldItalic, fontSize: 15.5, lineHeight: 18, color: WET.sand },
  line: { flexDirection: 'row', paddingHorizontal: 6, gap: 6 },
  cell: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  cellOn: { backgroundColor: 'rgba(251,235,208,0.1)' },
  cellGap: { flex: 1 },
  rope: { position: 'absolute', left: 22, top: 0, bottom: 0, width: 2, borderLeftWidth: 2, borderLeftColor: 'rgba(233,223,203,0.26)', borderStyle: 'dashed' },
  cellMain: { flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 10 },
  cellWords: { flex: 1 },
  nameLine: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  name: { fontFamily: font.cormorant.boldItalic, fontSize: 20, lineHeight: 23, color: WET.cream, flexShrink: 1, paddingRight: 3 },
  nameQuiet: { fontFamily: font.cormorant.semiboldItalic, color: 'rgba(251,235,208,0.86)' },
  next: { fontFamily: font.barlow.bold, fontSize: 11.5, lineHeight: 14, letterSpacing: 1.6, color: RING.glow },
  facts: { fontFamily: font.barlow.semibold, fontSize: 11.5, lineHeight: 14, letterSpacing: 0.9, color: WET.sand },
  said: { fontFamily: font.caveat.semibold, fontSize: 17, lineHeight: 20, color: WET.cream, paddingRight: 5 },
  score: { minWidth: 34, height: 34, borderRadius: 17, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', borderWidth: 1.2, borderColor: WET.cream, marginRight: 8 },
  scoreText: { fontFamily: font.barlow.bold, fontSize: 14, lineHeight: 17, color: WET.cream },
  thumb: { marginRight: 10 },
  flag: { width: 44, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4, paddingHorizontal: 16, paddingTop: 14 },
  footLead: { fontFamily: font.barlow.bold, fontSize: 11.5, letterSpacing: 2, color: WET.quiet, marginRight: 6 },
  footLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10 },
  footText: { fontFamily: font.barlow.semibold, fontSize: 12.5, letterSpacing: 1.4, color: WET.cream },
  nothing: { paddingHorizontal: 22, paddingVertical: 22, gap: 4 },
  nothingTitle: { fontFamily: font.cormorant.boldItalic, fontSize: 24, lineHeight: 28, color: WET.cream },
  nothingLine: { fontFamily: font.cormorant.semiboldItalic, fontSize: 17, lineHeight: 21, color: WET.sand },
});
