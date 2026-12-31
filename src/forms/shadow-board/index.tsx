import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type FlatList } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { flags } from '@/config/flags';
import type { ItemId } from '@/core';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { useBoard, type BoardSlot } from '../engines/board';
import { paginate } from '../engines/board/layout';
import { haptic } from '../shared/haptics';
import { dayMonthYear } from '../shared/dates';
import { useFormTab } from '../shared/tabs';
import { whenStill } from '../shared/turns';
import { BareBoard } from './BareBoard';
import { Bench, boxSpot } from './Bench';
import { BoardRow, Hardboard } from './BoardRow';
import { dueTag, type DueTag } from './dueTag';
import { HandTool } from './HandTool';
import { HowTo, howToSize } from './HowTo';
import { Lamp, useLamp } from './Lamp';
import { measure, placeInSlot } from './metrics';
import { MotionContext, SWING_MS, type BoardMotion } from './motion';
import { C } from './palette';
import { docketHeight, PickedJob, warmDocket } from './PickedJob';
import { Plaque } from './Plaque';
import { stackRows, type BoardRowData } from './rows';
import { Top, type Dated } from './Top';
import { useBoardScroll } from './useBoardScroll';
import { useHanging } from './useHanging';
import { boardWords, BoardWordsContext } from './wording';

/** The lamp is still by the time its choice is read out. */
const PICK_MS = SWING_MS + 120;

/**
 * Jobs round the house as a workshop shadow board. Every job is a tool with its
 * outline painted on the pegboard; a job is done when its tool is hung back up.
 * The rule under the sign folds between the outlines still waiting and the tools
 * that are back.
 */
export default function ShadowBoard(props: ListFormProps) {
  const { collection, items, rest, stats, done, actions } = props;
  const tabs = useFormTab(props);
  const { tab } = tabs;
  const onDone = tab === 'done';
  const { width, height, fontScale } = useStageDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const reduced = useReducedMotion();

  // Every row reads these, so they must not change with each tick.
  const { done: doneWord, todo: todoWord, noun } = collection.wording;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const words = useMemo(() => boardWords(collection), [collection.title, noun, doneWord, todoWord]);

  // ---- dates ----------------------------------------------------------------
  const dated = useMemo<Dated[]>(() => {
    if (!flags.dueDates) return [];
    const now = new Date();
    const key = ({ item }: Dated) => `${item.dueOn} ${item.dueAt ?? ''}`;
    return items
      .flatMap((item) => {
        const tag = dueTag(item, now);
        return tag ? [{ item, tag }] : [];
      })
      .sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
  }, [items]);
  const tags = useMemo<ReadonlyMap<ItemId, DueTag>>(() => new Map(dated.map(({ item, tag }) => [item.id, tag])), [dated]);

  // ---- the board ------------------------------------------------------------
  const { total } = stats;
  // Only what is still to do has a date, so the rail for them goes with that tab.
  const hasDates = dated.length > 0 && !onDone;
  const m = useMemo(
    () => measure(width, height, { top, bottom }, { fontScale, total, dated: hasDates }),
    [width, height, top, bottom, fontScale, total, hasDates],
  );
  const board = useBoard(props, { pageSize: m.columns, shuffleMs: reduced ? 0 : PICK_MS });
  const { sections, nextSlot, slotOf, pick } = board;

  // ---- the two tabs ---------------------------------------------------------
  // A tool just hung stays up, to be seen and put right, until the other tab is
  // looked at. What it was before is kept, so that it stays where it was.
  const [fresh, setFresh] = useState<ReadonlyMap<ItemId, boolean>>(new Map());
  const [turned, setTurned] = useState(false);
  const [showing, setShowing] = useState(tab);
  if (showing !== tab) {
    setShowing(tab);
    setTurned(true);
    setFresh(new Map());
  }
  const lots = useMemo(() => {
    const pagesOf = (belongs: (slot: BoardSlot) => boolean) =>
      paginate(
        sections.flatMap((section) => {
          const slots = section.slots.filter(belongs);
          return slots.length > 0 ? [{ ...section, slots, total: slots.length }] : [];
        }),
        { pageSize: m.columns },
        // The room's own count is of all its jobs, whichever tab they are on.
      ).map((page) => ({ ...page, section: sections[page.section.index] }));
    if (onDone) return [{ says: '', pages: pagesOf(({ got }) => got) }];
    const meant = ({ got, id, item }: BoardSlot) => (got ? fresh.get(id) === true : item.shortlisted === true);
    const other = ({ got, id, item }: BoardSlot) => (got ? fresh.get(id) === false : !item.shortlisted);
    return [{ says: '', pages: pagesOf(meant) }, { says: `${words.others} · ${rest.length}`, pages: pagesOf(other) }];
  }, [fresh, m.columns, onDone, rest.length, sections, words.others]);
  const finished = !onDone && total > 0 && stats.todo === 0;
  const howTo = useMemo(() => howToSize(m), [m]);
  const lead = finished ? Math.round(84 * m.text) : onDone ? 8 : howTo.h + 12;
  const rows = useMemo(
    () => stackRows(lots, { columns: m.columns, side: m.side, usable: m.usable, rowHeight: m.rowHeight, headHeight: m.headHeight, lead, loose: words.loose }),
    [lots, m, lead, words.loose],
  );
  const viewport = height - m.boardTop;
  const last = rows[rows.length - 1];
  const rowsEnd = last ? last.top + last.height : lead;
  const tail = Math.max(m.covered, viewport - rowsEnd);
  const end = rowsEnd + tail - viewport;

  /** Everything about where each job hangs, measured down the board. */
  const placed = useMemo(() => {
    const found = new Map<ItemId, { row: BoardRowData; x: number; y: number; cx: number; cy: number }>();
    for (const row of rows) {
      for (const { slot, x, w } of row.slots) {
        const left = x + placeInSlot(m, w).toolX;
        const y = row.top + row.headed + m.tool.y;
        found.set(slot.id, { row, x: left, y, cx: left + m.tool.w / 2, cy: y + m.tool.h / 2 });
      }
    }
    return found;
  }, [rows, m]);

  // ---- what every slot listens to -------------------------------------------
  const scrollY = useSharedValue(0);
  const sway = useSharedValue(0);
  const knock = useSharedValue(0);
  const knockX = useSharedValue(0);
  const knockY = useSharedValue(0);
  const litId = useSharedValue<ItemId | null>(null);
  const lit = useSharedValue(0);
  const motion = useMemo<BoardMotion>(
    () => ({ scrollY, sway, knock, knockX, knockY, litId, lit }),
    [scrollY, sway, knock, knockX, knockY, litId, lit],
  );
  const anyLate = dated[0]?.tag.tone === 'late';
  useEffect(() => {
    if (!anyLate || reduced) return;
    sway.set(0);
    sway.set(withRepeat(withTiming(1, { duration: 5600, easing: Easing.linear }), -1));
    return () => cancelAnimation(sway);
  }, [anyLate, reduced, sway]);

  // ---- sliding it -----------------------------------------------------------
  const list = useAnimatedRef<FlatList<BoardRowData>>();
  const { show, release } = useBoardScroll(list, scrollY, reduced);
  const bringIntoView = useCallback(
    (id: ItemId, covered = m.covered) => {
      const at = placed.get(id);
      return at ? show(at.row.top, at.row.height, viewport - covered, end) : 0;
    },
    [end, m.covered, placed, show, viewport],
  );
  // Until what is in front of you is painted, nothing below it is even begun.
  const [settled, setSettled] = useState(false);
  useEffect(() => whenStill(() => setSettled(true)), []);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.set(event.contentOffset.y);
    },
    onBeginDrag: () => {
      release();
      scheduleOnRN(setSettled, true);
    },
  });
  // The other tab is another board, and starts at its top.
  useEffect(() => {
    if (turned) scrollY.set(0);
  }, [scrollY, tab, turned]);
  /** The last job looked for: its glow is mounted, whichever that was. */
  const [found, setFound] = useState<ItemId | null>(null);
  /** Slide to a job and light its outline up for a moment. */
  const find = useCallback(
    (id: ItemId) => {
      const wait = bringIntoView(id);
      setFound(id);
      litId.set(id);
      lit.set(withDelay(wait * 0.7, withSequence(withTiming(1, { duration: 180 }), withDelay(620, withTiming(0, { duration: 420 })))));
    },
    [bringIntoView, lit, litId],
  );

  // ---- hanging tools up -----------------------------------------------------
  const isGot = useCallback((id: ItemId) => slotOf(id)?.got ?? true, [slotOf]);
  const { tick } = actions;
  const hangUp = useCallback(
    (id: ItemId) => {
      setFresh((now) => new Map(now).set(id, slotOf(id)?.item.shortlisted === true));
      tick(id);
    },
    [slotOf, tick],
  );
  const { hanging, putDown, onLand, onStill } = useHanging({ tick: hangUp, isGot, bringIntoView });
  const { hand } = hanging;
  const home = hand ? placed.get(hand.slot.id) : undefined;

  // ---- the lamp -------------------------------------------------------------
  const lamp = useLamp(reduced);
  const nextId = nextSlot?.id ?? null;
  const shuffling = pick.phase === 'shuffling';
  const idle = pick.phase === 'idle';
  useEffect(() => {
    if (!idle) return;
    lamp.rest();
    const at = nextId && !onDone ? placed.get(nextId) : undefined;
    if (at) lamp.aim(at.cx, at.cy);
    else lamp.on.set(withTiming(0, { duration: 300 }));
  }, [idle, lamp, nextId, onDone, placed]);

  const picked = pick.slot;
  useEffect(() => {
    if (!picked || idle) return;
    const at = placed.get(picked.id);
    if (!at) return;
    if (shuffling || reduced) {
      const wait = bringIntoView(picked.id, docketHeight(m) + m.bench.bottom + 12);
      lamp.swingTo(at.cx, at.cy, wait);
    }
    if (!shuffling) {
      haptic.thud();
      litId.set(picked.id);
      lit.set(withTiming(1, { duration: 160 }));
    } else {
      lit.set(0);
    }
    // One swing per roll, whatever else changes meanwhile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick.roll, pick.phase]);

  // Paint what the lamp needs while nothing is moving, not on the first swing.
  useEffect(() => {
    let stop = () => {};
    const quit = whenStill(() => {
      stop = warmDocket(m);
    });
    return () => {
      quit();
      stop();
    };
  }, [m]);

  // It lands on whatever is on the board in front of you.
  const pool = tab;
  const anyToPick = stats[tab] > 0;
  const { startPick, acceptPick, dismissPick } = board;
  const swing = useCallback(() => {
    if (!hand) startPick(pool);
  }, [hand, pool, startPick]);
  const lightsOn = useCallback(() => {
    lit.set(withTiming(0, { duration: 200 }));
    dismissPick();
  }, [dismissPick, lit]);

  // ---- drawing it -----------------------------------------------------------
  const { openItem } = actions;
  const landedId = hand?.landed ? hand.slot.id : null;
  const glowId = hand?.slot.id ?? (idle ? found : picked?.id) ?? null;
  const renderRow = useCallback(
    ({ item: row }: { item: BoardRowData }) => (
      <BoardRow
        row={row}
        metrics={m}
        tags={tags}
        landedId={landedId && row.slots.some(({ slot }) => slot.id === landedId) ? landedId : null}
        glowId={glowId && row.slots.some(({ slot }) => slot.id === glowId) ? glowId : null}
        hanging={hanging}
        onOpen={openItem}
      />
    ),
    [glowId, hanging, landedId, m, openItem, tags],
  );
  // Open at the next job, not wherever its room happens to be on the board.
  const [firstRow] = useState(() => {
    const at = nextId ? placed.get(nextId) : undefined;
    if (!at || at.row.top + at.row.height < viewport - m.covered) return undefined;
    const from = Math.min(end, at.row.top);
    return Math.max(0, rows.findLastIndex((row) => row.top <= from));
  });

  // Drawn first, so that it is read before the board, and lifted back over it.
  const topBar = (
    <View pointerEvents="box-none" style={styles.above}>
      <Top title={collection.title} stats={stats} dated={hasDates ? dated : []} metrics={m} tabs={tabs} busy={hand !== null} onBack={actions.back} onAdd={actions.add} onFlip={actions.flip} onFind={find} />
    </View>
  );
  if (rows.length === 0) {
    return (
      <BoardWordsContext.Provider value={words}>
        <View style={styles.workshop}>
          {topBar}
          <BareBoard
            metrics={m}
            why={total === 0 ? 'empty' : onDone ? 'none-done' : 'all-done'}
            lastDone={dayMonthYear(done[0]?.doneAt)}
            onAdd={actions.add}
            onOther={() => tabs.setTab(onDone ? 'todo' : 'done')}
          />
          <View pointerEvents="box-none" style={styles.above}>
            <MotionContext.Provider value={motion}>
              <Lamp metrics={m} control={lamp} />
            </MotionContext.Provider>
          </View>
        </View>
      </BoardWordsContext.Provider>
    );
  }

  return (
    <BoardWordsContext.Provider value={words}>
      <MotionContext.Provider value={motion}>
        <View style={styles.workshop}>
          {topBar}
          {/* Bare board, for the moment a long jump takes to fill with rows. */}
          <Hardboard metrics={m} from={0} height={height} />
          <Animated.FlatList
            key={tab}
            ref={list}
            data={rows}
            keyExtractor={(row) => row.key}
            renderItem={renderRow}
            getItemLayout={(_, index) => ({ length: rows[index].height, offset: rows[index].top, index })}
            ListHeaderComponent={
              <View style={{ height: lead }}>
                <Hardboard metrics={m} from={0} height={lead} />
                {finished ? <Plaque metrics={m} height={lead} lastDone={dayMonthYear(done[0]?.doneAt)} /> : onDone ? null : <HowTo metrics={m} fit={howTo} />}
              </View>
            }
            ListFooterComponent={
              <View style={{ height: tail }}>
                <Hardboard metrics={m} from={rowsEnd} height={tail} />
              </View>
            }
            initialScrollIndex={turned ? undefined : firstRow}
            // The rest follow in turns of their own, so that opening is not one long wait.
            initialNumToRender={4}
            maxToRenderPerBatch={1}
            updateCellsBatchingPeriod={16}
            windowSize={settled ? 3 : 1}
            onScroll={onScroll}
            scrollEventThrottle={16}
            scrollEnabled={!hand && !shuffling}
            showsVerticalScrollIndicator={false}
            style={{ position: 'absolute', left: 0, right: 0, top: m.boardTop, bottom: 0 }}
          />
          <View pointerEvents="box-none" style={styles.above}>
            {anyToPick ? (
              <Bench
                metrics={m}
                overDone={onDone}
                next={onDone ? null : nextSlot}
                out={hand !== null && hand.slot.id === nextId}
                hanging={hanging}
                onFind={find}
                onSwing={swing}
              />
            ) : null}
            <Lamp metrics={m} control={lamp} />
            {hand && home ? (
              <HandTool
                key={hand.key}
                hand={hand}
                hanging={hanging}
                metrics={m}
                home={home}
                box={boxSpot(m)}
                onLand={onLand}
                onStill={onStill}
                onDropped={putDown}
              />
            ) : null}
            {!idle ? (
              <PickedJob
                board={board}
                metrics={m}
                at={picked ? placed.get(picked.id)?.cx : undefined}
                onAccept={() => {
                  lit.set(withTiming(0, { duration: 400 }));
                  acceptPick();
                }}
                onOpen={(slot) => {
                  lightsOn();
                  openItem(slot.id);
                }}
                onAgain={swing}
                onClose={lightsOn}
                onTogether={
                  actions.together &&
                  (() => {
                    lightsOn();
                    actions.together?.();
                  })
                }
              />
            ) : null}
          </View>
        </View>
      </MotionContext.Provider>
    </BoardWordsContext.Provider>
  );
}

const styles = StyleSheet.create({
  workshop: { flex: 1, backgroundColor: C.board, overflow: 'hidden' },
  above: { ...StyleSheet.absoluteFill, zIndex: 1 },
});
