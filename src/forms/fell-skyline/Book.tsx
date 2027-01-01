import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { FlatList, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ListRenderItemInfo } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';

import { haptic } from '../shared/haptics';
import type { FormTabs } from '../shared/tabs';
import { TABS_H, type Layout } from './metrics';
import { paper } from './palette';
import { metresOf } from './range/model';
import { Row, ROW_H } from './Row';
import { GUIDES, type Wording } from './wording';

const HEAD_H = 40;
/** The line that says how to tick: two of them at the narrowest. */
const HOW_H = 38;
const FILTERS_H = 46;

/** Heights are sorted into these, in metres. */
const BANDS = [
  { id: 'high', label: 'Over 800 m', from: 800, to: Infinity },
  { id: 'upper', label: '600 to 800 m', from: 600, to: 800 },
  { id: 'middle', label: '400 to 600 m', from: 400, to: 600 },
  { id: 'low', label: 'Under 400 m', from: 0, to: 400 },
] as const;
type BandId = (typeof BANDS)[number]['id'];

type Line =
  | { kind: 'how'; key: string }
  | { kind: 'head'; key: string; label: string; count: number; hint: string; strong: boolean }
  | { kind: 'row'; key: string; item: ItemView; quiet: boolean };

interface Props {
  layout: Layout;
  w: Wording;
  tabs: FormTabs;
  /** The third tab is up: the book has sunk out of the way. */
  flying: boolean;
  /** A card lies on its pages: they are not to be read or pressed until it is put away. */
  covered: boolean;
  onFly(): void;
  onRead(): void;
  /** 0 with the book open, 1 with it sunk. */
  sink: SharedValue<number>;
  items: readonly ItemView[];
  shortlist: readonly ItemView[];
  rest: readonly ItemView[];
  done: readonly ItemView[];
  next: ItemView | null;
  picked: string | null;
  outlineOf(id: string): ArrayLike<number> | null;
  onOpen(id: string): void;
  onAdd(): void;
}

/** The log book: its three tabs, and under them everything on the list, a line each. */
export const Book = memo(function Book(props: Props) {
  const { layout, w, tabs, flying, covered, onFly, onRead, sink, items, shortlist, rest, done, next, picked, outlineOf, onOpen, onAdd } = props;
  const [guide, setGuide] = useState<string | null>(null);
  const [band, setBand] = useState<BandId | null>(null);

  // What there is to choose between: the books that are on the list, and heights where enough have one.
  const guides = useMemo(() => {
    const seen = new Map<string, number>();
    for (const item of items) if (item.group) seen.set(item.group, (seen.get(item.group) ?? 0) + 1);
    const names = [...seen.keys()];
    const order = (name: string) => {
      const at = GUIDES.indexOf(name as (typeof GUIDES)[number]);
      return at < 0 ? GUIDES.length : at;
    };
    if (w.lakeland) names.sort((a, b) => order(a) - order(b));
    return names.length > 1 ? names : [];
  }, [items, w.lakeland]);
  const bands = useMemo(() => {
    const heights = items.map(metresOf).filter((value): value is number => value !== null);
    if (heights.length < 6) return [];
    const some = BANDS.filter(({ from, to }) => heights.some((value) => value >= from && value < to));
    return some.length > 1 ? some : [];
  }, [items]);
  const chosenGuide = guide && guides.includes(guide) ? guide : null;
  const chosenBand = bands.find(({ id }) => id === band) ?? null;

  const lines = useMemo<Line[]>(() => {
    const keep = (item: ItemView) => {
      if (chosenGuide && item.group !== chosenGuide) return false;
      if (!chosenBand) return true;
      const height = metresOf(item);
      return height !== null && height >= chosenBand.from && height < chosenBand.to;
    };
    if (tabs.tab === 'done') return done.filter(keep).map((item) => ({ kind: 'row', key: item.id, item, quiet: false }));
    const listed = shortlist.filter(keep);
    const others = rest.filter(keep);
    // How to tick one off is the first thing written on the page.
    const out: Line[] = listed.length + others.length > 0 ? [{ kind: 'how', key: 'how' }] : [];
    // Two sections only where there are two: a list with no "rest" has no divider.
    if (rest.length > 0 && (listed.length > 0 || others.length > 0)) {
      out.push({ kind: 'head', key: 'head-list', label: w.onList, count: listed.length, hint: shortlist.length === 0 ? w.restHint : '', strong: true });
    }
    for (const item of listed) out.push({ kind: 'row', key: item.id, item, quiet: false });
    if (others.length > 0) {
      out.push({ kind: 'head', key: 'head-rest', label: w.theRest, count: others.length, hint: '', strong: false });
      for (const item of others) out.push({ kind: 'row', key: item.id, item, quiet: true });
    }
    return out;
  }, [tabs.tab, shortlist, rest, done, chosenGuide, chosenBand, w]);

  // The lines, their headings and the filters are as much taller as their words are larger.
  const text = grown(useWindowDimensions().fontScale, PAINTED);
  const offsets = useMemo(() => {
    const out = new Array<number>(lines.length + 1);
    let at = 0;
    lines.forEach((line, index) => {
      out[index] = at;
      at += Math.round((line.kind === 'head' ? HEAD_H : line.kind === 'how' ? HOW_H : ROW_H) * text);
    });
    out[lines.length] = at;
    return out;
  }, [lines, text]);

  const wide = layout.book.width >= 560;
  const tight = layout.book.width < 360 * text;
  const small = layout.book.width < 360;
  // Its tab has under half of the book, beside the counts.
  const short = tight || layout.beside;
  const nextId = next?.id ?? null;
  const renderItem = useCallback(
    ({ item: line }: ListRenderItemInfo<Line>) =>
      line.kind === 'how' ? (
        <View style={[styles.how, { height: Math.round(HOW_H * text) }]}>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={2} style={styles.howWords}>{w.howToTick}</Text>
        </View>
      ) : line.kind === 'head' ? (
        <View style={[styles.head, { height: Math.round(HEAD_H * text) }]} accessibilityRole="header">
          <Text maxFontSizeMultiplier={PAINTED} style={[styles.headLabel, line.strong && styles.headStrong]}>{line.label}</Text>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.headCount}>{line.count}</Text>
          <View style={styles.headRule} />
          {line.hint ? <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.headHint}>{line.hint}</Text> : null}
        </View>
      ) : (
        <Row
          item={line.item}
          w={w}
          heights={outlineOf(line.item.id)}
          quiet={line.quiet}
          isNext={line.item.id === nextId}
          open={line.item.id === picked}
          wide={wide}
          tight={tight}
          cramped={small && text > 1}
          onPress={onOpen}
        />
      ),
    [w, outlineOf, nextId, picked, wide, tight, small, text, onOpen],
  );

  // Sunk under the foot of the page, its lines are out of sight: in a browser they must be out of the
  // keyboard's reach as well, or a Tab key walks into them and the browser scrolls the page to follow.
  const sheet = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    (sheet.current as unknown as { toggleAttribute?: (name: string, on: boolean) => void } | null)?.toggleAttribute?.('inert', flying || covered);
  }, [flying, covered]);

  const sinkStyle = useAnimatedStyle(() => ({ transform: [{ translateY: sink.get() * layout.sunk }] }));
  const { book } = layout;

  const filtered = !!chosenGuide || !!chosenBand;
  const nothing =
    items.length === 0
      ? { head: w.empty.head, body: w.empty.body, action: w.empty.add, onPress: onAdd }
      : filtered
        ? { head: w.noMatch.head, body: w.noMatch.body, action: w.noMatch.clear, onPress: () => { setGuide(null); setBand(null); } }
        : tabs.tab === 'done'
          ? { head: w.noneDone.head, body: w.noneDone.body, action: w.fly, onPress: onFly }
          : { head: w.allDone.head, body: w.allDone.body(items.length), action: w.fly, onPress: onFly };

  return (
    <Animated.View style={[styles.book, { left: book.left, top: book.top, width: book.width, height: book.height }, sinkStyle]}>
      <View {...tabs.listProps} style={styles.cover}>
        {[tabs.todo, tabs.done].map((one) => {
          const up = one.selected && !flying;
          return (
            <Pressable
              key={one.id}
              {...one.props}
              aria-selected={up}
              hitSlop={{ top: 1 }}
              onPress={() => {
                haptic.tap();
                one.props.onPress();
                onRead();
              }}
              style={[styles.tab, tight && styles.tabTight, up && styles.tabUp]}>
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={PAINTED} style={[styles.tabLabel, small && styles.tabLabelTight, up && styles.tabLabelUp]}>
                {one.label}
              </Text>
              <Text maxFontSizeMultiplier={PAINTED} style={[styles.tabCount, up && styles.tabCountUp]}>{one.count}</Text>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel={w.fly}
          aria-selected={flying}
          hitSlop={{ top: 1 }}
          onPress={() => {
            haptic.tap();
            if (flying) onRead();
            else onFly();
          }}
          style={[styles.tab, tight ? styles.tabTight : styles.tabFly, flying && styles.tabUp]}>
          <Svg width={19} height={11} viewBox="0 0 19 11">
            <Path d="M0.8 5.2C3.4 1.6 6.6 1.3 9.4 6.6 11.2 2.2 14.6 0.9 18.2 3.1" fill="none" stroke={flying ? paper.ink : paper.clothInk} strokeWidth={1.7} strokeLinecap="round" />
          </Svg>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={PAINTED} style={[styles.tabLabel, small && styles.tabLabelTight, flying && styles.tabLabelUp]}>
            {short ? w.flyShort : w.fly}
          </Text>
        </Pressable>
      </View>

      <View
        ref={sheet}
        style={styles.sheet}
        aria-hidden={flying || covered}
        importantForAccessibility={flying || covered ? 'no-hide-descendants' : 'auto'}>
        {guides.length > 0 || bands.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.filters, { height: Math.round(FILTERS_H * text) }]} contentContainerStyle={styles.filtersIn} keyboardShouldPersistTaps="handled">
            {guides.length > 0 ? <Chip label={w.allGuides} on={!chosenGuide} onPress={() => setGuide(null)} /> : null}
            {guides.map((name) => {
              const said = w.guide(name);
              return (
                <Chip
                  key={name}
                  number={said?.number ?? null}
                  label={said?.short ?? name}
                  spoken={said?.number ? `Book ${said.number}, ${said.name}` : name}
                  on={chosenGuide === name}
                  onPress={() => setGuide(chosenGuide === name ? null : name)}
                />
              );
            })}
            {guides.length > 0 && bands.length > 0 ? <View style={styles.between} /> : null}
            {bands.length > 0 ? <Chip label={w.anyHeight} on={!chosenBand} onPress={() => setBand(null)} /> : null}
            {bands.map(({ id, label }) => (
              <Chip key={id} label={label} on={chosenBand?.id === id} onPress={() => setBand(chosenBand?.id === id ? null : id)} />
            ))}
          </ScrollView>
        ) : null}
        <View style={styles.listBox}>
          <View pointerEvents="none" style={styles.margin} />
          <FlatList
            key={tabs.tab}
            data={lines}
            renderItem={renderItem}
            keyExtractor={(line) => line.key}
            getItemLayout={(_, index) => ({ length: (offsets[index + 1] ?? 0) - (offsets[index] ?? 0), offset: offsets[index] ?? 0, index })}
            extraData={picked}
            initialNumToRender={12}
            maxToRenderPerBatch={12}
            windowSize={7}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: Math.max(layout.insets.bottom, 12) + 28 }}
            ListEmptyComponent={
              <View style={styles.nothing}>
                <Text maxFontSizeMultiplier={PAINTED} style={styles.nothingHead}>{nothing.head}</Text>
                <Text maxFontSizeMultiplier={PAINTED} style={styles.nothingBody}>{nothing.body}</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    haptic.tap();
                    nothing.onPress();
                  }}
                  style={({ pressed }) => [styles.nothingButton, pressed && styles.pressed]}>
                  <Text maxFontSizeMultiplier={PAINTED} style={styles.nothingAction}>{nothing.action}</Text>
                </Pressable>
              </View>
            }
          />
        </View>
      </View>
    </Animated.View>
  );
});

function Chip({ label, number, spoken, on, onPress }: { label: string; number?: number | null; spoken?: string; on: boolean; onPress(): void }) {
  const height = Math.round(30 * grown(useWindowDimensions().fontScale, PAINTED));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={spoken ?? label}
      aria-pressed={on}
      hitSlop={{ top: 7, bottom: 7 }}
      onPress={() => {
        haptic.step();
        onPress();
      }}
      style={[styles.chip, { height, borderRadius: height / 2 }, on && styles.chipOn]}>
      {number ? <Text maxFontSizeMultiplier={PAINTED} style={[styles.chipNumber, on && styles.chipNumberOn]}>{number}</Text> : null}
      <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={[styles.chipLabel, on && styles.chipLabelOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  book: {
    position: 'absolute',
    shadowColor: '#0C1618', shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: -3 }, elevation: 12,
  },
  cover: {
    height: TABS_H, flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 6, gap: 3,
    backgroundColor: paper.cloth, borderTopLeftRadius: 13, borderTopRightRadius: 13,
    borderTopWidth: 1, borderColor: paper.clothDeep,
  },
  tab: {
    flex: 1, height: TABS_H - 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 6,
    borderTopLeftRadius: 8, borderTopRightRadius: 8,
  },
  tabFly: { flex: 1.3 },
  tabTight: { gap: 4, paddingHorizontal: 2 },
  tabLabelTight: { fontSize: 13, letterSpacing: 0.5 },
  tabUp: { backgroundColor: paper.sheet },
  tabLabel: { flexShrink: 1, fontFamily: font.sofia.bold, fontSize: 15, letterSpacing: 1.1, textTransform: 'uppercase', color: paper.clothInk },
  tabLabelUp: { color: paper.ink },
  tabCount: { fontFamily: font.dmMono.medium, fontSize: 11, color: paper.clothInk, opacity: 0.75 },
  tabCountUp: { color: paper.red, opacity: 1 },
  sheet: { flex: 1, backgroundColor: paper.sheet },
  filters: { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: paper.edge },
  filtersIn: { alignItems: 'center', paddingHorizontal: 10, gap: 6 },
  between: { width: 1, height: 20, backgroundColor: paper.edge, marginHorizontal: 5 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10,
    borderWidth: 1, borderColor: paper.edge,
  },
  chipOn: { backgroundColor: paper.ink, borderColor: paper.ink },
  chipNumber: { fontFamily: font.dmMono.medium, fontSize: 11, color: paper.red },
  chipNumberOn: { color: paper.goldWash },
  chipLabel: { fontFamily: font.sofia.semibold, fontSize: 14, letterSpacing: 0.5, color: paper.ink },
  chipLabelOn: { color: paper.sheet },
  listBox: { flex: 1 },
  // The red rule down a ledger's margin.
  margin: { position: 'absolute', left: 33, top: 0, bottom: 0, width: 1, backgroundColor: paper.red, opacity: 0.28 },
  how: { justifyContent: 'center', paddingLeft: 44, paddingRight: 10 },
  howWords: { fontFamily: font.caveat.semibold, fontSize: 16, lineHeight: 17, color: paper.soft },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingLeft: 44, paddingRight: 14, paddingBottom: 7 },
  headLabel: { fontFamily: font.sofia.bold, fontSize: 13, letterSpacing: 1.5, textTransform: 'uppercase', color: paper.faint },
  headStrong: { color: paper.red },
  headCount: { fontFamily: font.dmMono.medium, fontSize: 11, color: paper.faint, marginBottom: 1 },
  headRule: { flex: 1, height: 1, backgroundColor: paper.rule, marginBottom: 5, minWidth: 12 },
  headHint: { flexShrink: 1, fontFamily: font.franklin.mediumItalic, fontSize: 11.5, color: paper.faint, marginBottom: 1 },
  nothing: { paddingHorizontal: 44, paddingTop: 30, alignItems: 'flex-start' },
  nothingHead: { fontFamily: font.dmSerif.regular, fontSize: 24, lineHeight: 29, color: paper.ink },
  nothingBody: { fontFamily: font.franklin.medium, fontSize: 14.5, lineHeight: 21, color: paper.soft, marginTop: 6, maxWidth: 360 },
  nothingButton: { marginTop: 16, minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 22, backgroundColor: paper.ink },
  nothingAction: { fontFamily: font.sofia.bold, fontSize: 15, letterSpacing: 1, textTransform: 'uppercase', color: paper.sheet },
  pressed: { opacity: 0.7 },
});
