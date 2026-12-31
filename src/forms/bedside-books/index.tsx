import { startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type ViewInstance } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import type { ItemId, ItemView } from '@/core';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { haptic } from '../shared/haptics';
import { PullOut, usePullOut, type PullOutFront } from '../shared/PullOut';
import { useFormTab } from '../shared/tabs';
import { Bookcase } from './Bookcase';
import { Lettering } from './covers/Lettering';
import { Flight, type Journey } from './Flight';
import { Front, type FrontActions } from './Front';
import { info } from './info';
import { Ledge } from './Ledge';
import { LightsOut } from './LightsOut';
import { layPile, lying, measure, standing, thickness, type Metrics } from './metrics';
import { C } from './palette';
import { Pile, type ListHandle } from './Pile';
import { Cord, TAG } from './room/Cord';
import { Hand } from './room/Hand';
import { Heading } from './room/Heading';
import { Brow, Light, Wall } from './room/Room';
import { Drawers, Table } from './room/Table';
import { Lamp } from './room/Things';
import { Scrubber } from './Scrubber';
import { fillShelves, shelfHeight, sink, type ShelfRow } from './shelves';
import { Spine, Upright } from './Spine';
import { setType } from './typeset';
import { useLuckyDip } from './useLuckyDip';
import { bedWords, type BedWords } from './wording';

/** From this many it is quicker to take hold of the bookmark than to keep pushing. */
const LONG = 30;
/** The room turns to the shelf while the book is in the air. */
const TURN_MS = 260;

/**
 * Books as what they are: a pile by the bed, under the lamp, and a case of the
 * ones that have been read. Press any of them and it is taken out to show its
 * cover; slide the top one off the pile once it is finished; pull the lamp's
 * cord to have the dark choose.
 */
export default function BedsideBooks(props: ListFormProps) {
  const { collection, items, todo, done, next, actions, views } = props;
  const { width, height, fontScale } = useStageDimensions();
  const larger = grown(fontScale, PAINTED);
  const { top, bottom } = useSafeAreaInsets();
  const m = useMemo(() => measure(width, height, { top, bottom }, larger), [width, height, top, bottom, larger]);
  const reduced = useReducedMotion();
  const tabs = useFormTab(props);
  const { tab, setTab } = tabs;
  const pull = usePullOut(items);
  const { title, sharedWith, wording } = collection;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const words = useMemo(() => bedWords(collection), [title, sharedWith, wording.noun, wording.done, wording.todo]);

  // ---- where everything is ---------------------------------------------------
  const pile = useMemo(() => layPile(todo, m), [todo, m]);
  const high = pile.tops[pile.tops.length - 1];
  const room = m.height - m.listTop;
  const pileHead = Math.max(m.head, room - high - m.table);
  const [journey, setJourney] = useState<Journey | null>(null);
  const [stamp, setStamp] = useState('');
  const flying = journey?.item;
  /** With its place already made for the one that is on its way. */
  const shelved = useMemo(
    () => (flying && flying.status === 'todo' && !done.some(({ id }) => id === flying.id) ? [{ ...flying, doneAt: stamp }, ...done] : done),
    [flying, stamp, done],
  );
  const plinth = 18 + Math.round(56 * m.grown) + Math.max(m.bottom, 10);
  const shelfHead = m.head + 14;
  const rows = useMemo(() => {
    const full = fillShelves(shelved, m);
    // A case goes down to the floor, books or no books.
    const least = Math.ceil((room - shelfHead - plinth) / shelfHeight(m));
    const bare: ShelfRow[] = [];
    for (let at = full.length; at < Math.max(1, least); at++) {
      bare.push({ id: `bare-${at}`, years: [], books: [], spare: { x: 26 + (at % 3) * m.shelf.width * 0.24, width: 90, seed: 11 + at * 7 } });
    }
    return bare.length > 0 ? [...full, ...bare] : full;
  }, [shelved, m, room, shelfHead, plinth]);

  const [nodes] = useState(() => new Map<ItemId, ViewInstance>());
  const pileList = useRef<ListHandle>(null);
  const shelfList = useRef<ListHandle>(null);
  const offset = useRef(0);
  const progress = useSharedValue(0);
  const long = tab === 'todo' ? pileHead + high + m.table : shelfHead + rows.length * shelfHeight(m) + plinth;
  const most = Math.max(1, long - room);
  const onScroll = useCallback(
    (y: number) => {
      offset.current = y;
      progress.set(Math.min(1, Math.max(0, y / most)));
    },
    [most, progress],
  );
  const showTab = useCallback(
    (to: 'todo' | 'done') => {
      offset.current = 0;
      progress.set(0);
      setTab(to);
    },
    // `setTab` is made afresh each time and always does the same.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [progress, collection.id],
  );

  /** Where a book is, in the form's own points, whether or not it is drawn. */
  const placeOf = useCallback(
    (id: ItemId) => {
      const at = todo.findIndex((one) => one.id === id);
      if (at >= 0) {
        const { x, length, thick, tilt } = pile.books[at];
        return { in: 'todo' as const, x, y: pileHead + pile.tops[at], width: length, height: thick, tilt };
      }
      for (const [row, { books }] of rows.entries()) {
        const one = books.find(({ item }) => item.id === id);
        if (one) return { in: 'done' as const, x: m.shelf.x + one.x, y: shelfHead + row * shelfHeight(m) + m.shelf.flag + m.shelf.tall - one.height - sink(one), width: one.width, height: one.height, tilt: one.tilt };
      }
      return null;
    },
    [todo, pile, pileHead, rows, m, shelfHead],
  );

  /** The covers on the ledge come up a moment after the pile, so that the list opens at once. */
  const [ledged, setLedged] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => startTransition(() => setLedged(true)));
    return () => cancelAnimationFrame(frame);
  }, []);

  // ---- the room turning from one to the other --------------------------------
  const here = useSharedValue(1);
  const before = useRef(tab);
  useLayoutEffect(() => {
    if (before.current === tab) return;
    before.current = tab;
    here.set(0);
    here.set(withTiming(1, { duration: reduced ? 160 : 300, easing: Easing.out(Easing.cubic) }));
  }, [tab, here, reduced]);
  const from = tab === 'done' ? 1 : -1;
  const turn = useAnimatedStyle(() => ({ opacity: here.value, transform: [{ translateX: reduced ? 0 : (1 - here.value) * 46 * from }] }));

  // ---- one more on the pile, or to the top of it -----------------------------
  const about = useSharedValue<ItemId>('');
  const slid = useSharedValue(0);
  const drop = useSharedValue(0);
  const nudge = useMemo(() => ({ id: about, out: slid, drop }), [about, slid, drop]);
  const [arriving, setArriving] = useState<{ id: ItemId } | null>(null);
  const shown = useRef<object | null>(null);
  const arrived = arriving ? todo.findIndex(({ id }) => id === arriving.id) : -1;
  useEffect(() => {
    if (!arriving || shown.current === arriving || arrived < 0 || tab !== 'todo') return;
    shown.current = arriving;
    pileList.current?.toOffset(arrived === 0 ? 0 : pileHead + pile.tops[arrived] - room / 2, !reduced);
    if (!reduced) {
      slid.set(0);
      about.set(arriving.id);
      drop.set(1);
      drop.set(withTiming(0, { duration: 420, easing: Easing.bounce }));
    }
    haptic.thud();
    // Once for each arrival, when it is in the list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arriving, arrived, tab]);

  // ---- finishing one ---------------------------------------------------------
  const { tick } = actions;
  const later = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => later.current.forEach(clearTimeout), []);
  const finish = useCallback(
    (id: ItemId, slidBy = 0) => {
      const item = todo.find((one) => one.id === id);
      const spot = placeOf(id);
      if (journey || !item || spot?.in !== 'todo') return;
      const now = new Date().toISOString();
      if (reduced) {
        showTab('done');
        tick(id);
        return;
      }
      haptic.tap();
      // It goes to the front of the first shelf: worked out as the shelves will be once it is there.
      const [first] = fillShelves([{ ...item, doneAt: now }, ...done], m);
      const one = first.books[0];
      setStamp(now);
      setJourney({
        item,
        from: { x: spot.x + spot.width / 2 + slidBy, y: m.listTop + spot.y - offset.current + spot.height / 2, length: spot.width, thick: spot.height, tilt: spot.tilt },
        to: { x: m.shelf.x + one.x, y: m.listTop + shelfHead + m.shelf.flag + m.shelf.tall - one.height - sink(one), height: one.height },
      });
      later.current.push(setTimeout(() => showTab('done'), TURN_MS));
    },
    [journey, todo, placeOf, reduced, showTab, tick, done, m, shelfHead],
  );
  const flyingId = flying?.id;
  const onHome = useCallback(() => {
    if (!flyingId) return;
    haptic.thud();
    tick(flyingId);
    later.current.push(setTimeout(() => setJourney(null), 60));
  }, [flyingId, tick]);

  // ---- taking one out --------------------------------------------------------
  const { take, putBack } = pull;
  const [dipped, setDipped] = useState(false);
  const takeOut = useCallback(
    (id: ItemId, chosen = false) => {
      const spot = placeOf(id);
      setDipped(chosen);
      const node = nodes.get(id);
      take(id, node ?? (spot ? { x: spot.x, y: m.listTop + spot.y - offset.current, width: spot.width, height: spot.height } : null), { tilt: spot?.tilt ?? 0 });
    },
    [placeOf, nodes, take, m],
  );
  const onTake = useCallback((id: ItemId) => takeOut(id), [takeOut]);

  // ---- lights out ------------------------------------------------------------
  const again = tab === 'done' || todo.length === 0;
  const dip = useLuckyDip({
    m, reduced, placeOf, about, slid,
    scrollTo: (y) => {
      const to = Math.min(most, Math.max(0, y - room * 0.42));
      (tab === 'todo' ? pileList : shelfList).current?.toOffset(to);
      return to;
    },
    onFound: (id) => takeOut(id, true),
  });
  const { pick } = actions;
  const draw = () => {
    if (dip.on || journey) return;
    const item = pick(again ? 'done' : 'todo');
    if (!item) return;
    // With the pile gone, it is the shelf that is looked along.
    if (again && tab === 'todo') {
      showTab('done');
      later.current.push(setTimeout(() => dip.find(item.id, 'done'), 340));
    } else dip.find(item.id, tab);
  };
  const drawAgain = useRef(draw);
  useEffect(() => {
    drawAgain.current = draw;
  });

  const front: FrontActions = {
    finish: (id) => putBack(() => finish(id)),
    makeNext: (id) => {
      const wasRead = items.find((one) => one.id === id)?.status === 'done';
      putBack(() => {
        // Read before: it goes back on the pile first, and then to the top of it.
        if (wasRead) actions.untick(id);
        actions.makeNext(id);
        if (tab !== 'todo') showTab('todo');
        setArriving({ id });
      });
    },
    undo: (id) => putBack(() => {
      actions.untick(id);
      showTab('todo');
      setArriving({ id });
    }),
    open: (id) => actions.openItem(id),
    dip: () => putBack(() => drawAgain.current()),
    together: actions.together && (() => putBack(() => actions.together?.())),
  };

  const outId = flyingId ?? pull.item?.id ?? null;
  const size = useMemo(() => {
    const wide = Math.min(m.wide ? 400 : 344, m.width - 40);
    return { width: wide, height: Math.min(wide * 1.64, m.height - m.top - m.bottom - 40) };
  }, [m]);

  // ---- what scrolls with the lists -------------------------------------------
  const cord = items.length > 0 ? (
    <Cord m={m} text={again ? words.pick.again : words.pick.full} label={again ? words.pick.again : words.pick.spoken} disabled={again && done.length === 0} onPull={draw} />
  ) : null;
  const beside = m.lamp.x + 92 * m.lamp.scale - 22 + TAG.w * m.grown;
  const best = done.reduce<ItemView | null>((top, one) => ((one.score ?? 0) > (top?.score ?? 0) ? one : top), null);
  const links = m.wide ? [] : (views ?? []);
  const listProps = { m, outId, nudge, nodes, onScroll };
  const wall = (m.ledge ? m.ledge.x : m.width) - beside - 8;

  return (
    <View style={styles.room}>
      <Heading m={m} title={title} tabs={tabs} onTab={showTab} onBack={actions.back} onAdd={actions.add} onFlip={actions.flip} />
      <Wall m={m} />
      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, turn]}>
        {tab === 'todo' ? (
          <Pile
            {...listProps}
            ref={pileList} items={todo} layout={pile} head={pileHead} nextLabel={next ? words.isNext : ''} onTake={onTake} onSlideOff={finish}
            header={
              <>
                {cord}
                {todo.length > 0 ? (
                  <Hand lines={info.howToTick} x={beside} y={pileHead - m.head + 14 * m.grown} height={m.head / m.grown - 26} width={wall} most={5} size={m.wide ? 23 : 20} tilt={-2} />
                ) : (
                  <Bare m={m} head={pileHead} words={words} any={items.length > 0} onWrite={actions.add} />
                )}
              </>
            }
            footer={
              <View style={{ marginLeft: Math.max(0, m.pile.x - 10) }}>
                <Table width={m.pile.width + 20} height={m.table} bottom={Math.max(m.bottom, 10)} plate={words.left(todo.length)} views={links} />
              </View>
            }
          />
        ) : (
          <Bookcase
            {...listProps}
            ref={shelfList} rows={rows} head={shelfHead} done={tabs.done.label} undated={words.undated} finished={words.finished} onTake={onTake}
            header={
              <>
                {cord}
                {done.length === 0 && !flying ? (
                  <Hand lines={`${words.noneYet.title}. ${words.noneYet.text}`} x={beside} y={14} width={m.width - beside - 12} height={70} />
                ) : best?.score ? (
                  <Hand lines={words.best(best)} x={beside} y={26} width={m.width - beside - 12} height={60} />
                ) : null}
              </>
            }
            footer={
              <View style={{ marginLeft: m.shelf.x, width: m.shelf.width, height: plinth, backgroundColor: C.oakDark, paddingTop: 6, paddingLeft: 10 }}>
                <Drawers width={m.shelf.width - 20} height={Math.round(56 * m.grown)} views={links} seed={53} />
              </View>
            }
          />
        )}
      </Animated.View>
      {m.ledge && ledged && tab === 'todo' ? <Ledge m={m} items={todo} words={words} outId={outId} onTake={onTake} /> : null}
      <Brow m={m} />
      <Light m={m} />
      <View pointerEvents="none" style={{ position: 'absolute', left: m.lamp.x, top: m.lamp.y }}><Lamp scale={m.lamp.scale} /></View>
      {/* As high as the heading, and after it, so over it. */}
      <View pointerEvents="box-none" style={styles.over}>
      {tabs.items.length > LONG ? (
        <Scrubber
          m={m} progress={progress} label={`Move through all ${tabs.items.length}`}
          whereAt={(share) => {
            const at = Math.min(tabs.items.length - 1, Math.floor(share * tabs.items.length));
            return { title: tabs.items[at].title, at: `${at + 1} of ${tabs.items.length}` };
          }}
          onSeek={(share) => (tab === 'todo' ? pileList : shelfList).current?.toOffset(share * most, false)}
        />
      ) : null}
      <LightsOut m={m} beam={dip.beam} upright={tab === 'done'} on={dip.on} onStop={dip.stop} />
      {journey ? <Flight key={journey.item.id} {...journey} onHome={onHome} /> : null}
      <PullOut
        pull={pull}
        label={(item) => item.title}
        size={size}
        turn={pull.item?.status === 'done' ? 'side' : 'stand'}
        corner={4}
        dim="rgba(6,9,11,0.74)"
        edge={(item) => <Edge item={item} m={m} />}
        front={(item, how: PullOutFront) => (
          <Front collection={collection} item={item} width={how.width} height={how.height} words={words} isNext={item.id === next?.id} dipped={dipped} actions={front} />
        )}
      />
      </View>
    </View>
  );
}

/** The very book that was in the pile, or on the shelf. */
function Edge({ item, m }: { item: ItemView; m: Metrics }) {
  if (item.status === 'done') return <Upright item={item} width={thickness(item, m.wide, m.grown)} height={standing(item, m)} worn />;
  const { length, thick } = lying(item, m);
  return <Spine item={item} length={length} thick={thick} />;
}

/** No pile: a word about why, and what to do about it. */
function Bare({ m, head, words, any, onWrite }: { m: Metrics; head: number; words: BedWords; any: boolean; onWrite(): void }) {
  const { title, text } = any ? words.clear : words.bare;
  const { grown: f } = m;
  const wide = Math.min(320 * f, m.pile.width - 20);
  const h = Math.round(50 * f);
  const x = m.pile.x + (m.pile.width - wide) / 2;
  const button = setType(words.bare.button, 'jostSemi', { width: wide - 52 * (f > 1 ? 1 : 0), height: 24 * f, lines: 1, max: 17 * f, min: 12, track: 0.02 });
  const w = button.width + 52;
  return (
    <View style={{ position: 'absolute', left: x, top: Math.max(m.head + 16, head - 236 * f), width: wide }}>
      <View accessible accessibilityLabel={`${title}. ${text}`} style={{ height: 112 * f }}>
        <Hand lines={title} x={0} y={0} width={wide} height={50} size={36} tilt={-2} />
        <Hand lines={text} x={0} y={48 * f} width={wide} size={24} tilt={-2} />
      </View>
      {any ? null : (
        <Pressable accessibilityRole="button" accessibilityLabel={words.bare.button} onPress={onWrite} style={({ pressed }) => ({ width: w, height: h, opacity: pressed ? 0.8 : 1 })}>
          <Svg width={w} height={h + 4} style={{ position: 'absolute' }}>
            <Path d={`M2 4L${w - 1} 6L${w} ${h + 1}L3 ${h + 2}Z`} fill="#050302" opacity={0.4} />
            <Path d={`M0 1.2L${w * 0.6} 0L${w - 1.4} 1.6L${w - 0.4} ${h - 3}L${w * 0.3} ${h - 1.6}L1.4 ${h - 2.4}Z`} fill={C.paper} />
          </Svg>
          <Lettering set={button} face="jostSemi" colour={C.print} x={26} y={(h - 2 - button.height) / 2} width={w - 52} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ room: { flex: 1, backgroundColor: C.wall, overflow: 'hidden' }, over: { ...StyleSheet.absoluteFill, zIndex: 1 } });
