import { memo, useCallback, useEffect, useMemo, useRef, type ComponentRef } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Path } from 'react-native-svg';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { Grain } from '../shared/Grain';
import type { FormTab, FormTabs } from '../shared/tabs';
import { info } from './info';
import { SHUT, type Layout } from './layout';
import { colour } from './palette';
import { openedBy, Row, ROW, type RowProps } from './Row';
import { sheet } from './sheet';
import { Swatch } from './Swatch';
import type { Wording } from './wording';

const TAB_H = 48;
const HEAD = 28;
const HOW = 40;
const INVITE = 58;

type Line =
  | { kind: 'item'; key: string; item: ItemView }
  | { kind: 'head'; key: string; text: string; count: number }
  | { kind: 'invite'; key: string; text: string }
  | { kind: 'how'; key: string; text: string };

export type RowActions = Pick<RowProps, 'onPress' | 'onColour' | 'onNext' | 'onOpen' | 'onPencil' | 'onRubOut' | 'onAgain' | 'onTogether'>;

export interface DrawerProps extends RowActions {
  layout: Layout;
  tabs: FormTabs;
  shortlist: ItemView[];
  rest: ItemView[];
  words: Wording;
  painted: ReadonlySet<string>;
  open: string | null;
  picked: string | null;
  nextId: string | null;
  onMap: ReadonlySet<string>;
  pencils: boolean;
  tall: boolean;
  setTall(tall: boolean): void;
  total: number;
  onAdd(): void;
  bottom: number;
  /** The map has the page: the index is on its way off it, and then (`gone`) is not drawn at all. */
  away: boolean;
  gone: boolean;
  reduced: boolean;
}

/** How tall each line is, and how far down. */
function measured(lines: readonly Line[], open: string | null, picked: string | null, onMap: ReadonlySet<string>, scale: number) {
  let offset = 0;
  return lines.map((line) => {
    const length = (line.kind === 'head' ? HEAD : line.kind === 'how' ? HOW : line.kind === 'invite' ? INVITE : ROW + (line.item.id === open ? openedBy(line.item, line.item.id === picked, onMap.has(line.item.id), scale) : 0)) * scale;
    const at = { length, offset };
    offset += length;
    return at;
  });
}

/** The index to the sheet: folded under the map, with two tabs to find your place by. */
export const Drawer = memo(function Drawer(props: DrawerProps) {
  const { layout, tabs, shortlist, rest, words, painted, open, picked, nextId, onMap, pencils, tall, setTall, total, bottom, away, gone, reduced } = props;
  const { drawer, beside, fontScale } = layout;
  const travel = drawer.tall - drawer.h;
  const up = useSharedValue(0);
  const began = useSharedValue(0);
  useEffect(() => {
    up.set(withSpring(tall ? 1 : 0, { damping: 26, stiffness: 240, overshootClamping: true }));
  }, [tall, up]);

  const off = useSharedValue(away ? 1 : 0);
  useEffect(() => {
    off.set(reduced ? Number(away) : withTiming(Number(away), { duration: 280 }));
  }, [away, off, reduced]);

  const drag = usePanGesture({
    enabled: !beside,
    activeOffsetY: [-6, 6],
    onActivate: () => {
      'worklet';
      began.set(up.get());
    },
    onUpdate: (event) => {
      'worklet';
      up.set(Math.min(1.02, Math.max(-0.02, began.get() - event.translationY / Math.max(1, travel))));
    },
    onDeactivate: (event) => {
      'worklet';
      const to = event.velocityY < -350 || (event.velocityY < 350 && up.get() > 0.5);
      up.set(withTiming(to ? 1 : 0, { duration: 240 }));
      scheduleOnRN(setTall, to);
    },
  });
  const slide = useAnimatedStyle(() => ({
    transform: beside ? [{ translateX: off.get() * (drawer.w + 14) }] : [{ translateY: (1 - up.get()) * travel + off.get() * (drawer.h + 14) }],
  }));

  const todo = tabs.tab === 'todo';
  const cut = cutTabs(tabs, drawer.w - (beside ? 20 : 64), fontScale);
  const lines = useMemo<Line[]>(() => {
    const line = (item: ItemView): Line => ({ kind: 'item', key: item.id, item });
    if (!todo) return tabs.done.items.map(line);
    const how: Line[] = shortlist.length + rest.length > 0 ? [{ kind: 'how', key: 'how', text: info.howToTick }] : [];
    if (pencils && shortlist.length === 0 && rest.length > 0) {
      return [
        ...how, { kind: 'head', key: 'pencilled', text: words.pencilled, count: 0 }, { kind: 'invite', key: 'invite', text: words.invite },
        { kind: 'head', key: 'blank', text: words.blank, count: rest.length }, ...rest.map(line),
      ];
    }
    if (rest.length === 0 || shortlist.length === 0) {
      return [...how, ...(shortlist.length === 0 ? rest : shortlist).map(line)];
    }
    return [
      ...how, { kind: 'head', key: 'pencilled', text: words.pencilled, count: shortlist.length }, ...shortlist.map(line),
      { kind: 'head', key: 'blank', text: words.blank, count: rest.length }, ...rest.map(line),
    ];
  }, [todo, tabs.done.items, shortlist, rest, words, pencils]);

  const heights = useMemo(() => measured(lines, open, picked, onMap, fontScale), [lines, open, picked, onMap, fontScale]);

  const list = useRef<ComponentRef<typeof FlatList<Line>>>(null);
  const room = (tall || beside ? drawer.tall : drawer.h) - TAB_H;
  // Whatever was chosen on the map is brought into view here, and moved no farther than it needs.
  const seen = useRef(0);
  const latest = useRef({ heights, lines, room });
  useEffect(() => {
    latest.current = { heights, lines, room };
  });
  const show = useCallback((id: string) => {
    const now = latest.current;
    const index = now.lines.findIndex((line) => line.key === id);
    if (index < 0) return;
    const { offset, length } = now.heights[index];
    if (offset >= seen.current && offset + length <= seen.current + now.room - 6) return;
    list.current?.scrollToOffset({ offset: Math.max(0, offset - 4), animated: true });
  }, []);
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => show(open), 60);
    return () => clearTimeout(timer);
  }, [open, tabs.tab, picked, show]);
  useEffect(() => {
    seen.current = 0;
  }, [tabs.tab]);

  const { onPress, onColour, onNext, onOpen, onPencil, onRubOut, onAgain, onTogether } = props;
  const renderItem = useCallback(({ item: line }: { item: Line }) => {
    if (line.kind === 'how') {
      return (
        <View style={[styles.how, { height: HOW * fontScale }]}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.howText}>{line.text}</Text>
        </View>
      );
    }
    if (line.kind === 'head') {
      return (
        <View style={[styles.head, { height: HEAD * fontScale }]}>
          <Text maxFontSizeMultiplier={PAINTED} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={styles.headText}>
            {line.text}<Text maxFontSizeMultiplier={PAINTED} style={styles.headCount}>{`  ${line.count}`}</Text>
          </Text>
          <View style={styles.headRule} />
        </View>
      );
    }
    if (line.kind === 'invite') {
      return (
        <View style={[styles.invite, { height: INVITE * fontScale }]}>
          <Svg width={34} height={34} viewBox="0 0 28 28">
            <Path d="M13 5C6 5.500 2.500 10 3 15.500C3.600 21.500 9 24.600 15 24C21.500 23.300 25.600 19 25 13.500C24.400 7.600 18.500 3.600 11.500 5.800" fill="none" stroke={colour.pencil} strokeWidth={1.4} strokeLinecap="round" strokeDasharray={[3, 2.4]} />
          </Svg>
          <Text maxFontSizeMultiplier={PAINTED} numberOfLines={2} style={styles.inviteText}>{line.text}</Text>
        </View>
      );
    }
    const { item } = line;
    return (
      // Stepped to with a keyboard, a row comes up out of the part of the drawer that is off the screen.
      <View onFocus={() => show(item.id)}>
        <Row
          item={item} words={words} painted={painted.has(item.id)} open={item.id === open} picked={item.id === picked} next={item.id === nextId}
          onMap={onMap.has(item.id)} pencils={pencils} scale={fontScale} wide={!beside && drawer.w >= 700}
          onPress={onPress} onColour={onColour} onNext={onNext} onOpen={onOpen} onPencil={onPencil} onRubOut={onRubOut} onAgain={onAgain} onTogether={onTogether}
        />
      </View>
    );
  }, [show, words, painted, open, picked, nextId, onMap, pencils, fontScale, beside, drawer.w, onPress, onColour, onNext, onOpen, onPencil, onRubOut, onAgain, onTogether]);

  const note = tabs.items.length > 0 ? null
    : total === 0 ? { ...words.empty, press: props.onAdd }
      : todo ? { head: words.finished.head, body: `${words.finished.body(total)} ${words.finished.again}`, add: null, press: null }
        : { ...words.noneDone, add: null, press: null };

  const card = (
    <View style={[styles.card, { top: TAB_H - 1 }]}>
      <Grain opacity={0.1} />
      <View pointerEvents="none" style={styles.outer} />
      <View pointerEvents="none" style={styles.inner} />
      {note ? (
        <View style={styles.note}>
          <View style={styles.noteArt}>
            {(['new-forest', 'cairngorms', 'eryri'] as const).map((id, i) => <Swatch key={id} nest={sheet.nests[id]} painted={total > 0 && todo} size={i === 1 ? 62 : 44} />)}
          </View>
          <Text maxFontSizeMultiplier={PAINTED} accessibilityRole="header" style={styles.noteHead}>{note.head}</Text>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.noteBody}>{note.body}</Text>
          {note.add && note.press ? (
            <Pressable accessibilityRole="button" accessibilityLabel={note.add} onPress={note.press} style={({ pressed }) => [styles.add, pressed && { opacity: 0.6 }]}>
              <Text maxFontSizeMultiplier={PAINTED} style={styles.addText}>{note.add}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <FlatList
          key={tabs.tab}
          ref={list}
          data={lines}
          renderItem={renderItem}
          keyExtractor={(line) => line.key}
          getItemLayout={(_, index) => ({ ...(heights[index] ?? { length: 0, offset: 0 }), index })}
          onScroll={(event) => {
            seen.current = event.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={32}
          initialNumToRender={Math.ceil(room / (ROW * fontScale)) + 1}
          windowSize={7}
          extraData={open}
          ListFooterComponent={<Text maxFontSizeMultiplier={PAINTED} style={styles.honest}>{words.honest}</Text>}
          showsVerticalScrollIndicator
          style={styles.list}
          contentContainerStyle={{ paddingBottom: bottom + 18 + (tall || beside ? 0 : travel) }}
        />
      )}
    </View>
  );

  return (
    <Animated.View
      style={[
        { position: 'absolute', left: drawer.x, top: beside ? drawer.y : drawer.y - travel, width: drawer.w, height: drawer.tall, display: gone ? 'none' : 'flex' },
        slide,
      ]}
      aria-hidden={away}
      pointerEvents={away ? 'none' : 'box-none'}>
      <View pointerEvents="none" style={[styles.shadow, { top: TAB_H }]} />
      {/* The one not chosen lies behind the card; the one chosen is part of it. */}
      <GestureDetector gesture={drag}>
        <View style={styles.strip} {...tabs.listProps}>
          <Tab tab={tabs.todo} painted={false} x={10} w={cut.todo} bare={cut.bare} />
          <Tab tab={tabs.done} painted x={-6} w={cut.done} bare={cut.bare} />
          <View style={{ flex: 1 }} />
        </View>
      </GestureDetector>
      {card}
      <View pointerEvents="none" style={[styles.join, { top: TAB_H - 3 }]}>
        <JoinTo tab={tabs.tab} cut={cut} />
      </View>
      {beside ? null : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tall ? 'Fold the list away and show the map' : 'Unfold the whole list'}
          onPress={() => setTall(!tall)}
          style={({ pressed }) => [styles.fold, pressed && { opacity: 0.6 }]}>
          <Svg width={44} height={34} viewBox="0 0 44 34">
            <Path d="M3 33L5 9Q5.500 5 10 5H34Q38.500 5 39 9L41 33Z" fill={colour.card} stroke={colour.ink} strokeWidth={0.9} />
            <Path d={tall ? 'M14 15L22 22L30 15M14 21.500L22 28.500L30 21.500' : 'M14 20L22 13L30 20M14 26.500L22 19.500L30 26.500'} fill="none" stroke={colour.inkSoft} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </Pressable>
      )}
    </Animated.View>
  );
}, (was, now) => (Object.keys(now) as (keyof DrawerProps)[]).every((key) => (key === 'tabs' ? sameTabs(was.tabs, now.tabs) : was[key] === now[key])));

/** The tabs are made anew each time; what they show is not. */
const sameTabs = (was: FormTabs, now: FormTabs) =>
  was.tab === now.tab && was.todo.count === now.todo.count && was.done.items === now.done.items && was.todo.items === now.todo.items && was.todo.label === now.todo.label && was.done.label === now.done.label;

/** As wide as what is written on them; without their pictures where that would not go in. */
function cutTabs({ todo, done }: FormTabs, room: number, scale: number) {
  const wide = ({ label, count }: FormTab, bare: boolean) => Math.round((bare ? 38 : 66) + (label.length * 9 + String(count).length * 8.5) * scale);
  const bare = wide(todo, false) + wide(done, false) + 4 > room;
  const [a, b] = [wide(todo, bare), wide(done, bare)];
  const fit = Math.min(1, (room - 4) / (a + b));
  return { bare, todo: a * fit, done: b * fit };
}

/** Cut from the same card with scissors, so neither is quite square. */
function Tab({ tab, painted, x, w, bare }: { tab: FormTab; painted: boolean; x: number; w: number; bare: boolean }) {
  const lean = tab.id === 'todo' ? 0 : 1.2;
  const d = `M0 ${TAB_H + 1}L${5 + lean} 11Q${6 + lean} ${4 + lean} 13 ${3.5 + lean}L${w - 14} ${4.4 - lean}Q${w - 7} ${4 - lean} ${w - 6} 11L${w} ${TAB_H + 1}`;
  return (
    <Pressable
      {...tab.props}
      style={({ pressed }) => ({ width: w, height: TAB_H, marginLeft: x, zIndex: tab.selected ? 2 : 1, opacity: pressed && !tab.selected ? 0.8 : 1 })}>
      <Svg pointerEvents="none" width={w} height={TAB_H} viewBox={`0 0 ${w} ${TAB_H}`} style={StyleSheet.absoluteFill}>
        <Path d={d} fill={tab.selected ? colour.card : colour.cardDark} stroke={colour.ink} strokeWidth={1} strokeLinejoin="round" />
        <Path d={`M${11 + lean} 12Q${11.5 + lean} ${8 + lean} 16 ${7.6 + lean}L${w - 17} ${8.4 - lean}Q${w - 12.5} ${8 - lean} ${w - 12} 12`} fill="none" stroke={colour.ink} strokeWidth={0.4} opacity={0.6} />
      </Svg>
      <View style={styles.tab}>
        {bare ? null : <Swatch nest={sheet.nests.dartmoor} painted={painted} size={22} />}
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.tabText, !tab.selected && { color: colour.small }]}>{tab.label}</Text>
        <Text maxFontSizeMultiplier={PAINTED} style={[styles.tabCount, !tab.selected && { color: colour.small }]}>{tab.count}</Text>
      </View>
    </Pressable>
  );
}

/** Covers the card's top rule under the tab that is part of it. */
function JoinTo({ tab, cut }: { tab: FormTab['id']; cut: ReturnType<typeof cutTabs> }) {
  const left = tab === 'todo' ? 10 : 10 + cut.todo - 6;
  return <View style={{ position: 'absolute', left: left + 1, width: cut[tab] - 2, height: 6, backgroundColor: colour.card }} />;
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute', left: 0, right: 0, bottom: 0, boxShadow: '0px -3px 10px rgba(60,42,16,.32)' },
  strip: { height: TAB_H, flexDirection: 'row', alignItems: 'flex-end' },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingTop: 5 },
  tabText: { fontFamily: font.fell.smallCaps, fontSize: 18.5, lineHeight: 24, color: colour.ink, flexShrink: 1 },
  tabCount: { fontFamily: font.fell.italic, fontSize: 16, lineHeight: 22, color: '#A32D21' },
  card: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colour.card, overflow: SHUT },
  outer: { position: 'absolute', left: 0, right: 0, top: 0, height: 1, backgroundColor: colour.ink },
  inner: { position: 'absolute', left: 0, right: 0, top: 3.5, height: 0.6, backgroundColor: colour.ink, opacity: 0.6 },
  join: { position: 'absolute', left: 0, right: 0, height: 6 },
  fold: { position: 'absolute', right: 8, top: 4, width: 48, height: 46, alignItems: 'center', justifyContent: 'flex-end' },
  list: { flex: 1, marginTop: 5 },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10 },
  headText: { fontFamily: font.fell.smallCaps, fontSize: 16, lineHeight: 21, color: '#A32D21', letterSpacing: 0.4 },
  headCount: { fontFamily: font.fell.italic, color: colour.small, letterSpacing: 0 },
  headRule: { flex: 1, height: 0.8, backgroundColor: '#C9A79B' },
  how: { justifyContent: 'center', paddingHorizontal: 14 },
  howText: { fontFamily: font.fell.italic, fontSize: 14.5, lineHeight: 18, color: '#96301F' },
  invite: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16, paddingRight: 16 },
  inviteText: { flex: 1, fontFamily: font.fell.italic, fontSize: 15.5, lineHeight: 19, color: colour.ink },
  honest: { fontFamily: font.fell.italic, fontSize: 14, lineHeight: 18, color: colour.small, textAlign: 'center', paddingHorizontal: 28, paddingTop: 14 },
  note: { flex: 1, alignItems: 'center', paddingHorizontal: 30, paddingTop: 16 },
  noteArt: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 62 },
  noteHead: { fontFamily: font.fell.smallCaps, fontSize: 23, lineHeight: 29, color: colour.ink, marginTop: 6 },
  noteBody: { fontFamily: font.fell.italic, fontSize: 16, lineHeight: 21, color: colour.small, textAlign: 'center', maxWidth: 420 },
  add: { minHeight: 46, justifyContent: 'center', paddingHorizontal: 14 },
  addText: { fontFamily: font.fell.smallCaps, fontSize: 17, color: '#A32D21', textDecorationLine: 'underline' },
});
