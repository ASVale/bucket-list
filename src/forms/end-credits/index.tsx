import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, type ViewInstance } from 'react-native';
import Animated, { FadeIn, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hasShortlist, type ItemView } from '@/core';
import { PAINTED } from '@/ui/a11y/textScale';
import { useStageDimensions } from '@/ui/shell/stage';

import type { ListFormProps } from '../contract';
import { ChromeButton } from '../shared/ChromeButton';
import { Grain } from '../shared/Grain';
import { useHasArt } from '../shared/RealArt';
import { useFormTab } from '../shared/tabs';
import { Auditorium } from './Auditorium';
import { castLines, comingLines, GAP } from './bill';
import { FilmList, type CreditActions } from './Credit';
import { EndRoll } from './EndRoll';
import { BillFoot, CastFoot } from './Foot';
import { layoutCredits, type Box } from './layout';
import { C } from './palette';
import { Roll } from './Roll';
import { Sting, StingButton } from './Sting';
import { Tabs } from './Tabs';
import { fitCard, TitleCard } from './TitleCard';
import { face } from './type';
import { wordingFor } from './wording';

/** From this many, the roll has a strip down its edge to jump by. */
const LONG = 30;

/** Stands in where there is no film at the top. */
const NOTHING = { id: '', title: '' };

const placeOf = (view: ViewInstance | null) =>
  new Promise<Box | null>((done) => {
    if (!view) return done(null);
    view.measureInWindow((x, y, w, h) => done(w ? { x, y, w, h } : null));
  });

/**
 * A list as the credits of a film. First what is still to come: tonight's title
 * card and, under it, everything else in the order it is billed. Then the cast:
 * all that have been, billed by how they went down.
 */
export default function EndCredits(props: ListFormProps) {
  const { actions, collection, items, shortlist, rest, done, next, todo } = props;
  const room = useStageDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const tabs = useFormTab(props);
  const long = tabs.items.length > LONG;

  const { title, sharedWith, kind } = collection;
  const { noun, done: been, todo: due } = collection.wording;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- every line is handed these: not a new set for each tick
  const words = useMemo(() => wordingFor(collection), [title, sharedWith, noun, been, due]);
  const { width, height, column, fontScale } = room;
  const layout = useMemo(() => layoutCredits({ width, height, column }, { top, bottom }, fontScale, long), [width, height, column, top, bottom, fontScale, long]);
  const { screen, header, card, roll, dock, beside } = layout;

  const cardW = card?.w ?? layout.frame.w;
  const art = useHasArt(collection, next ?? NOTHING);
  const cardH = card?.h ?? fitCard(next, cardW, layout, words, art).height;
  const lines = useMemo(
    () => (tabs.tab === 'todo'
      ? comingLines(shortlist, rest, next, layout, words, { card: beside ? null : cardH + GAP, apart: hasShortlist({ kind }) })
      : castLines(done, layout, words)),
    [tabs.tab, shortlist, rest, next, done, layout, words, beside, cardH, kind],
  );

  // ---- it has ended -----------------------------------------------------------
  const root = useRef<ViewInstance>(null);
  const cast = useRef<ViewInstance>(null);
  const [ending, setEnding] = useState<{ item: ItemView; from: Box; to: Box } | null>(null);
  const busy = useRef(false);
  const landing = useSharedValue(0);
  const begin = useCallback(async (item: ItemView, view: ViewInstance | null) => {
    if (busy.current) return;
    busy.current = true;
    const [here, from, to] = await Promise.all([placeOf(root.current), placeOf(view), placeOf(cast.current)]);
    const middle = { x: screen.x + screen.w / 2 - 60, y: screen.y + screen.h / 2, w: 120, h: 24 };
    const inside = (box: Box | null) => (box && here ? { ...box, x: box.x - here.x, y: box.y - here.y } : middle);
    setEnding({ item, from: inside(from), to: inside(to) });
  }, [screen]);
  const landed = () => {
    if (!ending) return;
    setEnding(null);
    busy.current = false;
    if (!reduced) landing.set(withSequence(withTiming(1, { duration: 110 }), withTiming(0, { duration: 420 })));
    actions.tick(ending.item.id);
  };

  // ---- what a line can ask for ------------------------------------------------
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  }, [actions]);
  const [rewound, setRewound] = useState(0);
  /** How far down each roll was left, to come back to. */
  const [left, setLeft] = useState({ todo: 0, done: 0 });
  /** Give one top billing, and go back to the top to see it there. */
  const toTop = useCallback((item: ItemView) => {
    latest.current.makeNext(item.id);
    setLeft((was) => ({ ...was, todo: 0 }));
    setRewound((count) => count + 1);
  }, []);
  const on = useMemo<CreditActions>(() => ({
    open: (item) => latest.current.openItem(item.id),
    roll: (item, view) => void begin(item, view),
    top: toTop,
    shortlist: (item) => latest.current.shortlist(item.id),
    unshortlist: (item) => latest.current.unshortlist(item.id),
  }), [begin, toTop]);

  const [staying, setStaying] = useState(false);
  const leave = () => setStaying(false);

  const titleCard = (
    <TitleCard item={next} width={cardW} height={cardH} layout={layout} words={words} empty={items.length === 0} gone={ending?.item.id === next?.id && next !== null} onRoll={on.roll} onOpen={on.open} onAdd={actions.add} />
  );
  const { tab } = tabs;
  const covered = staying || ending !== null;

  return (
    <FilmList value={collection}>
    <View ref={root} collapsable={false} style={styles.room}>
      {layout.wide ? <Auditorium width={width} height={height} screen={screen} heads={sharedWith ? 2 : 1} /> : null}
      <View style={StyleSheet.absoluteFill} pointerEvents={covered ? 'none' : 'box-none'} aria-hidden={covered} importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}>
        <View style={[styles.header, { left: header.x, top: header.y, width: header.w, height: header.h }]}>
          <ChromeButton kind="back" color={C.lamp} onPress={actions.back} />
          <View style={styles.maker}>
            <Text accessibilityRole="header" numberOfLines={2} maxFontSizeMultiplier={PAINTED} style={[styles.title, layout.wide && styles.titleWide, !layout.wide && width < 380 && styles.titleSmall]}>{title}</Text>
            <Text maxFontSizeMultiplier={PAINTED} style={styles.presents}>{words.presents}</Text>
          </View>
          <ChromeButton kind="add" color={C.lamp} onPress={actions.add} />
          <ChromeButton kind="flip" color={C.lamp} onPress={actions.flip} />
        </View>
        {card ? <View style={[styles.placed, { left: card.x, top: card.y }]}>{titleCard}</View> : null}
        <Tabs tabs={tabs} box={layout.tabs} scale={layout.scale} landing={landing} target={cast} />
        <Animated.View key={`${collection.id}-${tab}-${rewound}`} entering={FadeIn.duration(reduced ? 100 : 260)} style={[styles.placed, { left: roll.x, top: roll.y }]}>
          <Roll
            lines={lines}
            by={tab === 'todo' ? 'letter' : 'year'}
            layout={layout}
            words={words}
            on={on}
            gone={ending?.item.id ?? null}
            strip={long}
            start={left[tab]}
            onLeave={(at) => setLeft((was) => ({ ...was, [tab]: at }))}
            card={<View style={{ marginLeft: layout.frame.x }}>{titleCard}</View>}
            foot={tab === 'todo'
              ? <BillFoot items={todo} layout={layout} words={words} onAdd={actions.add} />
              : <CastFoot items={done} layout={layout} words={words} title={title} />}
          />
        </Animated.View>
        <StingButton box={dock} words={words} scale={layout.scale} onPress={() => setStaying(true)} />
      </View>
      {/* The grain of the film, over lettering and all. */}
      <View style={[styles.screen, { left: screen.x, top: screen.y, width: screen.w, height: screen.h }]} pointerEvents="none"><Grain opacity={0.07} frequency={0.8} /></View>
      {staying ? (
        <Sting
          layout={layout}
          room={{ w: width, h: height }}
          words={words}
          items={todo}
          pick={actions.pick}
          onTake={(item) => {
            leave();
            tabs.setTab('todo');
            toTop(item);
          }}
          onOpen={(item) => {
            leave();
            actions.openItem(item.id);
          }}
          onAdd={() => {
            leave();
            actions.add();
          }}
          onVote={actions.together && (() => {
            leave();
            actions.together?.();
          })}
          onClose={leave}
        />
      ) : null}
      {ending ? <EndRoll key={ending.item.id} {...ending} screen={screen} scale={layout.scale} onLanded={landed} /> : null}
    </View>
    </FilmList>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, backgroundColor: C.screen, overflow: 'hidden' },
  screen: { position: 'absolute', overflow: 'hidden' },
  header: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  maker: { flex: 1, alignItems: 'center' },
  title: { fontFamily: face.role, fontSize: 15.5, lineHeight: 21, letterSpacing: 1.9, color: C.lamp, textAlign: 'center' },
  titleSmall: { fontSize: 13.5, lineHeight: 17, letterSpacing: 1.2 },
  titleWide: { fontSize: 19, lineHeight: 25 },
  presents: { fontFamily: face.aside, fontSize: 13.5, lineHeight: 17, color: C.dim },
  placed: { position: 'absolute' },
});
