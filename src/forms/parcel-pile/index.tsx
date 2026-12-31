import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View, type GestureResponderEvent, type ListRenderItem, type ViewInstance } from 'react-native';
import { Easing, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { dateIn, type ItemId, type ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { ChromeButton } from '../shared/ChromeButton';
import { haptic } from '../shared/haptics';
import { PullOut, usePullOut } from '../shared/PullOut';
import { SheetImage } from '../shared/SheetImage';
import { paintAhead } from '../shared/sheets';
import { useFormTab } from '../shared/tabs';
import { dayOf, wantedBy } from './days';
import { ballSheet, postSheet, scissorsSheet, worktopSheet } from './draw/cupboard';
import { Bare, NotNow, Peeker, People, StuckTag, Tabs, Wall } from './Fittings';
import { Front, frontSheets, frontSize } from './Front';
import { Gift, GiftFace, shelfOf } from './Gift';
import { info } from './info';
import { measure } from './metrics';
import { MotionContext, type PileMotion } from './motion';
import { C } from './palette';
import { paperFor, Parcel, StillParcel } from './Parcel';
import { PileHead, Plank, ShelfLabel } from './PileHead';
import { giftRows, groupOf, NOBODY, peopleOf, pileOf, pileRows, PLANK_H, topsOf, type BoxSpec, type GiftSpec, type Row } from './rows';
import { Stretched } from './Stretched';
import { useBring } from './useBring';
import { useStuck } from './useStuck';
import { useWrapping } from './useWrapping';
import { pileWords } from './wording';

/** The head of the shelves, with the two lines that say how to tick. */
const HOW_H = 42;
/** From one bare shelf to the next. */
const BARE = 176;
/** Somebody who has looked this long may be about to pull one out. */
const STILL_MS = 2500;

/**
 * Gift ideas as brown-paper parcels in a cupboard: a pile to each person under
 * their own roll of wrapping paper, whoever is wanted soonest at the top. Pull
 * the paper across one to wrap it. The wrapped ones are on shelves of their own.
 */
export default function ParcelPile(props: ListFormProps) {
  const { collection, items, shortlist, rest, done, next, actions } = props;
  const { width, height, fontScale } = useStageDimensions();
  const larger = grown(fontScale, PAINTED);
  const insets = useSafeAreaInsets();
  const m = useMemo(() => measure(width, height, { top: insets.top, bottom: insets.bottom }, larger), [width, height, insets.top, insets.bottom, larger]);
  const tabs = useFormTab(props);
  const { title } = collection;
  const { noun, done: doneWord, todo: todoWord } = collection.wording;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const words = useMemo(() => pileWords(collection), [title, noun, doneWord, todoWord]);
  const [today] = useState(() => dateIn(new Date()));

  const people = useMemo(() => peopleOf(items, collection.items, today, words.home), [items, collection.items, today, words.home]);
  const several = people.length > 1;
  const [asked, setOnly] = useState<string | null>(null);
  const only = several && people.some(({ id }) => id === asked) ? asked : null;
  const nameOf = (id: string | null) => (id === null ? null : id === NOBODY ? words.nobody : id);
  const [viewport, setViewport] = useState(0);
  const [hidden, setHidden] = useState(false);

  // ---- the shelves -----------------------------------------------------------
  const { wrapping, justWrapped, wrap, tidy, cancel } = useWrapping(actions.tick);
  const room = m.shelf.width - m.shelf.pad * 2;
  const toFind = tabs.tab === 'todo';
  const rows = useMemo<Row[]>(() => {
    if (!toFind) return giftRows(done, people, only, { width: room, across: m.gifts });
    const under = (item: ItemView) => {
      const wanted = wantedBy(item, today, words.home);
      const { occasion } = item.facts ?? {};
      return [words.home && typeof occasion === 'string' ? occasion : (item.subtitle ?? ''), wanted ? dayOf(wanted) : ''].filter(Boolean).join(', ');
    };
    return pileRows({ people, shortlist, rest, justWrapped, done, only, room: { width: room, across: m.across, grown: larger }, under });
  }, [toFind, done, people, only, room, m.gifts, m.across, larger, shortlist, rest, justWrapped, today, words]);
  const offsets = useMemo(() => topsOf(rows), [rows]);

  // ---- pulling one out, and shaking one out ----------------------------------
  const pull = usePullOut(items);
  const { take: takeOut } = pull;
  const nodes = useRef(new Map<ItemId, ViewInstance>());
  const onNode = useCallback((id: ItemId, node: ViewInstance | null) => {
    if (node) nodes.current.set(id, node);
    else nodes.current.delete(id);
  }, []);
  const nodeOf = useCallback((id: ItemId) => nodes.current.get(id) ?? null, []);
  const shake = useSharedValue(0);
  const pile = useSharedValue<string | null>(null);
  const chosen = useSharedValue<ItemId | null>(null);
  const no = useSharedValue(0);
  const refused = useSharedValue<string | null>(null);
  const lift = useSharedValue(0);
  const coming = useSharedValue<string | null>(null);
  const motion = useMemo<PileMotion>(() => ({ shake, pile, chosen, no, refused, lift, coming }), [shake, pile, chosen, no, refused, lift, coming]);

  const front = frontSize(larger);
  const frontW = Math.min(front.width, width - 40);
  const frontH = Math.min(front.height, height - insets.top - insets.bottom - 40);
  const sheetsOf = useCallback(
    (id: ItemId) => {
      const item = items.find((one) => one.id === id);
      return item ? frontSheets(item, people.find((one) => one.id === groupOf(item))?.paper ?? 0, words, today, frontW, frontH, larger) : [];
    },
    [items, people, words, today, frontW, frontH, larger],
  );
  const { ready, bring, leave } = useBring({ sheetsOf, take: takeOut, motion });
  const { shakeFor, settle, picked, forget } = useStuck({ todo: tabs.todo.items, ready, bring, motion, pick: actions.pick, nodeOf });
  // Nothing shows what it is while somebody may be looking.
  const [notNow, setNotNow] = useState(0);
  const reduced = useReducedMotion();
  const refuse = useCallback(
    (id: ItemId | null) => {
      haptic.warned();
      refused.set(id);
      no.set(0);
      if (!reduced) no.set(withTiming(1, { duration: 460, easing: Easing.linear }));
      setNotNow((count) => count + 1);
    },
    [refused, no, reduced],
  );
  useEffect(() => {
    if (!notNow) return;
    const timer = setTimeout(() => setNotNow(0), 3600);
    return () => clearTimeout(timer);
  }, [notNow]);
  const take = useCallback(
    (id: ItemId, event: GestureResponderEvent, tilt: number) => {
      if (hidden) return refuse(id);
      forget();
      bring(id, event.currentTarget as unknown as ViewInstance, tilt);
    },
    [hidden, refuse, bring, forget],
  );
  const onWrap = (id: ItemId) => {
    const item = items.find((one) => one.id === id);
    if (!item || item.status === 'done') return;
    // Out of sight, or never on the pile: there is nothing to watch.
    const shown = toFind && nodes.current.has(id) && shortlist.some((one) => one.id === id);
    if (!shown) return actions.tick(id);
    wrap(id, pileOf(groupOf(item), shortlist, done, justWrapped).findIndex((one) => one.id === id));
  };
  const latestWrap = useRef(onWrap);
  useEffect(() => {
    latestWrap.current = onWrap;
  });
  const wrapHere = useCallback((id: ItemId) => latestWrap.current(id), []);

  // The first one's front, most of which does for any, once somebody has been looking at the shelves for a while.
  const firstId = next?.id;
  useEffect(() => {
    if (!firstId) return;
    let letGo: (() => void) | undefined;
    const timer = setTimeout(() => {
      letGo = paintAhead(sheetsOf(firstId));
    }, STILL_MS);
    return () => {
      clearTimeout(timer);
      letGo?.();
    };
  }, [firstId, sheetsOf]);
  // One that is out may be wrapped next: the length of paper for it.
  const outBox = useMemo(() => {
    const id = pull.item?.id;
    for (const row of id && toFind ? rows : []) {
      const box = row.kind === 'boxes' ? row.boxes.find(({ item, flat }) => item.id === id && !flat) : undefined;
      if (box) return box;
    }
  }, [pull.item?.id, toFind, rows]);
  useEffect(() => (outBox ? paintAhead([paperFor(outBox)]) : undefined), [outBox]);

  const show = (id: string | null) => {
    tidy();
    setOnly(id);
  };
  const disguise = () => {
    haptic.tap();
    setNotNow(0);
    if (!hidden) {
      // Whatever was about to show itself does not.
      settle();
      leave();
      cancel();
    }
    setHidden(!hidden);
  };
  /** The plain list has every name on it, and so has the card for adding to it. */
  const flip = () => (hidden ? refuse(null) : actions.flip());
  const add = () => (hidden ? refuse(null) : actions.add());
  const { setTab } = tabs;
  const turned: typeof tabs = {
    ...tabs,
    todo: { ...tabs.todo, props: { ...tabs.todo.props, onPress: () => { tidy(); setTab('todo'); } } },
    done: { ...tabs.done, props: { ...tabs.done.props, onPress: () => { tidy(); setTab('done'); } } },
  };

  // ---- drawing ---------------------------------------------------------------
  const outId = pull.item?.id ?? null;
  const nextId = next?.id ?? null;
  const place = Math.floor((room - 10 * (m.gifts - 1)) / m.gifts);
  const look = (box: BoxSpec) => ({ box, words, hidden, first: box.item.id === nextId && !box.flat });
  const { pad } = m.shelf;
  const renderRow: ListRenderItem<Row> = ({ item: row }) => {
    switch (row.kind) {
      case 'head':
        return <View style={{ height: row.h, marginLeft: pad, width: room }}><PileHead person={row.person} width={room} words={words} /></View>;
      case 'boxes':
        return (
          <View style={{ height: row.h, marginLeft: pad, width: room }}>
            {row.boxes.map((box) => (
              <Parcel
                key={box.item.id}
                {...look(box)}
                state={box.item.id === wrapping ? 'wrapping' : box.item.status === 'done' ? 'wrapped' : 'open'}
                out={box.item.id === outId}
                onTake={take}
                onWrap={wrapHere}
                onRefuse={refuse}
                onNode={onNode}
              />
            ))}
          </View>
        );
      case 'plank':
        return <View style={{ height: row.h }}><Plank width={m.shelf.width} left={0} /></View>;
      case 'rest':
        return <View style={[styles.sticker, { height: row.h, paddingLeft: pad + 4 }]}><ShelfLabel title={words.restHead[0]} under={words.restHead[1]} /></View>;
      case 'gifts': {
        const shelf = shelfOf(row.h, PLANK_H);
        return (
          <View style={{ height: row.h }}>
            <View style={{ position: 'absolute', top: shelf - 4 }}><Plank width={m.shelf.width} left={0} /></View>
            <View style={{ marginLeft: pad, width: room, height: row.h }}>
              {row.gifts.map((gift) => (
                <Gift key={gift.item.id} gift={gift} place={place} shelf={shelf} height={row.h} words={words} hidden={hidden} out={gift.item.id === outId} onTake={take} />
              ))}
            </View>
          </View>
        );
      }
    }
  };

  const whose = only ?? (several ? (people.find(({ left }) => left > 0)?.id ?? null) : null);
  const askFor = only !== null && !people.some(({ id, left }) => id === only && left > 0) ? null : whose;
  const stuck = (
    <StuckTag
      width={m.door ? m.door.width - 34 : width - pad * 2}
      name={askFor === NOBODY ? null : askFor}
      words={words}
      disabled={tabs.todo.count === 0}
      small={m.small}
      onPress={() => {
        // It would show what the socks are.
        if (hidden) return refuse(null);
        if (!toFind) setTab('todo');
        shakeFor(askFor);
      }}
    />
  );
  const empty = items.length === 0
    ? <Bare title={words.empty[0]} line={words.empty[1]} button={words.empty[2]} onPress={add} />
    : toFind
      ? <Bare title={words.nothingLeft(nameOf(only))[0]} line={words.nothingLeft(nameOf(only))[1]} />
      : <Bare title={words.nothingYet(nameOf(only))[0]} line={words.nothingYet(nameOf(only))[1]} />;
  const swatches = several ? <People people={people} only={only} words={words} wrapped={!toFind} onOnly={show} down={!!m.door} pad={pad} /> : null;
  const peeker = items.length > 0 ? <Peeker hidden={hidden} words={words} onPress={disguise} /> : null;
  const paperOnTab = people[0]?.paper ?? 0;
  const withWhom = collection.sharedWith ? `with ${collection.sharedWith}` : null;

  /** How each was in its row, for it to be seen as it is pulled out. */
  const edgeOf = (item: ItemView) => {
    for (const row of rows) {
      const box: BoxSpec | undefined = row.kind === 'boxes' ? row.boxes.find((one) => one.item.id === item.id) : undefined;
      if (box) return <StillParcel {...look(box)} wrapped={item.status === 'done'} />;
      const gift: GiftSpec | undefined = row.kind === 'gifts' ? row.gifts.find((one) => one.item.id === item.id) : undefined;
      if (gift) return <GiftFace gift={gift} place={place} shelf={shelfOf(row.h, PLANK_H)} words={words} hidden={hidden} />;
    }
    return null;
  };

  // How to tick one off heads the shelves of what is still to find, in pencil.
  const howTo = toFind && items.length > 0;
  const head = howTo ? Math.round(HOW_H * larger) + (m.door ? insets.top : 0) : 14;
  // Bare shelves the rest of the way down, as a cupboard has.
  const spare = rows.length > 0 ? viewport - head - 16 - (offsets.at(-1) ?? 0) - (rows.at(-1)?.h ?? 0) : 0;
  const bare = Array.from({ length: Math.max(0, Math.floor(spare / BARE)) }, (_, at) => (at + 1) * BARE - 24);
  const list = (
    <FlatList
      key={`${tabs.tab} ${only ?? '*'} ${room}`}
      data={rows}
      renderItem={renderRow}
      keyExtractor={(row) => row.key}
      getItemLayout={(_, index) => ({ index, length: rows[index]?.h ?? 0, offset: head + (offsets[index] ?? 0) })}
      extraData={[outId, hidden, wrapping, nextId, words]}
      ListHeaderComponent={
        <View style={[styles.howTo, { height: head }]}>
          {howTo ? <Text maxFontSizeMultiplier={PAINTED} numberOfLines={2} style={styles.howWords}>{info.howToTick}</Text> : null}
        </View>
      }
      ListEmptyComponent={empty}
      ListFooterComponent={<View style={{ minHeight: bare.length * BARE }}>{bare.map((top) => <View key={top} style={{ position: 'absolute', top }}><Plank width={m.shelf.width} left={0} /></View>)}</View>}
      onLayout={({ nativeEvent }) => setViewport(nativeEvent.layout.height)}
      initialNumToRender={Math.max(3, offsets.filter((top) => top < height * 0.4).length)}
      windowSize={5}
      maxToRenderPerBatch={6}
      style={{ flex: 1 }}
      contentContainerStyle={{ paddingBottom: m.door ? insets.bottom + 16 : 12 }}
    />
  );

  return (
    <MotionContext.Provider value={motion}>
      <View style={styles.cupboard}>
        <Wall width={width} height={height} />
        {m.door ? (
          <View style={{ flex: 1, flexDirection: 'row' }}>
            <View style={{ width: m.door.width, paddingTop: insets.top + 12, paddingLeft: 16, paddingRight: 18, paddingBottom: insets.bottom + 14 }}>
              <View style={styles.bar}>
                <ChromeButton kind="back" onPress={actions.back} color={C.chalk} style={{ marginLeft: -10 }} />
                <View style={{ flex: 1 }} />
                {peeker}
                <ChromeButton kind="add" onPress={add} color={C.chalk} />
                <ChromeButton kind="flip" onPress={flip} color={C.chalk} style={{ marginRight: -8 }} />
              </View>
              <Text accessibilityRole="header" numberOfLines={3} maxFontSizeMultiplier={PAINTED} style={[styles.title, styles.large]}>{title}</Text>
              {withWhom ? <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.with}>{withWhom}</Text> : null}
              <View style={{ marginTop: 16, marginBottom: 14 }}><Tabs tabs={turned} width={m.door.width - 34} paper={paperOnTab} /></View>
              {swatches ?? <View style={{ flex: 1 }} />}
              {items.length > 0 ? <View style={{ marginTop: 10 }}>{stuck}</View> : null}
              <View aria-hidden pointerEvents="none" style={styles.tools}>
                <View style={{ width: 58, height: 58 }}><SheetImage sheet={ballSheet(58)} /></View>
                <View style={{ width: 112, height: 50, marginTop: 13 }}><SheetImage sheet={scissorsSheet(112)} /></View>
                <View style={{ position: 'absolute', left: -16, top: 38, width: m.door.width, height: 64, paddingTop: 24, overflow: 'hidden' }}><View><Plank width={m.door.width} left={0} /></View></View>
              </View>
            </View>
            <View style={{ width: m.shelf.width }}>
              {list}
              <View pointerEvents="none" style={{ position: 'absolute', left: -14, top: 0 }}><Stretched sheet={postSheet(Math.ceil(height))} w={16} h={height} /></View>
            </View>
          </View>
        ) : (
          // One layer of its own, so that nothing in it lies over what is pulled out.
          <View style={{ flex: 1, zIndex: 0 }}>
            <View style={{ paddingTop: insets.top + (m.small ? 2 : 6), paddingBottom: 4, zIndex: 1 }}>
              <View style={[styles.bar, { paddingHorizontal: 6 }]}>
                <ChromeButton kind="back" onPress={actions.back} color={C.chalk} />
                <View style={{ flex: 1 }}>
                  <Text accessibilityRole="header" numberOfLines={2} maxFontSizeMultiplier={PAINTED} style={[styles.title, m.small && { fontSize: 24, lineHeight: 30 }]}>{title}</Text>
                  {withWhom ? <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.with}>{withWhom}</Text> : null}
                </View>
                {peeker}
                <ChromeButton kind="add" onPress={add} color={C.chalk} />
                <ChromeButton kind="flip" onPress={flip} color={C.chalk} />
              </View>
              <View style={{ paddingHorizontal: pad, marginTop: 6 }}><Tabs tabs={turned} width={room} paper={paperOnTab} /></View>
              {swatches}
              <View pointerEvents="none" style={styles.brow} />
            </View>
            {list}
            <View style={{ height: m.worktop }}>
              <Stretched sheet={worktopSheet(width, m.worktop)} w={width} h={m.worktop} />
              <View style={{ paddingHorizontal: pad, paddingTop: 9 }}>{items.length > 0 ? stuck : null}</View>
            </View>
          </View>
        )}
        {notNow ? (
          <View pointerEvents="none" style={[styles.notNow, { left: m.door ? m.door.width : 0, bottom: m.door ? insets.bottom + 24 : m.worktop + 12 }]}>
            <NotNow words={words} />
          </View>
        ) : null}
        <PullOut
          pull={pull}
          label={(item) => item.title}
          size={front}
          dim="rgba(9,18,14,0.74)"
          shade={false}
          edge={edgeOf}
          front={(item, how) => (
            <Front
              item={item}
              paper={people.find(({ id }) => id === groupOf(item))?.paper ?? 0}
              words={words}
              collection={collection}
              today={today}
              how={how}
              isNext={item.id === nextId}
              picked={item.id === picked}
              actions={actions}
              onWrap={({ id }) => onWrap(id)}
              onAgain={() => shakeFor(askFor)}
            />
          )}
        />
      </View>
    </MotionContext.Provider>
  );
}

const styles = StyleSheet.create({
  cupboard: { flex: 1, backgroundColor: C.wall, overflow: 'hidden' },
  bar: { flexDirection: 'row', alignItems: 'center' },
  title: {
    fontFamily: font.fraunces.semiboldItalic, fontSize: 29, lineHeight: 36, letterSpacing: -0.3, color: C.chalk, paddingLeft: 4,
    textShadowColor: 'rgba(8,20,15,0.55)', textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 2,
  },
  large: { fontSize: 42, lineHeight: 44, letterSpacing: -0.8, marginTop: 8, paddingLeft: 0 },
  with: { fontFamily: font.patrick.regular, fontSize: 15, lineHeight: 18, color: C.chalkSoft, paddingLeft: 5 },
  /** The shelves go up under the front of the cupboard. */
  brow: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: 'rgba(8,20,15,0.55)', boxShadow: '0px 3px 7px rgba(8,20,15,0.6)' },
  notNow: { position: 'absolute', right: 0, alignItems: 'center' },
  sticker: { justifyContent: 'flex-end', paddingBottom: 6 },
  howTo: { justifyContent: 'center', paddingHorizontal: 22 },
  howWords: { fontFamily: font.patrick.regular, fontSize: 15, lineHeight: 17, color: C.chalk, textAlign: 'center' },
  tools: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 4, justifyContent: 'space-between', height: 78, marginTop: 16, paddingRight: 6 },
});
