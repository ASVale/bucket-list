import IconDice5 from '@tabler/icons-react-native/IconDice5';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewInstance } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { hasShortlist, type ItemId, type ItemView } from '@/core';
import { grown, PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';
import { font } from '@/theme/fonts';

import type { ListFormProps } from '../contract';
import { useGrown } from '../engines/useGrown';
import { ChromeButton } from '../shared/ChromeButton';
import { haptic } from '../shared/haptics';
import { PullOut, usePullOut, type PullFrom } from '../shared/PullOut';
import { SheetImage } from '../shared/SheetImage';
import { paintAhead } from '../shared/sheets';
import { useFormTab, type FormTab } from '../shared/tabs';
import { oneOf } from '../words';
import { whenStill } from '../shared/turns';
import { CabinetContext, type Cabinet } from './cabinet';
import { Deck } from './Deck';
import { glassSheet, hubSheet, packsSheet, shellSheet } from './draw/cassette';
import { useFaces } from './draw/faces';
import { backSheet, boardSheet, KEY_DEEP, lightSheet } from './draw/furniture';
import { faceHeight } from './draw/size';
import { plasticVeil } from './draw/veil';
import { Dymo, dymoGrown } from './Dymo';
import { Front } from './Front';
import { Key } from './Key';
import { lookOf, minutesOf } from './look';
import { measure, type Metrics } from './metrics';
import type { Move } from './Moving';
import { info } from './info';
import { ShelfNote } from './Notes';
import { C } from './palette';
import { Pile, type PileHandle } from './Pile';
import { rowsOf } from './rows';
import { SleevedSpine, TapeSpine } from './Spine';
import { Telly } from './Telly';
import { said, tapeWords } from './wording';

/** The hand goes down the pile, back up, and stops. */
const DOWN = 620;
const BACK = 560;
/** Longer than any move takes: what was started is finished, even if its row has been scrolled away. */
const AT_MOST = 2400;

/**
 * Hand-labelled video tapes in the cabinet under the telly. What is next is in
 * the machine, the rest are in a pile with their spines out, and what has been
 * seen is on the other shelf in card sleeves. Press one to pull it out.
 */
export default function TapeShelf(props: ListFormProps) {
  const { collection, items, shortlist, rest, done, todo, next, stats, actions, views } = props;
  const { width, height, fontScale } = useStageDimensions();
  const larger = grown(fontScale, PAINTED);
  const { top, bottom } = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const faces = useFaces();
  const tabs = useFormTab(props);
  const setTab = useRef(tabs.setTab);
  useEffect(() => {
    setTab.current = tabs.setTab;
  });

  const { title, sharedWith } = collection;
  const { noun, done: doneWord, todo: todoWord } = collection.wording;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only its name and words are read
  const words = useMemo(() => tapeWords(collection), [title, sharedWith, noun, doneWord, todoWord]);
  const others = useMemo(() => (views ?? []).filter((view) => view.id !== 'list'), [views]);
  const m = useMemo(() => measure(width, height, { top, bottom }, others.length, larger), [width, height, top, bottom, others.length, larger]);
  const cabinet = useMemo<Cabinet>(() => ({ faces, words, reduced, row: m.row }), [faces, words, reduced, m.row]);

  const onTodo = tabs.tab === 'todo';
  const nextId = next?.id;
  const rows = useMemo(
    () => (onTodo
      ? rowsOf(shortlist.filter(({ id }) => id !== nextId), rest.filter(({ id }) => id !== nextId), m.columns, `${words.elsewhere}, ${rest.length}`)
      : rowsOf(done, [], m.columns, '')),
    [onTodo, shortlist, rest, done, nextId, m.columns, words],
  );

  // ---- pulling one out ---------------------------------------------------------
  const pull = usePullOut(items);
  const latest = useRef(pull);
  useEffect(() => {
    latest.current = pull;
  }, [pull]);
  const out = pull.item?.id ?? null;
  const [dipped, setDipped] = useState<ItemId | null>(null);
  const nodes = useRef(new Map<ItemId, ViewInstance>());
  const held = useCallback((id: ItemId, node: ViewInstance | null) => {
    if (node) nodes.current.set(id, node);
    else nodes.current.delete(id);
  }, []);
  const inMachine = useRef<ViewInstance | null>(null);
  const holdMachine = useCallback((node: ViewInstance | null) => {
    inMachine.current = node;
  }, []);
  const busy = useRef(false);
  const onPull = useCallback((item: ItemView, from: unknown, tilt = 0) => {
    if (busy.current) return;
    setDipped(null);
    latest.current.take(item.id, from as PullFrom, { tilt });
  }, []);

  // Not a part of opening, but there before the first tape is pulled out: once all is still, the
  // reels, then the plastic of every tape there is. One to a turn, and none while a finger is down.
  const { width: frontW } = m.front;
  const ahead = useMemo(() => {
    if (!faces) return [];
    const looks = items.map((item) => lookOf(item, words.shared));
    const shells = [...new Set(looks.map((look) => look.shell))];
    const lengths = [...new Set(looks.map(minutesOf))];
    return [
      packsSheet(frontW, 0), hubSheet(frontW),
      ...shells.map((kind) => shellSheet(frontW, kind, faces)),
      plasticVeil(frontW, faceHeight(frontW)),
      ...lengths.map((minutes) => glassSheet(frontW, minutes, faces)),
    ];
  }, [faces, frontW, items, words]);
  const idle = useRef<((wait: number) => void) | null>(null);
  useEffect(() => {
    let callOff: (() => void) | undefined;
    let letGo: (() => void) | undefined;
    const stop = () => {
      callOff?.();
      letGo?.();
      letGo = undefined;
    };
    const begin = (wait: number) => {
      stop();
      callOff = whenStill(() => {
        letGo = paintAhead(ahead);
      }, wait);
    };
    idle.current = begin;
    begin(700);
    return stop;
  }, [ahead]);
  /** Asked of every touch before anything answers it, and never takes it. Longer than a tape takes to come out. */
  const onTouch = useCallback(() => {
    idle.current?.(1600);
    return false;
  }, []);

  // ---- from one shelf to the other ----------------------------------------------
  const [move, setMove] = useState<Move | null>(null);
  const moving = useRef<Move | null>(null);
  const act = useRef(actions);
  useEffect(() => {
    act.current = actions;
  }, [actions]);
  const late = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finish = useCallback(() => {
    const now = moving.current;
    if (!now) return;
    moving.current = null;
    if (late.current) clearTimeout(late.current);
    if (now.way === 'sleeve') act.current.tick(now.id);
    else act.current.untick(now.id);
    setMove(null);
  }, []);
  const start = useCallback((one: Move) => {
    if (moving.current) finish();
    moving.current = one;
    setMove(one);
    late.current = setTimeout(finish, AT_MOST);
  }, [finish]);
  useEffect(() => finish, [finish]);
  const onSnap = useCallback((item: ItemView) => {
    if (!moving.current) start({ id: item.id, way: 'sleeve', snapped: false });
  }, [start]);

  // ---- lucky dip -----------------------------------------------------------------
  const pile = useRef<PileHandle>(null);
  const [looking, setLooking] = useState(false);
  const [riffled, setRiffled] = useState(false);
  const at = useSharedValue(0);
  const grip = useSharedValue(0);
  const hand = useMemo(() => ({ at, grip }), [at, grip]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (then: () => void, ms: number) => void timers.current.push(setTimeout(then, ms));

  const dip = () => {
    if (busy.current || moving.current) return;
    const item = actions.pick(todo.length > 0 ? 'todo' : 'done');
    if (!item) return;
    timers.current = [];
    busy.current = true;
    setLooking(true);
    setRiffled(true);
    setTab.current(item.status);
    const machine = item.id === nextId;
    const take = (tries = 0) => {
      const node = machine ? inMachine.current : nodes.current.get(item.id);
      if (!node && tries < 10) return later(() => take(tries + 1), 50);
      busy.current = false;
      setLooking(false);
      setDipped(item.id);
      grip.set(withTiming(0, { duration: 260 }));
      haptic.thud();
      latest.current.take(item.id, node, { tilt: machine ? 0 : lookOf(item, words.shared).tilt });
    };
    // The other shelf may only just have been turned to.
    later(() => {
      const seen = pile.current?.show(item.id, reduced) ?? null;
      if (reduced || (!seen && rows.length < 2)) return take();
      const from = seen?.first ?? 0;
      const to = seen?.last ?? Math.min(rows.length - 1, Math.floor(m.pile.h / m.row) - 1);
      at.set(from - 1);
      grip.set(withTiming(1, { duration: 120 }));
      at.set(withSequence(
        withTiming(to + 0.4, { duration: DOWN, easing: Easing.inOut(Easing.quad) }),
        // Into the machine itself, if that is where it is: up off the top of the pile.
        withTiming(seen?.row ?? from - 1.5, { duration: BACK, easing: Easing.out(Easing.cubic) }),
      ));
      for (let ms = 60; ms < DOWN + BACK * 0.8; ms += 80 + ms * 0.03) later(haptic.step, ms);
      later(take, DOWN + BACK + 170);
    }, 60);
  };

  // ---- the front of the one that is out --------------------------------------------
  const front = (item: ItemView, { width: w, height: h, putBack }: { width: number; height: number; putBack(after?: () => void): void }) => {
    const is = item.id === dipped;
    const quiet = item.status === 'todo' && rest.some(({ id }) => id === item.id);
    return (
      <Front
        collection={collection}
        item={item}
        width={w}
        height={h}
        going={pull.layer.pulled?.going != null}
        inMachine={item.id === nextId}
        quiet={quiet}
        dipped={is}
        actions={{
          onTick: () => putBack(() => start({ id: item.id, way: 'sleeve', snapped: true })),
          onUntick: () => putBack(() => start({ id: item.id, way: 'bare', snapped: true })),
          onNext: () => putBack(() => actions.makeNext(item.id)),
          onOpen: () => actions.openItem(item.id),
          onAgain: is ? () => putBack(dip) : undefined,
          onTogether: is && actions.together ? () => putBack(() => actions.together?.()) : undefined,
          onPile: item.status === 'todo' && hasShortlist(collection) && item.id !== nextId
            ? () => putBack(() => (item.shortlisted ? actions.unshortlist(item.id) : actions.shortlist(item.id)))
            : undefined,
        }}
      />
    );
  };
  const edge = (item: ItemView) =>
    item.status === 'done' ? <SleevedSpine item={item} width={m.tape} /> : <TapeSpine item={item} width={m.tape} quiet={rest.some(({ id }) => id === item.id) && item.id !== nextId} />;

  const rowMove = move && move.way === (onTodo ? 'sleeve' : 'bare') && move.id !== nextId ? move : null;
  return (
    <CabinetContext.Provider value={cabinet}>
      <View style={styles.cabinet} onStartShouldSetResponderCapture={onTouch} onMoveShouldSetResponderCapture={onTouch}>
        <Furniture m={m} />
        <Header m={m} title={title} onBack={actions.back} onAdd={actions.add} onFlip={actions.flip} />
        {m.telly && m.screen ? <Telly box={m.telly} screen={m.screen} next={next} todo={stats.todo} done={stats.done} looking={looking} /> : null}

        {/* Over the pile, which slides away under them; but read before it. */}
        <View style={{ position: 'absolute', zIndex: 1, left: m.shelf.x, top: m.shelf.y, width: m.shelf.w, height: m.shelf.h }}>
          <SheetImage sheet={boardSheet(m.shelf.w, m.shelf.h, 'shelf')} />
          <View {...tabs.listProps} style={styles.tabs}>
            {[tabs.todo, tabs.done].map((one) => <TabLabel key={one.id} one={one} width={m.shelf.w / 2} />)}
          </View>
        </View>

        {rows.length > 0 ? (
          <Pile
            key={tabs.tab}
            ref={pile}
            m={m}
            rows={rows}
            sleeved={!onTodo}
            move={rowMove}
            out={out}
            hand={riffled ? hand : null}
            onPull={onPull}
            onGone={finish}
            held={held}
          />
        ) : (
          <Nothing m={m} props={props} onTodo={onTodo} showDone={() => tabs.setTab('done')} />
        )}

        {/* All of this lies over the shelf, as well as the pile. */}
        <View pointerEvents="box-none" style={styles.over}>
          <Deck m={m} next={next} move={move && move.id === nextId ? move : null} out={out !== null && out === nextId} views={m.views.many ? others : []} onPull={onPull} onSnap={onSnap} onGone={finish} held={holdMachine} />
          {m.cupboard && m.cupboard.many > 0 ? (
            <Cupboard m={m} title={onTodo ? words.lately : words.waiting} items={(onTodo ? done : todo.filter(({ id }) => id !== nextId)).slice(0, m.cupboard.many)} out={out} onPull={onPull} />
          ) : null}

          <View style={{ position: 'absolute', left: m.foot.x, top: m.foot.y, width: m.foot.w, height: m.foot.h }}>
            <SheetImage sheet={boardSheet(m.foot.w, m.foot.h, 'foot')} />
            <View style={{ position: 'absolute', left: m.key.x, top: m.key.y }}>
              <Key
                w={m.key.w}
                h={m.key.h}
                metal="steel"
                size={17}
                icon={IconDice5}
                words={todo.length > 0 || items.length === 0 ? words.pick.full : words.pick.again}
                label={todo.length > 0 || items.length === 0 ? words.pick.spoken : words.pick.again}
                disabled={looking || items.length === 0}
                onPress={dip}
              />
            </View>
            {onTodo ? (
              <Text maxFontSizeMultiplier={PAINTED} numberOfLines={2} style={[styles.howTo, { top: m.key.y + Math.max(44, m.key.h + KEY_DEEP), left: m.key.x, width: m.key.w }]}>{info.howToTick}</Text>
            ) : null}
          </View>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}><SheetImage sheet={lightSheet(m.width, m.height)} /></View>

          <PullOut pull={pull} label={(item) => item.title} size={m.front} turn="over" shade={false} dim="rgba(12,6,2,0.76)" edge={edge} front={front} />
        </View>
      </View>
    </CabinetContext.Provider>
  );
}

/** The cabinet itself: its back, its sides, and the boards that nothing is stuck to. */
function Furniture({ m }: { m: Metrics }) {
  const { width, height, post, floor } = m;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <SheetImage sheet={backSheet(width, height)} />
      {[0, width - m.side + 2].map((x) => (
        <View key={x} style={{ position: 'absolute', left: x, top: 0 }}><SheetImage sheet={boardSheet(m.side - 2, height, 'side', true)} /></View>
      ))}
      {post ? <View style={{ position: 'absolute', left: post.x, top: 0 }}><SheetImage sheet={boardSheet(post.w, post.h, 'post', true)} /></View> : null}
      {floor ? <View style={{ position: 'absolute', left: floor.x, top: floor.y }}><SheetImage sheet={boardSheet(floor.w, floor.h, 'floor')} /></View> : null}
      {m.telly ? (
        // The board the machine stands on; the telly stands on the machine.
        <View style={{ position: 'absolute', left: 0, top: m.deck.y + m.deck.h + 4 }}>
          {m.cupboard ? <SheetImage sheet={boardSheet(m.cupboard.w, 32, 'cupboard')} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function Header({ m, title, onBack, onAdd, onFlip }: { m: Metrics; title: string; onBack(): void; onAdd(): void; onFlip(): void }) {
  const { head } = m;
  // Lying down, over the telly: the upright is where the middle is.
  const right = m.post ? head.x + head.w - m.post.x : 0;
  const room = head.w - right - 140;
  const long = title.length > 20;
  const lines = long ? 2 : 1;
  const size = dymoGrown(title, long || room < 170 ? 10.5 : 14, room, lines, useGrown());
  return (
    <View style={[styles.head, { left: head.x, top: head.y, width: head.w, height: head.h }]}>
      <ChromeButton kind="back" color="#F6E9D0" background="rgba(20,10,4,0.62)" onPress={onBack} />
      <View accessible accessibilityRole="header" accessibilityLabel={title} style={[styles.title, { paddingRight: right > 0 ? Math.max(0, right - 86) : 0 }]}>
        <Dymo text={title} colour={C.dymoRed} size={size} room={room} lines={lines} tilt={-1.1} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        <ChromeButton kind="add" color="#F6E9D0" background="rgba(20,10,4,0.62)" onPress={onAdd} />
        <ChromeButton kind="flip" color="#F6E9D0" background="rgba(20,10,4,0.62)" onPress={onFlip} />
      </View>
    </View>
  );
}

/** One of the two labels on the edge of the shelf. The one that is showing is the fresh one, with an arrow to its pile. */
function TabLabel({ one, width }: { one: FormTab; width: number }) {
  const { selected, count, label, id } = one;
  const was = useRef(count);
  const jump = useSharedValue(0);
  useEffect(() => {
    // Something has just been put on this shelf.
    if (count > was.current) jump.set(withSequence(withTiming(1, { duration: 110 }), withSpring(0, { damping: 9, stiffness: 260 })));
    was.current = count;
  }, [count, jump]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 + jump.value * 0.09 }] }));
  const { onPress, ...own } = one.props;
  const text = `${label} ${count}`;
  const size = dymoGrown(text, selected ? 12.5 : 11, width - 14, 1, useGrown());
  return (
    <Pressable
      {...own}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={[styles.tab, { width }]}>
      <Animated.View style={[styles.stuck, style]}>
        <Dymo text={text} colour={selected ? (id === 'todo' ? C.dymoBlack : C.dymoGreen) : C.dymoBrown} size={size} room={width - 14} tilt={id === 'todo' ? -0.7 : 0.8} />
        <View style={{ opacity: selected ? 1 : 0 }}>
          <Svg width={20} height={9}><Path d="M1 1.2Q10 .2 19 1.2L11.4 8.2Q10 9 8.6 8.2Z" fill="#FFF3D6" stroke="#3A1D0B" strokeWidth={0.7} /></Svg>
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** Under the machine, on an iPad lying down: the last few of whatever the big pile is not showing. */
function Cupboard({ m, title, items, out, onPull }: { m: Metrics; title: string; items: ItemView[]; out: ItemId | null; onPull(item: ItemView, from: unknown, tilt: number): void }) {
  const { cupboard } = m;
  const words = useMemo(() => title, [title]);
  const larger = useGrown();
  if (!cupboard) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: cupboard.x, top: cupboard.y, width: cupboard.w, height: cupboard.h, justifyContent: 'flex-end' }}>
      <View style={styles.cupboard}><Dymo text={words} colour={C.dymoBrown} size={9.5 * larger} room={cupboard.w - 40} tilt={0.4} /></View>
      {items.map((item) => <CupboardTape key={item.id} item={item} m={m} out={out === item.id} onPull={onPull} />)}
    </View>
  );
}

function CupboardTape({ item, m, out, onPull }: { item: ItemView; m: Metrics; out: boolean; onPull(item: ItemView, from: unknown, tilt: number): void }) {
  const cabinet = useMemo(() => lookOf(item, false), [item]);
  return (
    <CabinetContext.Consumer>
      {(inside) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${inside ? said(item, inside.words) : item.title}. Pull it out`}
          onPress={(event) => onPull(item, event, cabinet.tilt)}
          style={{ width: m.tape, height: m.row, marginLeft: ((m.cupboard?.w ?? 0) - m.tape) / 2 + cabinet.dx * 14, opacity: out ? 0 : 1, transform: [{ rotate: `${cabinet.tilt}deg` }] }}>
          {item.status === 'done' ? <SleevedSpine item={item} width={m.tape} /> : <TapeSpine item={item} width={m.tape} />}
        </Pressable>
      )}
    </CabinetContext.Consumer>
  );
}

/** What is on the shelf when there is nothing on it. */
function Nothing({ m, props, onTodo, showDone }: { m: Metrics; props: ListFormProps; onTodo: boolean; showDone(): void }) {
  const { collection, stats, next, actions } = props;
  const words = tapeWords(collection);
  if (stats.total === 0) {
    return <ShelfNote box={m.pile} head="No tapes yet" body={`Write down the first ${words.noun}. It gets a label of its own.`} action={{ words: `Add ${oneOf(words.noun)}`, onPress: actions.add }} />;
  }
  if (!onTodo) return <ShelfNote box={m.pile} head="All still bare" body="Snap the tab off a tape and it goes in a sleeve, on this shelf." />;
  if (next) return <ShelfNote box={m.pile} head="That’s the last one" body="It’s in the machine. There’s nothing under it." />;
  return (
    <ShelfNote
      box={m.pile}
      head="That’s the lot"
      body={stats.total === 1 ? `Just the one, and it’s ${words.done}.` : `All ${stats.total} ${words.done}, and every one in its sleeve.`}
      action={{ words: 'Look at the sleeves', onPress: showDone }}
    />
  );
}

const styles = StyleSheet.create({
  cabinet: { flex: 1, backgroundColor: '#2A190E', overflow: 'hidden' },
  over: { ...StyleSheet.absoluteFill, zIndex: 1 },
  head: { position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1, alignItems: 'center' },
  tabs: { flexDirection: 'row', flex: 1 },
  tab: { height: '100%', alignItems: 'center', justifyContent: 'center' },
  stuck: { alignItems: 'center', gap: 4, paddingTop: 5 },
  cupboard: { position: 'absolute', left: 18, top: 7 },
  howTo: { position: 'absolute', fontFamily: font.archivo.medium, fontSize: 12.5, lineHeight: 14, color: '#FFF3D6', textAlign: 'center' },
});
