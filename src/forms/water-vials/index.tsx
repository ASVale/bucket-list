import IconDice5 from '@tabler/icons-react-native/IconDice5';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type FlatList,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnUI } from 'react-native-worklets';

import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { shiftAt, useRack, type RackShelf } from '../engines/rack';
import { pickWords } from '../shared/pickWords';
import { haptic } from '../shared/haptics';
import { wordsFor } from '../words';
import { CarriedVial } from './CarriedVial';
import { Droplet, useDroplet } from './Droplet';
import { EmptyRack } from './EmptyRack';
import { FieldNotes } from './FieldNotes';
import { Header } from './Header';
import { LabPaper } from './LabPaper';
import { metricsFor, REGULAR, shelfLeft } from './layout';
import { specimen } from './look';
import { palette } from './palette';
import { PickTag } from './PickTag';
import { PoolSwitch, type Pool } from './PoolSwitch';
import { Shelf, type VialHandlers } from './Shelf';
import { Tilt } from './Tilt';
import { useCamera } from './useCamera';
import { useCarry } from './useCarry';
import { vialWords } from './wording';
import { usePour, useStage } from './useStage';

/** Below this the notes card moves from the dock to the end of the rack. */
const TALL = 740;
/** Room the pick's tag will need, before it has been measured. */
const TAG_HEIGHT = 235;
/** What the heading and the dock take on an iPad, for choosing how the shelves are filled. */
const HEADING = 104;
const DOCK_BESIDE = 128;
const DOCK_STACKED = 226;

/** The list as it stands in the rack: with something other than water in the glass, where it is not a list of waters. */
function useStock(props: ListFormProps, coloured: boolean): ListFormProps {
  const { items, done, todo } = props;
  const stock = useMemo(
    () => (coloured ? { items: items.map(specimen), done: done.map(specimen), todo: todo.map(specimen) } : { items, done, todo }),
    [coloured, items, done, todo],
  );
  return { ...props, ...stock };
}

/** Wild swims as a naturalist's rack: every swim is a corked vial of that water. */
export default function WaterVials(props: ListFormProps) {
  const { collection, stats, next, done, actions } = props;
  const { width, height, fontScale } = useStageDimensions();
  const text = grown(fontScale, PAINTED);
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const soloHeight = stats.total === 1 ? height : 0;
  // On its side an iPad has the notes beside the button, not above it.
  const beside = width >= REGULAR && height < 1000;
  const room = height - insets.top - HEADING - (beside ? DOCK_BESIDE : DOCK_STACKED);
  const m = useMemo(() => metricsFor(width, soloHeight, room, stats.total, text), [width, soloHeight, room, stats.total, text]);
  const { perShelf } = m;
  const { home } = wordsFor(collection, 'water-vials');
  const stocked = useStock(props, !home);
  const rack = useRack(stocked, { perShelf, factKey: 'tempC' });
  const { title } = collection;
  const { noun, done: doneWord, todo: todoWord } = collection.wording;
  // Every vial is handed these, so they must not change with each tick.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const words = useMemo(() => vialWords(collection), [title, noun, doneWord, todoWord]);
  const alone = rack.shelfCount === 1;
  const left = shelfLeft(m, rack.order.length, alone);
  const bottom = Math.max(insets.bottom, 12) + 4;

  // Open where the record meets the queue, not at a swim from years ago.
  const [firstShelf] = useState(() =>
    next && rack.shelfCount * m.rowHeight > room ? Math.max(0, Math.floor(rack.slotOf(next.id) / perShelf) - 1) : 0,
  );

  const { stage, tilt, stir } = useStage(reduced);
  const { scrollY, viewHeight } = stage;
  const list = useAnimatedRef<FlatList<RackShelf>>();
  const [dockHeight, setDockHeight] = useState(150);
  const covered = useSharedValue(150);
  const camera = useCamera(list, scrollY, viewHeight, covered, rack.shelfCount, m.rowHeight);

  const { carriedItem, onCorked, bindFinish } = useCarry(rack, stage, camera, reduced, actions, perShelf);
  const { begin, release, finish } = usePour(stage, reduced, stir, onCorked);
  useEffect(() => bindFinish(finish), [bindFinish, finish]);

  // The randomiser.
  const [wantedPool, setPool] = useState<Pool>('todo');
  const pool: Pool = stats.todo === 0 ? 'both' : wantedPool;
  const { phase, item: picked, path, roll } = rack.pick;
  const { landPick, dismissPick, slotOf } = rack;
  const droplet = useDroplet(stage, camera, reduced, landPick, perShelf);
  const { run, clear } = droplet;
  useEffect(() => {
    if (phase !== 'shuffling' || !picked) return;
    run(path.map(slotOf), picked.id);
    // One run per roll: the rack may re-render while the droplet is hopping.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roll, phase === 'shuffling']);
  useEffect(() => {
    if (phase === 'idle') clear();
  }, [phase, clear]);
  const choosing = phase !== 'idle';
  const reveal = phase === 'revealed' && picked;
  const obstruction = choosing ? Math.round(TAG_HEIGHT * text) + bottom : dockHeight;
  useEffect(() => {
    covered.set(obstruction);
  }, [covered, obstruction]);

  const pickOne = () => {
    if (choosing) return;
    haptic.tap();
    stir();
    const middle = scrollY.value + (viewHeight.value - dockHeight) / 2;
    rack.startPick(pool, Math.floor(middle / m.rowHeight) * perShelf);
  };

  const { openItem } = actions;
  const fill = useCallback(
    (id: string) => {
      const shelf = Math.floor(slotOf(id) / perShelf);
      haptic.tap();
      scheduleOnUI(() => {
        'worklet';
        camera.show(shelf, 320);
        begin(id, true);
      });
    },
    [slotOf, camera, begin, perShelf],
  );
  const handlers = useMemo<VialHandlers>(
    () => ({ open: openItem, begin, release, fill }),
    [openItem, begin, release, fill],
  );

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.set(event.contentOffset.y);
      stir();
    },
    onBeginDrag: () => camera.release(),
  });

  // Once the shelves run under the heading, a soft edge says so.
  const underHeader = useAnimatedStyle(() => ({ opacity: Math.min(0.7, scrollY.value / 40) }));

  const { shelves, move } = rack;
  const renderShelf = useCallback(
    ({ item: shelf }: { item: RackShelf }) => {
      const first = shelf.containers[0];
      const last = shelf.containers[shelf.containers.length - 1];
      const after = shelves[shelf.index + 1]?.containers[0];
      const before = shelves[shelf.index - 1]?.containers.at(-1);
      const leaving =
        after && shiftAt(after.slot, move) === -1
          ? after
          : before && shiftAt(before.slot, move) === 1
            ? before
            : null;
      const touched =
        move &&
        last.slot >= Math.min(move.from, move.to) &&
        first.slot <= Math.max(move.from, move.to);
      return (
        <Shelf
          shelf={shelf}
          m={m}
          stage={stage}
          handlers={handlers}
          words={words}
          move={touched || leaving ? move : null}
          leaving={leaving}
          alone={shelves.length === 1}
        />
      );
    },
    [shelves, move, m, stage, handlers, words],
  );

  const tall = height >= TALL;
  const notes = (
    <FieldNotes latest={done[0] ?? null} summary={rack.summary} next={next} words={words} onOpen={openItem} />
  );

  return (
    <View style={styles.screen}>
      <LabPaper />
      {Platform.OS !== 'web' && !reduced ? <Tilt tilt={tilt} stir={stir} /> : null}
      <Header
        title={collection.title}
        stats={stats}
        summary={rack.summary}
        next={next}
        words={words}
        top={insets.top}
        width={width}
        onBack={actions.back}
        onAdd={actions.add}
        onFlip={actions.flip}
      />
      {stats.total === 0 ? (
        <EmptyRack m={m} words={words.empty} onAdd={actions.add} />
      ) : (
        <View
          style={styles.rack}
          onLayout={(event: LayoutChangeEvent) => {
            viewHeight.set(event.nativeEvent.layout.height);
          }}>
          <Animated.FlatList
            ref={list}
            data={shelves}
            keyExtractor={(shelf) => String(shelf.index)}
            renderItem={renderShelf}
            getItemLayout={(_, index) => ({ length: m.rowHeight, offset: m.rowHeight * index, index })}
            initialScrollIndex={firstShelf}
            initialNumToRender={4}
            maxToRenderPerBatch={3}
            windowSize={3}
            onScroll={onScroll}
            scrollEventThrottle={16}
            scrollEnabled={phase !== 'shuffling'}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: obstruction }}
            ListFooterComponent={tall ? undefined : <View style={styles.footer}>{notes}</View>}
          />
          <CarriedVial stage={stage} m={m} left={left} item={carriedItem} />
          <Droplet motion={droplet.motion} scrollY={scrollY} m={m} left={left} />
          <Animated.View pointerEvents="none" style={[styles.topEdge, underHeader]} />
          {choosing ? null : (
            <Animated.View
              entering={FadeIn.duration(200)}
              exiting={FadeOut.duration(140)}
              pointerEvents="box-none"
              onLayout={(event) => setDockHeight(Math.round(event.nativeEvent.layout.height))}
              style={[styles.dock, beside && styles.dockBeside, { paddingBottom: bottom }]}>
              <LinearGradient
                pointerEvents="none"
                colors={['rgba(217,232,228,0)', 'rgba(217,232,228,0.96)', palette.mistBottom]}
                locations={[0, 0.2, 1]}
                style={StyleSheet.absoluteFill}
              />
              {tall ? <View style={[styles.notes, beside && styles.notesBeside]}>{notes}</View> : null}
              <View style={beside ? styles.pickBeside : styles.pick}>
              {stats.todo > 0 && stats.done > 0 ? (
                <PoolSwitch words={words.pools} pool={pool} onChange={setPool} reduced={reduced} />
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={stats.todo > 0 ? pickWords(collection).spoken : pickWords(collection).again}
                onPress={pickOne}
                style={({ pressed }) => [styles.pill, pressed && styles.pillPressed]}>
                <IconDice5 size={22} color="#fff" strokeWidth={1.9} />
                <Text maxFontSizeMultiplier={PAINTED} style={styles.pillText}>
                  {stats.todo > 0 ? pickWords(collection).full : pickWords(collection).again}
                </Text>
              </Pressable>
              </View>
            </Animated.View>
          )}
          {reveal ? (
            <PickTag
              key={roll}
              item={reveal}
              words={words}
              isNext={reveal.id === next?.id}
              only={(pool === 'both' ? stats.total : stats.todo) < 2}
              reduced={reduced}
              bottom={bottom}
              onLayout={(event) => {
                covered.set(withTiming(event.nativeEvent.layout.height, { duration: 1 }));
              }}
              onAccept={() => {
                const { id } = reveal;
                if (!rack.acceptPick()) openItem(id);
              }}
              onAgain={() => rack.rerollPick()}
              onDismiss={dismissPick}
              onTogether={
                actions.together &&
                (() => {
                  dismissPick();
                  actions.together?.();
                })
              }
            />
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.mistTop, overflow: 'hidden' },
  rack: { flex: 1 },
  topEdge: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -1,
    height: 1,
    backgroundColor: palette.glass,
    boxShadow: '0px 2px 6px rgba(23, 59, 68, 0.35)',
  },
  footer: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 14 },
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 26,
    paddingHorizontal: 18,
    gap: 12,
  },
  dockBeside: { flexDirection: 'row', alignItems: 'center', gap: 24, paddingHorizontal: 26 },
  notesBeside: { flex: 1.25, width: undefined, maxWidth: undefined },
  pick: { gap: 12 },
  pickBeside: { flex: 1, gap: 14 },
  notes: { width: '100%', maxWidth: 460, alignSelf: 'center' },
  pill: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    height: 54,
    borderRadius: 27,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: palette.teal,
    boxShadow: '0px 4px 10px rgba(17, 90, 100, 0.32), inset 0px 1px 0px rgba(255, 255, 255, 0.3)',
  },
  pillPressed: { backgroundColor: palette.tealDeep, transform: [{ scale: 0.985 }] },
  pillText: { fontFamily: font.inter.semibold, fontSize: 17, color: '#fff' },
});
