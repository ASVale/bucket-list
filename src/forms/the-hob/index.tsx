import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, StyleSheet, View, type ViewInstance } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { easierFilters, type ItemView, type PickPool } from '@/core';
import { opens } from '@/ui/a11y/useModal';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import { Big, type Answer, type Show } from './Big';
import { Carry, LID_MS, tripTakes, type Spot, type Trip } from './Carry';
import { columnsOf, DishRow, PLATE } from './DishRow';
import { boardSheet, sillSheet, worktopSheet } from './draw/room';
import { IronRow } from './Iron';
import { TURN_MS } from './Knob';
import { Laid, type Wait } from './Laid';
import { Cupboard, Larder, stopOf } from './Larder';
import { answerRoom, layoutHob } from './layout';
import { Matchbox } from './Matchbox';
import { C } from './palette';
import { PlateRow } from './PlateRow';
import { doneRows, placeRows, toDoRows, type HobRow } from './rows';
import { TapeButton } from './Tape';
import { useKitchen } from './useKitchen';
import { useReached } from './useReached';
import { Shelf, Wall } from './Wall';
import { askedFor, TIMES, wordsOn } from './wording';
import { Letter } from './Words';

/**
 * Everything to cook, down one long hob. The top of the list is on the lit
 * ring, the next three wait on the others, and the rest stand on boards below
 * in the order they are meant: one dish, one line, one clean plate to tick it
 * with. What has been cooked is on its plate in the rack.
 */
export default function TheHob(props: ListFormProps) {
  const { collection, items, todo, done, actions } = props;
  const { width, height, fontScale } = useStageDimensions();
  const insets = useSafeAreaInsets();
  const kitchen = useKitchen(props);
  const { tabs, filter, setFilter, canSort, asking, larder, sifted, queue, restIds, choices, next, still, nameOf, clear } = kitchen;
  const { pick } = queue;
  const words = useMemo(() => wordsOn(collection), [collection]);
  const layout = useMemo(
    () => layoutHob(width, height, { top: insets.top, bottom: insets.bottom }, fontScale, canSort),
    [width, height, insets.top, insets.bottom, fontScale, canSort],
  );
  const { wide, flat, side, list, hob, grow } = layout;
  const onTodo = tabs.tab === 'todo';

  const [cupboard, setCupboard] = useState(false);
  const [asked, setAsked] = useState<string | null>(null);
  const [struck, setStruck] = useState(0);
  const gas = useSharedValue(1);
  const root = useRef<ViewInstance>(null);
  const ring = useRef<ViewInstance>(null);
  const page = useRef<FlatList<HobRow>>(null);
  const { waitAt, onScroll } = useReached(`${collection.id}-${tabs.tab}`, list.h);
  const toTop = useCallback(() => page.current?.scrollToOffset({ offset: 0, animated: !still }), [still]);

  // ---- Ticking: the lid off, a helping on a plate, and the plate up to the rack.
  const [serving, setServing] = useState<string | null>(null);
  const [trip, setTrip] = useState<Trip | null>(null);
  const due = useRef<{ id: string; timers: ReturnType<typeof setTimeout>[] } | null>(null);
  const tick = useRef(actions.tick);
  useEffect(() => {
    tick.current = actions.tick;
  });
  /** Whatever is on its way counts as done, whether or not it has been seen to arrive. */
  const settle = useCallback(() => {
    const one = due.current;
    if (!one) return;
    due.current = null;
    one.timers.forEach(clearTimeout);
    setServing(null);
    setTrip(null);
    tick.current(one.id);
  }, []);
  useEffect(() => () => due.current?.timers.forEach(clearTimeout), []);

  const serve = useCallback((item: ItemView, from: ViewInstance | null, fromRing: boolean) => {
    if (due.current) return;
    setAsked(null);
    setServing(item.id);
    const wait = fromRing ? TURN_MS + 80 : LID_MS;
    const takes = still ? 300 : tripTakes(wait);
    due.current = { id: item.id, timers: [setTimeout(settle, takes)] };
    if (still) return;
    due.current.timers.push(setTimeout(haptic.thud, wait + 380));
    const at = columnsOf(layout);
    const { signs } = layout.wall;
    const { big } = layout;
    root.current?.measureInWindow((rx, ry) => {
      from?.measureInWindow((x, y) => {
        if (due.current?.id !== item.id || !Number.isFinite(x + y + rx + ry)) return;
        const [ox, oy] = [x - rx, y - ry];
        const pan: Spot = fromRing
          ? { x: ox + big.pan.x, y: oy + big.pan.y, size: big.pan.size }
          : { x: ox + at.pan, y: oy + layout.row / 2, size: layout.pan };
        const plate: Spot = fromRing
          ? { x: big.tall ? pan.x : ox + big.words.x + big.words.w * 0.42, y: big.tall ? oy + layout.hob.h - 84 : oy + layout.hob.h * 0.56, size: 78 }
          : { x: ox + at.plate, y: oy + layout.row / 2, size: PLATE };
        setTrip({ item, pan, plate, wait, to: { x: signs.x + signs.w * 0.75, y: signs.y + signs.h / 2 } });
      });
    });
  }, [layout, settle, still]);
  const serveRow = useCallback((item: ItemView, from: ViewInstance | null) => serve(item, from, false), [serve]);
  const serveBig = useCallback((item: ItemView) => serve(item, ring.current, true), [serve]);

  // ---- Choosing.
  const putNext = useCallback((id: string) => {
    haptic.thud();
    setAsked(null);
    actions.makeNext(id);
    toTop();
  }, [actions, toTop]);
  const pool: PickPool = onTodo && todo.length > 0 ? 'todo' : 'done';
  const outOf = pool === 'todo' ? choices : sifted.done.fits;
  const strike = () => {
    settle();
    haptic.slam();
    setAsked(null);
    setStruck((count) => count + 1);
    toTop();
    queue.startPick(pool);
  };
  const turnOver = () => {
    settle();
    actions.flip();
  };
  const onAnswer = ({ act }: Answer) => {
    if (typeof act === 'object') return setFilter(act.ask);
    switch (act) {
      case 'accept':
        haptic.thud();
        queue.acceptPick();
        return;
      case 'again': return strike();
      case 'back': return queue.dismissPick();
      case 'open': return pick.phase === 'revealed' ? actions.openItem(pick.pick.id) : undefined;
      case 'together':
        queue.dismissPick();
        return actions.together?.();
      case 'add':
        settle();
        return actions.add();
      case 'clear': return clear();
    }
  };

  // ---- What is on the big ring.
  const { fits } = onTodo ? sifted.todo : sifted.done;
  const here = onTodo ? todo : done;
  const open = useCallback((item: ItemView) => actions.openItem(item.id), [actions]);
  const light = useCallback((item: ItemView) => putNext(item.id), [putNext]);
  const openRecipe = actions.openRecipe;
  const recipe = useMemo(() => (openRecipe ? (item: ItemView) => openRecipe(item.id) : undefined), [openRecipe]);

  let show: Show | null = null;
  let answers: Answer[] = [];
  const first = sifted.todo.fits[0];
  if (pick.phase === 'shuffling') {
    show = { kind: 'trying', title: pick.flash.title, at: pick.index, caption: words.striking };
  } else if (pick.phase === 'revealed') {
    const { pick: item } = pick;
    const old = item.status === 'done';
    show = { kind: 'dish', item, lit: true, how: 'picked', caption: old ? words.old : words.howAbout };
    answers = [
      old
        ? { words: words.seeAgain, label: `${words.seeAgain}: ${item.title}`, act: 'open', strong: true }
        : { words: words.accept, label: `${words.accept}: ${item.title}`, act: 'accept', strong: true },
      ...(outOf.length > 1 ? [{ words: words.again, act: 'again' } as const] : []),
      { words: words.putBack, act: 'back' },
      ...(actions.together && !old ? [{ words: words.together, act: 'together' } as const] : []),
    ];
  } else if (items.length === 0) {
    if (onTodo || wide) show = { kind: 'note', title: words.empty, text: words.emptyWhy };
    if (show) answers = [{ words: words.addFirst, act: 'add', strong: true }];
  } else if (asking && here.length > 0 && fits.length === 0) {
    show = { kind: 'note', title: words.nothingFits, text: `${askedFor(filter, nameOf)}: none of these.` };
    answers = [
      ...easierFilters(here, filter).slice(0, 3).map(({ drop, filter: easier, count }) => ({
        words: `${drop === 'time' ? 'Any time' : `No ${nameOf(drop.ingredient)}`}: ${count}`,
        label: `${drop === 'time' ? 'Allow any time' : `Do without ${nameOf(drop.ingredient)}`}: ${count} would fit`,
        act: { ask: easier },
        strong: true,
      })),
      { words: words.clear, label: 'Clear the filters', act: 'clear' },
    ];
  } else if (todo.length === 0) {
    if (onTodo || wide) {
      show = { kind: 'note', title: words.closed, text: words.closedWhy };
      answers = [{ words: words.addAnother, act: 'add' }];
    }
  } else if (first && (onTodo || wide)) {
    const top = first.id === next?.id;
    show = { kind: 'dish', item: first, lit: top, how: top ? 'next' : 'first', caption: top ? words.tonight : words.first };
  } else if (wide) {
    show = { kind: 'note', title: words.nothingFits, text: `Nothing ${words.todo} fits.` };
  }

  // ---- The page.
  const inList = !wide && show !== null;
  const held = show?.kind === 'dish' ? show.item.id : null;
  const rows = useMemo(() => {
    if (!onTodo) {
      return doneRows({
        big: inList, fits: sifted.done.fits, unknown: sifted.done.unknown, asked: asking, total: done.length, columns: layout.rack.columns, words,
      });
    }
    // With the matches out, the one that was on the big ring goes back to its line.
    const upcoming = sifted.todo.fits.filter(({ id }) => id !== held);
    return toDoRows({
      big: inList, upcoming, unknown: sifted.todo.unknown, rest: restIds, asked: asking ? { fits: sifted.todo.fits.length } : null, total: todo.length, words,
    });
  }, [onTodo, inList, sifted, asking, done.length, todo.length, layout.rack.columns, words, held, restIds]);
  const many = answers.length;
  const offsets = useMemo(() => placeRows(rows, layout, many), [rows, layout, many]);

  const bigOne = show ? (
    <View ref={ring} collapsable={false}>
      <Big
        layout={layout} words={words} show={show} answers={answers} onAnswer={onAnswer} gas={gas} serving={serving !== null && serving === held}
        closed={wide} onServe={serveBig} onOpen={open} onRecipe={recipe} onLight={light}
      />
    </View>
  ) : null;

  const at = columnsOf(layout);
  const line = (row: HobRow, h: number, wait: Wait) => {
    switch (row.kind) {
      case 'big':
        return <View style={{ height: h, paddingTop: 14 }}>{bigOne}</View>;
      case 'caption':
        return (
          <View style={[{ height: h, justifyContent: 'center' }, wide && styles.top]}>
            <IronRow w={list.w} h={h} top={wide} />
            <Letter as="sign" size={13 * grow} caps track={9} colour={C.ironSoft} style={{ marginLeft: 15 }}>{words.nextOn}</Letter>
            <Letter as="sign" size={12 * grow} caps track={6} colour={C.hot} align="center" numberOfLines={1} style={{ position: 'absolute', left: at.plate + 32 - 72 * grow, width: 72 * grow }}>{words.asked}</Letter>
          </View>
        );
      case 'dish':
        return (
          <DishRow
            item={row.item} rank={row.rank} on={row.on} quiet={row.quiet} which={row.which} layout={layout} words={words}
            serving={serving === row.item.id} asked={asked === row.item.id} wait={wait}
            onServe={serveRow} onOpen={actions.openItem} onAsk={setAsked} onNext={putNext}
          />
        );
      case 'spare': {
        const gap = Math.min(64, (list.w - 20) / 5);
        const rings = Array.from({ length: row.free }, (_, i) => ({ x: at.pan + i * gap, y: h / 2, r: layout.pan / 2 - 1 }));
        return (
          <View style={{ height: h, justifyContent: 'center' }}>
            <IronRow w={list.w} h={h} rings={rings} from={68} />
            <Letter as="small" size={14.5 * grow} colour={C.ironSoft} align="right" style={{ marginRight: 18 }}>{words.freeRings(row.free)}</Letter>
          </View>
        );
      }
      case 'sill':
        return <View style={{ height: h }}><SheetImage sheet={sillSheet(list.w)} /></View>;
      case 'head':
        return (
          <View style={{ height: h, justifyContent: 'center' }}>
            {onTodo ? <Laid sheet={boardSheet(list.w, h, row.which)} w={list.w} wait={wait} /> : null}
            <View style={{ flexDirection: row.note && row.note.length > 5 ? 'column' : 'row', gap: 7, marginLeft: 16 }}>
              <Letter as="title" accessibilityRole="header" size={18 * grow} colour={C.boardInk}>{row.text}</Letter>
              {row.note ? <Letter as="small" size={14 * grow} colour={C.boardSoft} style={{ marginTop: row.note.length > 5 ? -6 : 4 }}>{row.note}</Letter> : null}
            </View>
          </View>
        );
      case 'plates':
        return <PlateRow items={row.items} first={row.first} layout={layout} words={words} wait={wait} onOpen={actions.openItem} />;
      case 'end':
        return (
          <View style={{ height: h, alignItems: 'center', paddingTop: 14 }}>
            <Letter as="pen" size={18 * grow} colour={C.boardInk} align="center">{row.text}</Letter>
            {row.add ? <TapeButton w={Math.round(200 * (1 + (grow - 1) * 0.6))} words={words.addAnother} size={17} tilt={-1.2} wait={wait} onPress={actions.add} style={{ marginTop: 4 }} /> : null}
          </View>
        );
    }
  };

  const chosen = filter.ingredients.map(nameOf);
  const extra = answerRoom(layout, many);
  const shift = wide && !(flat && !canSort) ? extra : 0;
  const listAt = flat || !wide ? list : { ...list, y: list.y + shift, h: list.h - shift };
  const larderAt = layout.larder && flat ? { ...layout.larder, y: layout.larder.y + shift, h: layout.larder.h - shift } : layout.larder;
  const note = pick.phase !== 'idle' ? ''
    : outOf.length === 0 ? 'nothing to choose from'
      : asking ? `choosing from ${outOf.length} of ${here.length}` : '';

  return (
    <View ref={root} collapsable={false} style={styles.page}>
      {/* First, with the glow: two small ones, so that waking the graphics card is not all charged to the big pan. */}
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: layout.wall.h - 4 }}><Laid sheet={worktopSheet(width)} h={height - layout.wall.h} first /></View>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, width, height: layout.wall.h, zIndex: 1 }}>
        <Wall layout={layout} collection={collection} tabs={tabs} onTab={(id) => { settle(); tabs.setTab(id); }} onBack={() => { settle(); actions.back(); }} onAdd={() => { settle(); actions.add(); }} onFlip={turnOver} />
        {canSort && !wide ? (
          <Shelf
            layout={layout}
            stop={stopOf(filter)}
            time={TIMES[stopOf(filter)].tag}
            any={chosen.length === 0}
            jars={chosen.length === 0 ? words.anything : chosen.length === 1 ? chosen[0] : `${chosen[0]} +${chosen.length - 1}`}
            jar={filter.ingredients[0] ?? 'rice'}
            asking={asking}
            onTime={(event) => { opens(event); haptic.tap(); setCupboard(true); }}
            onJars={(event) => { opens(event); haptic.tap(); setCupboard(true); }}
            onClear={() => { haptic.tap(); clear(); }}
          />
        ) : null}
      </View>
      <FlatList
        key={`${collection.id}-${tabs.tab}`}
        ref={page}
        data={rows}
        extraData={[layout, show, serving, asked, many, waitAt]}
        keyExtractor={({ key }) => key}
        renderItem={({ item, index }) => line(item, offsets[index]?.length ?? 0, waitAt(offsets[index]?.offset ?? 0))}
        onScroll={onScroll}
        // Where the matches have the whole worktop, how to tick is under the list.
        ListFooterComponent={width < 350 && grow > 1 && onTodo ? <Letter as="small" size={13 * grow} colour={C.boardInk} align="center">{words.howToTick}</Letter> : undefined}
        scrollEventThrottle={32}
        getItemLayout={(_, index) => ({ index, ...(offsets[index] ?? { length: 0, offset: 0 }) })}
        initialNumToRender={9}
        maxToRenderPerBatch={5}
        windowSize={7}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: wide ? 0 : side, paddingTop: wide && onTodo ? 16 : 0, paddingBottom: 18 }}
        style={{ position: 'absolute', left: wide ? listAt.x : 0, top: listAt.y, width: wide ? listAt.w : width, height: listAt.h }}
      />
      {wide && bigOne ? <View style={{ position: 'absolute', left: hob.x, top: hob.y }}>{bigOne}</View> : null}
      {larderAt ? (
        <View style={{ position: 'absolute', left: larderAt.x, top: larderAt.y }}>
          <Larder w={larderAt.w} h={larderAt.h} items={here} larder={larder} filter={filter} onChange={setFilter} />
        </View>
      ) : null}
      <Matchbox
        layout={layout} words={pool === 'done' && done.length > 0 ? words.pick.again : words.pick.full} how={words.howToTick} label={words.strikeLabel(pool === 'done')}
        note={note} striking={struck} busy={pick.phase === 'shuffling'} disabled={outOf.length === 0 || pick.phase === 'shuffling'} onStrike={strike}
      />
      {trip ? <View pointerEvents="none" style={styles.over}><Carry key={trip.item.id} {...trip} /></View> : null}
      {cupboard && canSort && !wide ? (
        <View style={styles.over}><Cupboard
          width={width} height={height} bottom={insets.bottom} items={here} larder={larder} filter={filter} onChange={setFilter}
          showing={fits.length} thing={{ one: words.thing, many: words.things }} onClose={() => setCupboard(false)}
        /></View>
      ) : null}
    </View>
  );
}

/** On the web a box that only hides can still be scrolled sideways, by whatever takes the focus. */
const SHUT = Platform.OS === 'web' ? ('clip' as 'hidden') : 'hidden';
const styles = StyleSheet.create({
  top: { borderTopLeftRadius: 13, borderTopRightRadius: 13, overflow: 'hidden', paddingTop: 4 },
  over: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 2 },
  page: { flex: 1, backgroundColor: '#C8AB7B', overflow: SHUT },
});
