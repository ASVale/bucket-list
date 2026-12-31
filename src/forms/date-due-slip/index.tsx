import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { PickPool } from '@/core';
import { font } from '@/theme/fonts';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { useRows } from '../engines/rows';
import { pickWords } from '../shared/pickWords';
import { stamp } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { paintAhead, paintFirst } from '../shared/sheets';
import { dateSheet, finishedSheet } from './draw/ink';
import { cardSheet, endpaperSheet, wearSheet } from './draw/paper';
import { Finished, finishedSize, useStampFace } from './Impression';
import { LibraryCards } from './LibraryCard';
import { slipMetrics } from './metrics';
import { FeedingPaper, PageHead, SlipHead } from './Page';
import { colour } from './palette';
import { pairSheets, Pocket } from './Pocket';
import { Returned } from './Returned';
import { SheetImage } from './SheetImage';
import { slipLines, type Line } from './slip';
import { Ruling, SlipRow, type Filing } from './SlipRow';
import { Stamper } from './Stamper';
import { useLibrarian } from './useLibrarian';
import { useStamping } from './useStamping';
import { slipWords, SlipWordsContext } from './wording';

/** The slip is pasted in by hand. */
const TILT = -1.1;

/**
 * Books as the date-due slip at the back of a library book. Press the date
 * stamp onto the book on loan and its row is a record of what you have read.
 */
export default function DateDueSlip(props: ListFormProps) {
  const { collection, stats, actions } = props;
  const { width, height, fontScale } = useStageDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const metrics = useMemo(() => slipMetrics(width, height, { top, bottom }, fontScale), [width, height, top, bottom, fontScale]);
  const { slip, rowHeight, listHeight, listTop, bleed } = metrics;
  // On a long slip with little left on it, more of what was returned is kept in view.
  const lead = metrics.returned ? Math.max(metrics.lead, Math.floor(listHeight / rowHeight) - stats.todo - 4) : metrics.lead;
  const reduced = useReducedMotion();
  const face = useStampFace();

  const { done: doneWord, todo: todoWord, noun } = collection.wording;
  const { title } = collection;
  // Every row reads these, so they must not change with each tick.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const words = useMemo(() => slipWords(collection), [title, noun, doneWord, todoWord]);

  const rows = useRows(props);
  const { pick, poolSizes, revealPick } = rows;
  const todoRows = rows.todo.rows;
  const doneRows = rows.done.rows;
  const doneCount = doneRows.length;
  const nextId = todoRows[0]?.id;
  const lines = useMemo(
    () => slipLines(todoRows, doneRows, (listHeight + metrics.tuck) / rowHeight - Math.min(lead, doneRows.length)),
    [todoRows, doneRows, listHeight, metrics.tuck, rowHeight, lead],
  );

  // Open at the book on loan, with the last few returns above it.
  const homeOffset = Math.max(0, doneCount - lead) * rowHeight;
  const [firstLine] = useState(() => Math.max(0, doneCount - lead));
  const scrollY = useSharedValue(homeOffset);
  const list = useRef<FlatList<Line>>(null);
  const goTo = useCallback(
    (offset: number) => list.current?.scrollToOffset({ offset, animated: !reduced }),
    [reduced],
  );

  const [filing, setFiling] = useState<Filing | null>(null);
  const filed = useSharedValue(1);
  /** The row that has only just become the one on loan. */
  const [freshId, setFreshId] = useState<string | null>(null);
  const onRecorded = useCallback(
    (id: string, index: number) => {
      const upcoming = todoRows[0]?.id === id ? todoRows[1]?.id : undefined;
      if (upcoming) setFreshId(upcoming);
      if (todoRows.length === 1) setFreshId('finished');
      if (index > doneCount && !reduced) {
        setFiling({ id, from: index, to: doneCount });
        filed.set(0);
        filed.set(withTiming(1, { duration: 420, easing: Easing.inOut(Easing.cubic) }));
      }
    },
    [doneCount, filed, reduced, todoRows],
  );

  const stamping = useStamping({ lines, metrics, scrollY, reduced, tick: actions.tick, onRecorded });
  const { landing, deep, pose, soak, jolt, strike, release, goHome } = stamping;

  // The slip is fed up a line whenever another book comes back.
  const counted = useRef(doneCount);
  useEffect(() => {
    if (doneCount === counted.current) return;
    const grew = doneCount > counted.current;
    counted.current = doneCount;
    if (!grew) return;
    const timer = setTimeout(() => goTo(homeOffset), 260);
    return () => clearTimeout(timer);
  }, [doneCount, goTo, homeOffset]);

  const [aimed, setAimed] = useState(-1);
  const onDrop = useCallback(
    (at: number) => {
      const line = lines[at];
      if (line?.kind === 'book') strike(line.row.id, false);
      else goHome();
    },
    [goHome, lines, strike],
  );
  /** The stamp was only tapped: say how it is used, in the pocket's own print. */
  const [hint, setHint] = useState(0);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(0), 2600);
    return () => clearTimeout(timer);
  }, [hint]);
  /** The stamp itself was held: it means the book on loan. */
  const onHoldStamp = useCallback(
    () => {
      if (!nextId) return;
      setHint(0);
      const y = doneCount * rowHeight - scrollY.get();
      if (y >= -4 && y + rowHeight <= listHeight + 4) {
        strike(nextId, true);
        return;
      }
      // Out of sight: find the place first, and stamp only when asked again.
      haptic.tap();
      goTo(homeOffset);
    },
    [doneCount, goTo, homeOffset, listHeight, nextId, rowHeight, scrollY, strike],
  );

  const [wanted, setPool] = useState<PickPool>('todo');
  // A pool that has run dry hands over to one that has not.
  const pool: PickPool = poolSizes.todo > 0 ? wanted : 'done';
  const last = todoRows.length === 1;
  const librarian = useLibrarian(pick, revealPick, reduced);
  // Ink takes a moment to mix: the next date is ready before it is wanted. If
  // the stamp comes down sooner than that, or somewhere else, its date goes first.
  const strikingId = landing?.id;
  useEffect(() => {
    if (!strikingId && librarian.out) return;
    const id = strikingId ?? nextId;
    const inks = !face || face === 'plain' || !id ? [] : [
      ...([1, 2] as const).map((weight) => dateSheet(face, id, stamp(new Date().toISOString()), metrics.stampSize, weight)),
      // The last book of all brings the big stamp down after it.
      ...(last ? [finishedSheet(face, finishedSize(metrics), words.finished)] : []),
    ];
    if (strikingId) return paintFirst(inks);
    // Likewise the card and its plates.
    return paintAhead([...inks, cardSheet(metrics.card.width, metrics.card.height), ...pairSheets(metrics)]);
  }, [face, last, librarian.out, metrics, nextId, strikingId, words.finished]);

  const onAccept = () => {
    if (pick.item && pick.item.id !== nextId) setFreshId(pick.item.id);
    if (rows.acceptPick()) goTo(homeOffset);
  };

  const { openItem } = actions;
  const renderItem = useCallback(
    ({ item: line, index }: { item: Line; index: number }) => {
      if (line.kind !== 'book') {
        return (
          <View style={{ height: rowHeight }}>
            <Ruling index={index} metrics={metrics} />
            {line.kind === 'finished' ? (
              <View accessible accessibilityLabel={`Every one ${doneWord}`} style={{ height: rowHeight, top: -rowHeight * 0.75 }}>
                <Finished face={face} fresh={freshId === 'finished'} metrics={metrics} />
              </View>
            ) : null}
          </View>
        );
      }
      const { row } = line;
      const mine = landing?.id === row.id && landing.iso !== undefined;
      return (
        <SlipRow
          row={row}
          index={index}
          metrics={metrics}
          face={face}
          stampedAt={mine ? landing.iso : undefined}
          soak={mine ? soak : undefined}
          deep={deep.has(row.id)}
          aimedAt={aimed === index}
          fresh={freshId === row.id}
          filing={filing}
          filed={filed}
          doneWord={doneWord}
          onOpen={openItem}
          onStamp={strike}
          onRelease={release}
        />
      );
    },
    [aimed, deep, doneWord, face, filed, filing, freshId, landing, metrics, openItem, release, rowHeight, soak, strike],
  );

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.set(event.contentOffset.y);
  });
  const give = useAnimatedStyle(() => ({
    transform: [{ translateY: jolt.get() * 2.6 }, { rotate: `${TILT - jolt.get() * 0.22}deg` }, { scale: 1 - jolt.get() * 0.005 }],
  }));
  const veil = useAnimatedStyle(() => ({ opacity: librarian.rise.get() }));

  const [today] = useState(() => stamp(new Date().toISOString()));
  const empty = stats.total === 0;

  return (
    <SlipWordsContext.Provider value={words}>
    <View style={styles.page}>
      <SheetImage sheet={endpaperSheet(width, height)} />
      <PageHead collection={collection} stats={stats} metrics={metrics} onBack={actions.back} onAdd={actions.add} onFlip={actions.flip} />

      <Animated.View
        // Under the veil while a card is out.
        aria-hidden={librarian.out}
        importantForAccessibility={librarian.out ? 'no-hide-descendants' : 'auto'}
        style={[styles.slip, slip, { transformOrigin: '50% 100%' }, give]}>
        <View style={styles.paper} />
        <FeedingPaper metrics={metrics} scrollY={scrollY} />
        <Animated.FlatList
          ref={list}
          data={lines}
          keyExtractor={(line) => line.key}
          renderItem={renderItem}
          getItemLayout={(_, index) => ({ index, length: rowHeight, offset: index * rowHeight })}
          initialScrollIndex={firstLine > 0 ? firstLine : undefined}
          onScroll={onScroll}
          scrollEventThrottle={16}
          scrollEnabled={landing === null && !librarian.out}
          initialNumToRender={14}
          maxToRenderPerBatch={8}
          windowSize={5}
          showsVerticalScrollIndicator={false}
          style={{ position: 'absolute', left: -bleed, width: slip.width + bleed * 2, top: listTop, height: listHeight + metrics.tuck }}
          contentContainerStyle={{ paddingBottom: metrics.tuck }}
        />
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <SheetImage sheet={wearSheet(slip.width, slip.height)} />
        </View>
        <SlipHead metrics={metrics} scrollY={scrollY} />
        {empty ? (
          <Text
            allowFontScaling={false}
            style={[styles.note, { top: listTop + rowHeight * 0.9, right: metrics.text > 1 ? 14 : 60, fontSize: 19 * metrics.s * metrics.text, lineHeight: rowHeight * 0.99 }]}>
            {words.noneYet}
          </Text>
        ) : null}
        <Stamper
          metrics={metrics}
          pose={pose}
          scrollY={scrollY}
          nextLine={doneCount}
          waiting={todoRows.length}
          away={todoRows.length === 0 && landing === null}
          date={today}
          locked={landing !== null}
          onAim={setAimed}
          onDrop={onDrop}
          onGoHome={goHome}
          onHold={onHoldStamp}
          onTap={() => {
            haptic.tap();
            setHint((count) => count + 1);
          }}
          onRelease={release}
        />
      </Animated.View>

      <Returned done={props.done} metrics={metrics} face={face} onOpen={openItem} />
      {librarian.out ? (
        <Animated.View style={[StyleSheet.absoluteFill, veil]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Put the card back" style={styles.veil} onPress={rows.dismissPick} />
        </Animated.View>
      ) : null}
      {librarian.out ? (
        <LibraryCards card={librarian.card} riffle={librarian.riffle} rise={librarian.rise} metrics={metrics} face={face} onOpen={openItem} />
      ) : null}
      <Pocket
        metrics={metrics}
        pick={pick}
        pool={pool}
        poolSizes={poolSizes}
        empty={empty}
        hint={hint > 0}
        busy={landing !== null || pick.phase === 'shuffling'}
        onPool={setPool}
        onDraw={() => rows.startPick(pool)}
        onAccept={onAccept}
        onAgain={rows.rerollPick}
        onOpen={() => pick.item && openItem(pick.item.id)}
        onDismiss={rows.dismissPick}
        onTogether={
          actions.together &&
          (() => {
            rows.dismissPick();
            actions.together?.();
          })
        }
        onAdd={actions.add}
        pickWords={pickWords(collection)}
      />
    </View>
    </SlipWordsContext.Provider>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colour.endpaper, overflow: 'hidden' },
  slip: { position: 'absolute' },
  paper: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colour.slip,
    boxShadow: '1px 3px 8px rgba(60,40,10,0.42), 0px 0px 1px rgba(60,40,10,0.5)',
  },
  veil: { flex: 1, backgroundColor: 'rgba(38,24,8,0.4)' },
  note: { position: 'absolute', left: 14, fontFamily: font.caveat.semibold, color: colour.pencil },
});
