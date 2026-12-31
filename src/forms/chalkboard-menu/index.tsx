import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedScrollHandler,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hasRecipe, type ItemView } from '@/core';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { pickWords } from '../shared/pickWords';
import { oneOf, wordsFor } from '../words';
import { useQueue } from '../engines/queue/useQueue';
import { haptic } from '../shared/haptics';
import { Chalk, Mark } from './Drawn';
import { Answers, ChalkOff } from './Footer';
import { Frame, Slate, Tooth } from './Frame';
import { rowHeight, specialLine, squeezed, writeMenu, type MenuRow } from './hand';
import { Heading, headingOf } from './Heading';
import { layoutBoard, type BoardLayout } from './layout';
import { Ledge, PoolStrip, type Bell } from './Ledge';
import { arrowSheet, dividerSheet } from './marks';
import { colour } from './palette';
import { Row } from './Rows';
import { Special, type Face } from './Special';

/** The box is rubbed clean before the first name is tried in it. */
const WIPE_FIRST_MS = 400;
/** Cooked dishes written up on the board; the rest are over the page. */
const COOKED_SHOWN = 8;
const COOKED_SHOWN_WIDE = 14;

const CLOSED = 'Ring the bell for an old favourite';

/** Recipes as the specials board: chalk tonight's off once you have cooked it. */
export default function ChalkboardMenu(props: ListFormProps) {
  const { collection, stats, actions, next, todo } = props;
  const { width, height, fontScale } = useStageDimensions();
  const larger = grown(fontScale, PAINTED);
  const { top, bottom } = useSafeAreaInsets();
  const layout = useMemo(() => layoutBoard(width, height, { top, bottom }, larger), [width, height, top, bottom, larger]);
  const { slate, spread } = layout;
  /** Where the special is written: the whole board on a phone. */
  const specialPart = spread?.special ?? layout;
  const { box, pad } = specialPart;
  const still = useReducedMotion();
  const { home, noun, done: word } = wordsFor(collection, 'chalkboard-menu');

  const queue = useQueue(props, {
    steps: still ? 0 : 7,
    firstStepMs: 85,
    lastStepMs: 235,
    onStep: haptic.step,
  });
  const { featured, upcoming, pile, pick } = queue;
  const latest = useRef(queue);
  useEffect(() => {
    latest.current = queue;
  });

  const [favourites, setFavourites] = useState(false);
  const [wiping, setWiping] = useState(false);
  const [eraserAway, setEraserAway] = useState(false);
  const [doneAtOpening] = useState(stats.done);
  const [freshId, setFreshId] = useState<string | null>(null);

  const empty = stats.total === 0;
  const allDone = !empty && stats.todo === 0;
  const pool = allDone ? 'done' : favourites && stats.done > 0 ? 'both' : 'todo';
  const shuffling = pick.phase === 'shuffling';
  const revealed = pick.phase === 'revealed' && !wiping;
  const struck = queue.ticking !== null;

  // ---- the list --------------------------------------------------------------
  const list = useRef<FlatList<MenuRow>>(null);
  const scroll = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scroll.set(event.contentOffset.y);
  });
  const most = spread ? COOKED_SHOWN_WIDE : COOKED_SHOWN;
  const shown = pile.length <= most + 1 ? pile.length : most;
  const rows = useMemo(
    () => (empty ? [] : writeMenu(upcoming, pile, collection, todo.length, shown)),
    [empty, upcoming, pile, collection, todo.length, shown],
  );
  const headerH = headingOf(specialPart, collection.title, stats, word).h + box.h + 6 + (revealed ? box.extra : 0);
  const cookedAt = rows.findIndex((row) => row.kind === 'cookedHead');
  // On a wide board the courses have a column of their own; the main list is the rest.
  const mainRows = useMemo(() => (spread ? rows.slice(Math.max(0, cookedAt)) : rows), [spread, rows, cookedAt]);
  const courseRows = useMemo(() => (spread ? rows.slice(0, Math.max(0, cookedAt)) : []), [spread, rows, cookedAt]);
  const twoLines = spread !== null && !spread.low;
  const mainPart = spread?.cooked ?? layout;
  const tops = useMemo(() => topsOf(mainRows, twoLines ? 0 : headerH, mainPart, twoLines), [mainRows, headerH, mainPart, twoLines]);
  const courseTops = useMemo(() => topsOf(courseRows, 0, spread?.courses ?? layout, false), [courseRows, spread, layout]);
  /** The end of a list clears the bell and its sign. */
  const clear = Math.round(92 * larger);
  const toCooked = () => {
    const index = mainRows.findIndex((row) => row.kind === 'cookedHead');
    if (index >= 0) list.current?.scrollToOffset({ offset: Math.max(0, tops[index] - 4), animated: !still });
  };

  // ---- the bell --------------------------------------------------------------
  const wipeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (wipeTimer.current && clearTimeout(wipeTimer.current)), []);
  const ring = () => {
    if (wiping || shuffling || struck) return;
    list.current?.scrollToOffset({ offset: 0, animated: !still });
    setWiping(true);
    wipeTimer.current = setTimeout(() => {
      latest.current.startPick(pool);
      setWiping(false);
    }, still ? 170 : WIPE_FIRST_MS);
  };

  // ---- the tick --------------------------------------------------------------
  const onLine = useCallback(() => {
    latest.current.beginTick();
  }, []);
  const count = useCallback(() => {
    // Only what was struck: had it been ticked elsewhere meanwhile, `featured`
    // would already be the next dish.
    const item = latest.current.ticking;
    if (!item) return;
    setFreshId(item.id);
    latest.current.tickFeatured();
  }, [setFreshId]);
  const leaveBy = (exit: () => void) => () => {
    count();
    exit();
  };
  const flip = leaveBy(actions.flip);
  const add = leaveBy(actions.add);
  const { openItem } = actions;
  const open = useCallback((item: ItemView) => openItem(item.id), [openItem]);

  const picks = pickWords(collection);
  const addOne = `Add ${oneOf(noun)}`;

  // ---- what the box says -----------------------------------------------------
  const face = ((): Face | null => {
    if (wiping || shuffling) return null;
    if (featured) {
      return {
        key: `${featured.id}-${featured.status}`,
        title: featured.title,
        line: specialLine(featured, collection),
        item: featured,
      };
    }
    return { key: 'closed', title: `Everything ${word}`, line: [stats.total > 1 && `All ${stats.total} of them`, home && 'Compliments to the chef'].filter(Boolean).join('. ') || 'That was the last one', item: null };
  })();
  const caption =
    wiping || shuffling ? 'Let me think'
      : revealed ? (pick.pick.status === 'done' ? 'An old favourite' : 'How about')
        : !home ? (featured ? 'Next up' : 'All finished') : featured ? 'Tonight’s special' : 'Kitchen closed';

  const footer = (strike: () => void) => {
    if (revealed) {
      const again = pick.pick.status === 'done';
      return (
        <Answers
          key={pick.pick.id}
          layout={specialPart}
          answer={{
            yes: again ? 'See how it went' : `${pick.pick.id === next?.id ? 'Keep' : 'Make'} it ${home ? 'tonight’s special' : 'the next one'}`,
            onYes: again ? () => open(pick.pick) : () => void queue.acceptPick(),
            onAgain: ring,
            onNo: queue.dismissPick,
            onRecipe: actions.openRecipe && hasRecipe(pick.pick) ? () => actions.openRecipe?.(pick.pick.id) : undefined,
            onTogether: actions.together && (() => {
              queue.dismissPick();
              actions.together?.();
            }),
          }}
        />
      );
    }
    if (!face) return null;
    if (face.item) return <ChalkOff item={face.item} verb={word} dish={home} struck={struck} layout={specialPart} onStrike={strike} />;
    return (
      <Animated.View entering={FadeIn.delay(700)} style={[styles.closed, { height: Math.round(50 * larger) }]}>
        <Chalk size={squeezed(CLOSED, 20 * specialPart.scale, box.w - 36, larger)} weight="semibold" tone={colour.yellow}>{CLOSED}</Chalk>
      </Animated.View>
    );
  };

  const cut = (words: string): [string, string] => {
    const at = words.indexOf(words.endsWith(' again') ? ' to ' : ' for me');
    return at > 0 ? [words.slice(0, at), words.slice(at + 1)] : [words, ''];
  };
  const bell: Bell = {
    // Two lines of chalk: "Pick a dish" over "for me".
    sign: cut(allDone ? picks.again : picks.full),
    label: allDone ? picks.again : picks.spoken,
    disabled: wiping || shuffling || struck,
    onRing: ring,
  };

  const header = (
    <>
      <Heading layout={specialPart} collection={collection} stats={stats} doneAtOpening={doneAtOpening} onCooked={toCooked} />
      {empty ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={addOne}
          onPress={add}
          style={{ marginHorizontal: pad, marginTop: slate.h * 0.12, alignItems: 'center' }}>
          <Chalk size={squeezed('Chalk up your first one', 33 * specialPart.scale, specialPart.inner - 16, larger)} numberOfLines={3} style={{ textAlign: 'center', transform: [{ rotate: '-2deg' }] }}>
            {`Chalk up your\nfirst ${noun}`}
          </Chalk>
          <Mark sheet={arrowSheet()} style={{ marginTop: 10, marginLeft: 60 }} />
        </Pressable>
      ) : (
        <Special
          layout={specialPart}
          face={face}
          caption={caption}
          trying={shuffling ? { item: pick.flash, before: pick.sequence[pick.index - 1] ?? null, index: pick.index } : null}
          picked={revealed}
          struck={struck}
          onLine={onLine}
          onStruck={count}
          onOpen={open}
          onEraser={setEraserAway}
          footer={footer}
        />
      )}
    </>
  );
  /** A wide board's column of courses, with a line ruled between it and its neighbour. */
  const courses = spread ? (
    <View style={{ width: spread.courses.w }}>
      <FlatList
        data={courseRows}
        keyExtractor={(row) => row.key}
        renderItem={({ item: row }) => (
          <Row row={row} layout={spread.courses} word={word} fresh={false} onOpen={openItem} onFlip={actions.flip} onAdd={add} />
        )}
        getItemLayout={(_, index) => ({ index, offset: courseTops[index] ?? 0, length: (courseTops[index + 1] ?? 0) - (courseTops[index] ?? 0) })}
        initialNumToRender={16}
        maxToRenderPerBatch={12}
        windowSize={5}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: spread.low ? 14 : 0, paddingBottom: clear }}
      />
      <Mark sheet={dividerSheet(spread.low ? slate.h - 84 : slate.h - headerH - 96)} x={spread.low ? -4 : spread.courses.w - 4} y={spread.low ? 26 : 14} style={{ opacity: 0.7 }} />
    </View>
  ) : null;

  return (
    <View style={styles.wall}>
      {/* Read before what is written on the board, and kept over the edges of it. */}
      <Frame
        layout={layout}
        plate={collection.sharedWith ? `WITH ${collection.sharedWith.toUpperCase()}` : home ? 'THE MENU' : 'THE BOARD'}
        onBack={leaveBy(actions.back)}
        onAdd={add}
        onFlip={flip}
      />
      <View style={{ position: 'absolute', left: slate.x, top: slate.y, width: slate.w, height: slate.h, overflow: 'hidden', backgroundColor: colour.slate }}>
        <Slate layout={layout} scroll={scroll} />
        <View style={StyleSheet.absoluteFill}>
          {twoLines ? <View>{header}</View> : null}
          <View style={styles.columns}>
            {twoLines && !empty ? courses : null}
            <Animated.FlatList
              ref={list}
              data={mainRows}
              keyExtractor={(row) => row.key}
              renderItem={({ item: row }) => (
                <Row
                  row={row}
                  layout={mainPart}
                  word={word}
                  fresh={row.kind === 'cooked' && row.item.id === freshId}
                  twoLines={twoLines}
                  onOpen={openItem}
                  onFlip={actions.flip}
                  onAdd={add}
                />
              )}
              getItemLayout={(_, index) => ({ index, offset: tops[index] ?? 0, length: (tops[index + 1] ?? 0) - (tops[index] ?? 0) })}
              initialNumToRender={10}
              maxToRenderPerBatch={12}
              windowSize={5}
              onScroll={spread ? undefined : onScroll}
              scrollEventThrottle={16}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: clear }}
              ListHeaderComponent={twoLines ? undefined : header}
            />
            {spread?.low && !empty ? courses : null}
          </View>
        </View>
        <Tooth layout={layout} scroll={scroll} />
      </View>
      <Ledge layout={layout} eraserAway={eraserAway} bell={empty ? null : bell} />
      {empty ? null : (
        <PoolStrip
          layout={layout}
          // Said in fewer words where the bigger ones would not go in.
          shorter={`New ${home ? 'dishes' : 'ones'}|Old ones too`.split('|')}
          options={allDone ? ['Old favourites only'] : stats.done === 0 ? [`New ${home ? 'dishes' : 'ones'} only`] : [`New ${home ? 'dishes' : 'ones'}`, 'Old favourites too']}
          chosen={favourites ? 1 : 0}
          onChoose={(index) => setFavourites(index === 1)}
        />
      )}
    </View>
  );
}

/** Where each row begins, and where the last one ends. */
function topsOf(rows: MenuRow[], from: number, layout: BoardLayout, twoLines: boolean): number[] {
  const edges = [from];
  for (const row of rows) edges.push(edges[edges.length - 1] + rowHeight(row, layout, twoLines));
  return edges;
}

const styles = StyleSheet.create({
  columns: { flex: 1, flexDirection: 'row' },
  wall: { flex: 1, backgroundColor: colour.oak, overflow: 'hidden' },
  closed: { alignItems: 'center', justifyContent: 'center' },
});
