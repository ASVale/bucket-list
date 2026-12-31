import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type FlatList } from 'react-native';
import { Easing, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect as Block, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { flags } from '@/config/flags';
import type { ItemId, ItemView } from '@/core';
import { artworkFor, useLookupSetting } from '@/services/lookup';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

import { catalogue } from '../catalogue';
import type { ListFormProps } from '../contract';
import { shuffleSequence, useBoard, type BoardSlot } from '../engines/board';
import { paintFirst } from '../shared/sheets';
import { useFormTab } from '../shared/tabs';
import { whenStill } from '../shared/turns';
import { Bar, type MatHandlers } from './Bar';
import { BareBar } from './BareBar';
import { Ledge } from './Ledge';
import { layBar, type BarRow } from './lay';
import { measure, type Metrics, type Rect } from './metrics';
import { BarMotionContext, RIFFLE_MS, RIFFLE_STEPS, type BarMotion } from './motion';
import { C } from './palette';
import { pickedSheets, Round } from './Round';
import { Towel } from './Towel';
import { PhotoOf } from './LinkedPhoto';
import { useBarScroll } from './useBarScroll';
import { useFlipping } from './useFlipping';
import { flipped, useLots, type Fresh } from './useLots';
import { Words } from './Printed';
import { barWords, NextNote } from './wording';
import { font } from '@/theme/fonts';

const HOW_TO = catalogue['beer-mats'].howToTick;

/** The bar may have to slide to the right stretch before the light runs. */
const PICK_MS = RIFFLE_MS + 620;

/**
 * London pubs as beer mats on a bar as long as it needs to be. One hand pump
 * brings up the mats still plain side up, the shortlist first; the other brings
 * up the ones you have been to. Hold a mat to flip it once you have been; ring
 * the bell to have one picked.
 */
export default function BeerMats(props: ListFormProps) {
  const { collection, stats, actions } = props;
  const tabs = useFormTab(props);
  const { tab } = tabs;
  const onDone = tab === 'done';
  const { width, height, fontScale } = useStageDimensions();
  const larger = grown(fontScale, PAINTED);
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();

  // Mats flipped on the to-do tab stay there, face up, until the other is looked at.
  const [fresh, setFresh] = useState<Fresh>(new Map());
  const [showing, setShowing] = useState(tab);
  const [turned, setTurned] = useState(false);
  if (showing !== tab) {
    setShowing(tab);
    setTurned(true);
    setFresh(new Map());
  }

  // Every mat is handed these, so they must not change with each flip.
  const { title, sharedWith } = collection;
  const { noun, done, todo } = collection.wording;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const words = useMemo(() => barWords(collection), [title, sharedWith, noun, done, todo]);
  const lookingUp = useLookupSetting((s) => s.on && s.hydrated) && flags.realArtwork;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const photoOf = useCallback((item: ItemView) => (lookingUp ? artworkFor(collection, item)?.url : undefined), [lookingUp, title, noun]);
  const { top, bottom } = insets;
  const board = useBoard(props, { pageSize: 1, shuffleMs: reduced ? 0 : PICK_MS, shuffleSteps: RIFFLE_STEPS });
  const { sections, nextSlot, slotOf, pick } = board;
  const plaques = sections.length > 1 && (stats[tab] > 0 || fresh.size > 0);
  const m = useMemo(() => measure(width, height, { top, bottom }, { plaques, next: !onDone }, larger), [width, height, top, bottom, plaques, onDone, larger]);

  // ---- the two tabs ----------------------------------------------------------
  const lots = useLots(board, tab, fresh, words);
  const chalk = Math.round(18 * larger);
  const chalkLines = Math.ceil((HOW_TO.length * chalk * 0.34) / (width - 32) + 0.12);
  const lead = onDone ? 6 : 10 + Math.round(chalkLines * chalk * 1.1);
  const { rows, stops, end } = useMemo(() => layBar(lots, m, lead), [lead, lots, m]);
  const longest = Math.max(end, m.stage.h);
  /** Where the bar has to be for a row to be a little above the middle. */
  const aim = useCallback(
    (row: BarRow) => Math.max(0, Math.min(longest - m.stage.h, row.top + row.height / 2 - m.stage.h * 0.44)),
    [longest, m.stage.h],
  );
  const rowOf = useCallback((id: ItemId) => rows.find((row) => row.mats.some(({ slot }) => slot.id === id)), [rows]);

  // ---- what every mat listens to ---------------------------------------------
  const lift = useSharedValue(0);
  const knock = useSharedValue(0);
  const knockX = useSharedValue(0);
  const knockY = useSharedValue(0);
  const riffle = useSharedValue(0);
  const riffleIds = useSharedValue<ItemId[]>([]);
  const motion = useMemo<BarMotion>(
    () => ({ lift, knock, knockX, knockY, riffle, riffleIds }),
    [lift, knock, knockX, knockY, riffle, riffleIds],
  );

  // ---- along the bar ---------------------------------------------------------
  const list = useAnimatedRef<FlatList<BarRow>>();
  const scrollY = useSharedValue(0);
  const { slideTo, release } = useBarScroll(list, scrollY, m.stage.h, reduced);
  const later = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopLater = useCallback(() => {
    if (later.current) clearTimeout(later.current);
  }, []);
  useEffect(() => stopLater, [stopLater]);
  // The other tab is another bar, and starts at its near end.
  useEffect(() => {
    if (turned) scrollY.set(0);
  }, [scrollY, tab, turned]);
  /** Bring a mat into view, then do something with it. */
  const goTo = useCallback(
    (slot: BoardSlot, then: () => void) => {
      stopLater();
      const row = rowOf(slot.id);
      if (!row) return;
      const now = scrollY.get();
      const clear = row.top >= now + 4 && row.top + row.height <= now + m.stage.h - 4;
      const wait = clear ? 0 : slideTo(aim(row));
      if (wait === 0) then();
      else later.current = setTimeout(then, wait);
    },
    [aim, m.stage.h, rowOf, scrollY, slideTo, stopLater],
  );
  /** Which part of the bar is passing under the ledge. */
  const [at, setAt] = useState(0);
  const tops = useMemo(() => stops.map(({ top: y }) => y), [stops]);
  const foot = longest - m.stage.h;
  useAnimatedReaction(
    () => {
      const y = scrollY.get();
      // At the very end the last one is showing, however short it is.
      if (foot > 0 && y >= foot - 2) return tops.length - 1;
      let now = 0;
      while (now < tops.length - 1 && y + 60 >= tops[now + 1]) now += 1;
      return now;
    },
    (now, before) => {
      if (now !== before) scheduleOnRN(setAt, Math.max(0, now));
    },
    [foot, tops],
  );
  const toStop = useCallback((index: number) => slideTo(Math.max(0, Math.min(foot, stops[index].top - 2))), [foot, slideTo, stops]);

  // ---- flipping --------------------------------------------------------------
  const { tick } = actions;
  const flipUp = useCallback(
    (id: ItemId) => {
      const slot = slotOf(id);
      if (slot) setFresh((now) => flipped(now, slot));
      tick(id);
    },
    [slotOf, tick],
  );
  const isGot = useCallback((id: ItemId) => slotOf(id)?.got ?? true, [slotOf]);
  const flipping = useFlipping({ lift, reduced, tick: flipUp, open: actions.openItem, isGot });
  const { hand, flipAlone, onPressIn, onPressOut, onPress, onSettled, onSlide, onSlideEnd } = flipping;
  // Until what is in front of you is painted, no mat further along is even begun.
  const [settled, setSettled] = useState(false);
  useEffect(() => whenStill(() => setSettled(true)), []);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.set(event.contentOffset.y);
    },
    onBeginDrag: () => {
      release();
      scheduleOnRN(setSettled, true);
      scheduleOnRN(onSlide);
    },
    onEndDrag: () => {
      scheduleOnRN(onSlideEnd);
    },
    onMomentumEnd: () => {
      scheduleOnRN(onSlideEnd);
    },
  });
  const onWent = useCallback((slot: BoardSlot) => goTo(slot, () => flipAlone(slot)), [flipAlone, goTo]);
  const onLand = useCallback(
    (rect: Rect) => {
      if (reduced) return;
      knockX.set(rect.x + rect.size / 2);
      knockY.set(rect.y + rect.size / 2);
      knock.set(0);
      knock.set(withTiming(1, { duration: 620, easing: Easing.linear }));
    },
    [knock, knockX, knockY, reduced],
  );
  const mats = useMemo<MatHandlers>(
    () => ({ onPressIn, onPressOut, onPress, onFlip: onWent, onLand, onSettled }),
    [onPressIn, onPressOut, onPress, onWent, onLand, onSettled],
  );

  // ---- whose round? ----------------------------------------------------------
  // It comes from the mats in front of you.
  const pool = tab;
  const anyToPick = stats[tab] > 0;
  const { startPick, acceptPick, dismissPick } = board;
  const ring = useCallback(() => {
    if (hand || !anyToPick) return;
    riffle.set(0);
    startPick(pool);
  }, [anyToPick, hand, pool, riffle, startPick]);

  // The big mat is painted now, so that it is itself when it is picked up.
  const rolled = pick.phase === 'shuffling' ? pick.slot : null;
  useEffect(() => (rolled ? paintFirst(pickedSheets(rolled.item, m)) : undefined), [rolled, m]);

  // A roll has been made: slide to where it is, then run the light over the
  // mats lying there.
  const picked = pick.slot;
  const roll = pick.roll;
  const shuffling = pick.phase === 'shuffling';
  useEffect(() => {
    if (!shuffling || !picked) return;
    const row = rowOf(picked.id);
    if (!row) return;
    const to = aim(row);
    const near = rows.filter((one) => one.top + one.height > to && one.top < to + m.stage.h).flatMap(({ mats: lying }) => lying.map(({ slot }) => slot));
    const running = near.filter((slot) => slot.got === onDone);
    const ids = shuffleSequence(running, picked, RIFFLE_STEPS).map((slot) => slot.id);
    // Too few to run over: let it dwell on the last one.
    while (ids.length < 4) ids.push(picked.id);
    riffleIds.set(ids.length < RIFFLE_STEPS ? [...Array<ItemId>(RIFFLE_STEPS - ids.length).fill(ids[0]), ...ids] : ids);
    const wait = slideTo(to);
    riffle.set(0);
    riffle.set(withDelay(Math.max(wait, 120), withTiming(1, { duration: RIFFLE_MS + (620 - Math.max(wait, 120)) * 0.6, easing: Easing.linear })));
    // One run per roll, whatever else changes meanwhile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roll, shuffling]);

  const putAway = useCallback(() => {
    riffle.set(0);
    dismissPick();
  }, [dismissPick, riffle]);
  const again = useCallback(() => {
    riffle.set(0);
    startPick(pool);
  }, [pool, riffle, startPick]);

  /** Where the picked mat lies on the screen, once the bar has been run to it. */
  const home = useMemo<Rect | null>(() => {
    const row = picked ? rowOf(picked.id) : undefined;
    const rect = row?.mats.find(({ slot }) => slot.id === picked?.id)?.rect;
    return row && rect ? { ...rect, y: rect.y - aim(row) + m.stage.y } : null;
  }, [aim, m.stage.y, picked, rowOf]);
  // Open at the next one, if it is further down than can be seen.
  const [first] = useState(() => {
    const row = nextSlot ? rowOf(nextSlot.id) : undefined;
    if (!row || row.top + row.height < m.stage.h) return undefined;
    return Math.max(0, rows.findLastIndex(({ top: y }) => y <= aim(row)));
  });

  const ledge = (
    <Ledge
      collection={collection}
      stats={stats}
      tabs={tabs}
      busy={hand !== null}
      stops={stops}
      at={Math.min(at, Math.max(0, stops.length - 1))}
      metrics={m}
      onBack={actions.back}
      onAdd={actions.add}
      onTurnOver={actions.flip}
      onStop={toStop}
    />
  );
  if (rows.length === 0) {
    return (
      <View style={styles.pub}>
        {ledge}
        <BareBar
          metrics={m}
          why={stats.total === 0 ? 'empty' : onDone ? 'none-done' : 'all-done'}
          wording={words}
          light={<PubLight metrics={m} />}
          onAdd={actions.add}
          onOther={() => tabs.setTab(onDone ? 'todo' : 'done')}
        />
      </View>
    );
  }

  return (
    <PhotoOf.Provider value={photoOf}>
    <NextNote.Provider value={words.nextNote}>
    <BarMotionContext.Provider value={motion}>
      <View style={styles.pub}>
        {ledge}
        <Bar
          key={tab}
          list={list}
          rows={rows}
          tail={longest - end}
          scrollY={scrollY}
          metrics={m}
          wording={words}
          hand={hand}
          awayId={pick.phase === 'revealed' ? (picked?.id ?? null) : null}
          mats={mats}
          lead={lead}
          chalked={onDone ? null : <Words style={[styles.chalked, { fontSize: chalk, lineHeight: Math.round(chalk * 1.1) }]}>{HOW_TO}</Words>}
          first={turned ? undefined : first}
          near={!settled}
          held={shuffling || hand?.flying === true}
          onScroll={onScroll}
        />
        <PubLight metrics={m} />
        <Towel
          metrics={m}
          next={nextSlot}
          stats={stats}
          wording={words}
          onOpen={(slot) => actions.openItem(slot.id)}
          onWent={onWent}
          onRing={ring}
          bellOnly={onDone}
        />
        {pick.phase !== 'idle' ? (
          <Round
            board={board}
            metrics={m}
            wording={words}
            home={home}
            onAccept={() => {
              riffle.set(0);
              acceptPick();
            }}
            onOpen={(slot) => {
              putAway();
              actions.openItem(slot.id);
            }}
            onAgain={again}
            onClose={putAway}
            onTogether={
              actions.together &&
              (() => {
                putAway();
                actions.together?.();
              })
            }
          />
        ) : null}
      </View>
    </BarMotionContext.Provider>
    </NextNote.Provider>
    </PhotoOf.Provider>
  );
}

/** One warm lamp over the bar, and the dark of the pub beyond it. */
function PubLight({ metrics: m }: { metrics: Metrics }) {
  const y = m.stage.y + m.stage.h * 0.44;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={m.width} height={m.height}>
        <Defs>
          <RadialGradient id="mats-warm" gradientUnits="userSpaceOnUse" cx={m.width * 0.42} cy={y} rx={m.width * 0.75} ry={m.stage.h * 0.62} fx={m.width * 0.42} fy={y}>
            <Stop offset="0" stopColor="#FFC873" stopOpacity={0.2} />
            <Stop offset="1" stopColor="#FFC873" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id="mats-dark" gradientUnits="userSpaceOnUse" cx={m.width * 0.45} cy={y} rx={m.width * 0.95} ry={m.stage.h * 0.85} fx={m.width * 0.45} fy={y}>
            <Stop offset="0.45" stopColor="#120500" stopOpacity={0} />
            <Stop offset="1" stopColor="#120500" stopOpacity={0.34} />
          </RadialGradient>
        </Defs>
        <Block x={0} y={0} width={m.width} height={m.height} fill="url(#mats-warm)" />
        <Block x={0} y={0} width={m.width} height={m.height} fill="url(#mats-dark)" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  pub: { flex: 1, backgroundColor: C.woodDeep, overflow: 'hidden' },
  chalked: { fontFamily: font.caveat.bold, paddingTop: 8, paddingHorizontal: 16, color: C.chalk, textAlign: 'center' },
});
