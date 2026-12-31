import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, {
  Easing,
  interpolate,
  LinearTransition,
  useAnimatedRef,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { ItemId } from '@/core';

import type { ListFormProps } from '../contract';
import { roundNoun } from '../plain/wording';
import { haptic } from '../shared/haptics';
import { pickWords } from '../shared/pickWords';
import { wordsFor } from '../words';
import { BareBag } from './BareBag';
import { fringePath } from './biro';
import { Heading } from './Heading';
import { ItemRow } from './ItemRow';
import type { PadLayout } from './layout';
import { Paper } from './Paper';
import { HeadingRow, LotRow, WriteRow, type Field } from './Lines';
import { shiftAt, type PageLine } from './page';
import { colour } from './palette';
import { AskSlip, Strip, type StripWords } from './Strip';
import { usePad } from './usePad';

const RIP_MS = 360;
const FALL_MS = 620;
const NOBODY: Readonly<Record<ItemId, string>> = {};
const GLIDE = LinearTransition.duration(260).easing(Easing.bezier(0.3, 0, 0.2, 1));

/**
 * On the web, one row's insides cannot move anything outside it. Said out loud,
 * a row that comes in or goes does not have the whole list laid out again.
 */
const ALONE = Platform.OS === 'web' ? ({ contain: 'layout style' } as object) : undefined;

export interface SheetProps extends ListFormProps {
  layout: PadLayout;
  /** What is left to strike, or what has been struck. */
  tab: 'todo' | 'done';
  /** Torn off: it rips along the perforation, falls away and says when it has gone. */
  leaving: boolean;
  /** Goes up by one when the pencil is taken: put the point on the next empty line. */
  writing: number;
  /** This page was turned to because the pencil was taken. */
  toWrite?: boolean;
  /** From the page of struck things to the list itself. */
  onList: () => void;
  /** An aisle asked for from the note on the door; `at` goes up with each asking. */
  turnTo?: { aisle: string; at: number } | null;
  onTear: () => void;
  onGone: () => void;
}

/** Paper with nothing on it but what the printer put there. */
export const BareSheet = memo(function BareSheet({ layout }: { layout: PadLayout }) {
  const { pad, bind, margin, pen, head, foot } = layout;
  const first = bind + head;
  const count = Math.floor((pad.h - first - foot) / pen.line);
  return (
    <View style={[StyleSheet.absoluteFill, styles.untouchable]}>
      <Paper w={pad.w} h={pad.h - bind} y={bind} />
      {Array.from({ length: count }, (_, at) => (
        <View key={at} pointerEvents="none" style={[styles.rule, { top: first + (at + 1) * pen.line - 1 }]} />
      ))}
      <View pointerEvents="none" style={[styles.margin, { left: margin, top: first, bottom: foot }]} />
    </View>
  );
});

export const Sheet = memo(function Sheet(props: SheetProps) {
  const { layout, tab, leaving, writing, toWrite, turnTo, onList, onTear, onGone, collection, stats, actions, checklist } = props;
  const { pad, bind, head, foot, margin, pen } = layout;
  const { wording } = collection;
  const still = useReducedMotion();
  const rounds = checklist?.rounds;
  const round = roundNoun(collection.title);

  // ---- scrolling ----

  const scroll = useAnimatedRef<Animated.FlatList<PageLine>>();
  const scrollTo = useCallback((y: number, animated: boolean) => scroll.current?.scrollToOffset({ offset: Math.max(0, y), animated }), [scroll]);
  const y = useRef(0);
  const scrolledAt = useRef(0);
  const isScrolling = useCallback(() => Date.now() - scrolledAt.current < 450, []);
  const view = pad.h - bind - head - foot;
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    y.current = event.nativeEvent.contentOffset.y;
    scrolledAt.current = Date.now();
  };

  const sheet = usePad(props, tab, pen, isScrolling);
  const { page, tidied, tidy, tidyings, settling, lookOf, strike, unstrike, flush } = sheet;

  // Tidying: what is on screen glides together, unless lines above it are
  // going too, when the page is moved to match and nothing seems to happen.
  const [glide, setGlide] = useState(false);
  const jump = useRef(0);
  useEffect(() => {
    if (tidyings === 0) return;
    jump.current = shiftAt(page, tidied(), y.current);
    setGlide(jump.current === 0 && !still);
    tidy();
    // Runs once for each tidying, with the page as it was at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tidyings]);
  useLayoutEffect(() => {
    if (jump.current === 0 || settling) return;
    scrollTo(y.current + jump.current, false);
    jump.current = 0;
  }, [page, settling, scrollTo]);

  // The last thing struck: on a small phone the lines above can push "That's
  // the lot" under the strip, and that is the line worth seeing.
  const lot = page.lines.find((line) => line.kind === 'lot');
  const lotFoot = useRef(0);
  useEffect(() => {
    lotFoot.current = lot ? lot.y + lot.h : 0;
  });
  const finished = Boolean(lot) && !settling;
  useEffect(() => {
    if (!finished) return;
    const timer = setTimeout(() => {
      const to = lotFoot.current - view;
      if (to > y.current) scrollTo(to, !still);
    }, 80);
    return () => clearTimeout(timer);
  }, [finished, view, scrollTo, still]);

  useEffect(() => {
    const line = turnTo ? page.lines.find((one) => one.kind === 'heading' && one.aisle === turnTo.aisle) : undefined;
    // A page just turned to has to be laid out first.
    if (line) setTimeout(() => scrollTo(line.y, !still), 60);
    // Once for each asking, not whenever the page changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnTo]);

  // ---- writing ----

  const field = useRef<Field>(null);
  const [draft, setDraft] = useState('');
  const [focused, setFocused] = useState(false);
  const keyboard = useKeyboardHeight();
  const under = focused ? Math.max(0, keyboard - (layout.height - pad.y - pad.h) - foot) : 0;
  const toFoot = useCallback(() => {
    // After the line has moved down for what was just written.
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 60);
  }, [scroll]);
  const taken = useRef(toWrite ? writing - 1 : writing);
  useEffect(() => {
    if (taken.current === writing) return;
    taken.current = writing;
    toFoot();
    field.current?.focus();
  }, [writing, toFoot]);
  useEffect(() => {
    if (under > 0) toFoot();
  }, [under, toFoot]);
  const add = () => {
    if (!draft.trim()) {
      field.current?.blur();
      return;
    }
    checklist?.addItem(draft);
    haptic.tap();
    setDraft('');
    toFoot();
  };

  // ---- one for a list that is not a checklist ----

  const [picked, setPicked] = useState<ItemId | null>(null);
  const pickOne = () => {
    const item = actions.pick(tab);
    setPicked(item?.id ?? null);
    haptic.thud();
    const line = page.lines.find((one) => one.key === `i:${item?.id}`);
    if (line) scrollTo(line.y - view * 0.4, !still);
  };

  // ---- the strip and the tear ----

  const lift = useSharedValue(0);
  const rip = useSharedValue(0);
  const fall = useSharedValue(0);
  const [armed, setArmed] = useState(false);
  const [asking, setAsking] = useState(false);
  const canTear = Boolean(rounds) && stats.done > 0 && !leaving;
  const tear = () => {
    flush();
    setAsking(false);
    Keyboard.dismiss();
    onTear();
  };
  const pulling = useRef(false);
  const pulledAt = useRef(0);
  const onPull = () => {
    setArmed(false);
    // Dates that would go with the ticks are only mentioned on the slip.
    if (rounds && rounds.loses.length > 0) {
      lift.set(withSpring(0, { damping: 15, stiffness: 190 }));
      setAsking(true);
      return;
    }
    tear();
  };

  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });
  useEffect(() => {
    if (!leaving) return;
    if (still) {
      fall.set(withTiming(1, { duration: 200 }));
      const timer = setTimeout(() => gone.current(), 220);
      return () => clearTimeout(timer);
    }
    lift.set(withTiming(0.3, { duration: RIP_MS }));
    rip.set(withTiming(1, { duration: RIP_MS, easing: Easing.bezier(0.55, 0.05, 0.7, 0.6) }));
    fall.set(withDelay(RIP_MS, withTiming(1, { duration: FALL_MS, easing: Easing.bezier(0.45, 0.02, 0.85, 0.6) })));
    const timers = [0, 1, 2, 3, 4, 5, 6].map((at) => setTimeout(haptic.step, 30 + at * 45));
    timers.push(setTimeout(haptic.slam, RIP_MS));
    timers.push(setTimeout(() => gone.current(), RIP_MS + FALL_MS + 40));
    return () => timers.forEach(clearTimeout);
  }, [leaving, still, lift, rip, fall]);

  // The hand has the bottom right corner: the sheet swings on its last hole at
  // the top left while the gap runs across, then drops, turning.
  const swinging = useAnimatedStyle(() => {
    if (still) return { opacity: 1 - fall.value };
    return {
      transform: [
        { translateX: -10 * rip.value - 46 * fall.value + Math.sin(fall.value * Math.PI) * 26 },
        { translateY: 7 * rip.value + fall.value * (layout.height * 1.12) },
        { rotate: `${rip.value * 5.5 + fall.value * 17}deg` },
      ],
    };
  });
  const lifting = useAnimatedStyle(() => ({
    transform: [{ perspective: 3400 }, { rotateX: `${lift.value * 60}deg` }],
  }));
  const below = useAnimatedStyle(() => ({ opacity: Math.min(1, lift.value * 1.6) * (1 - fall.value) }));
  const sheen = useAnimatedStyle(() => ({ opacity: interpolate(lift.value, [0, 1], [0, 0.24]) }));

  const left = stats.todo;
  const { home, noun } = wordsFor(collection, 'fridge-pad');
  const usuals = home ? 'your usuals are pencilled in' : 'it is all pencilled in again';
  const words: StripWords = !rounds
    ? collection.kind === 'checklist'
      ? { title: `Tear off: new ${round}`, note: usuals }
      : { title: pickWords(collection).full, label: pickWords(collection).spoken, note: tab === 'todo' ? `any one still ${wording.todo}` : `any one ${wording.done}` }
    : stats.done > 0
      ? { title: `Tear off: new ${round}`, note: left > 0 && armed ? `${left} not ${wording.done}: flagged on the next` : usuals }
      : stats.total === 0
        ? { title: 'A new pad', note: home ? `write what you need for the ${round}` : `write the first ${noun} on it` }
        : rounds.completed > 0
          ? { title: 'A fresh sheet', note: home ? 'your usuals, pencilled in' : 'all pencilled in again' }
          : { title: `Ready for the ${round}`, note: 'tap to strike, hold for details' };
  const quiet = rounds ? stats.done === 0 : collection.kind !== 'checklist' && page.lines.length === 0;
  const onStrip = () => {
    // On the web, letting go of a pull is also a click.
    if (leaving || pulling.current || Date.now() - pulledAt.current < 400) return;
    haptic.tap();
    if (rounds) setAsking(true);
    else if (collection.kind === 'checklist') actions.flip();
    else pickOne();
  };

  const tickedBy = checklist?.tickedBy ?? NOBODY;
  const writes = tab === 'todo';
  // The line to write on, or the note that nothing is struck: part of the foot, so always there.
  const last = writes ? pen.line * (stats.total === 0 ? 2 : 1) : page.lines.length === 0 ? pen.line * 7 : 0;
  const blanks = Math.max(1, Math.ceil((view - page.height - last) / pen.line));

  const draw = (line: PageLine) => {
    switch (line.kind) {
      case 'heading':
        return <HeadingRow line={line} tab={tab} layout={layout} wording={wording} />;
      case 'item':
        return (
          <>
            {picked === line.item.id ? <Highlight layout={layout} width={Math.max(...line.widths)} /> : null}
            <ItemRow
              line={line}
              layout={layout}
              wording={wording}
              look={lookOf(line.item)}
              by={tickedBy[line.item.id]}
              onStrike={strike}
              onUnstrike={unstrike}
              onOpen={actions.openItem}
            />
          </>
        );
      case 'lot':
        return <LotRow total={line.total} layout={layout} wording={wording} />;
    }
  };
  const ending = (
    <Animated.View layout={glide ? GLIDE : undefined} style={{ paddingBottom: under }}>
      <Ruling lines={Math.round(last / pen.line) + blanks} height={pen.line} />
      <View style={{ height: last + blanks * pen.line }}>
        {writes ? (
          <WriteRow
            field={field}
            value={draft}
            empty={stats.total === 0}
            layout={layout}
            noun={wording.noun}
            onChange={setDraft}
            onAdd={add}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onElsewhere={checklist ? undefined : actions.add}
          />
        ) : page.lines.length === 0 ? <BareBag layout={layout} empty={stats.total === 0} onBack={onList} /> : null}
      </View>
    </Animated.View>
  );

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, { transformOrigin: `0px ${bind}px` }, swinging, leaving && styles.untouchable]}
      aria-hidden={leaving}
      accessibilityElementsHidden={leaving}
      importantForAccessibility={leaving ? 'no-hide-descendants' : 'auto'}>
      <Animated.View pointerEvents="none" style={[styles.under, { top: bind, width: pad.w, height: pad.h - bind }, below]} />
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: `${pad.w / 2}px ${bind}px` }, lifting]}>
        {leaving ? (
          <Svg width={pad.w} height={9} style={{ position: 'absolute', left: 0, top: bind - 7 }}>
            <Path d={fringePath(pad.w, 8, (rounds?.completed ?? 0) + 6, true)} fill="#F3EFE2" />
          </Svg>
        ) : null}
        <BareSheet layout={{ ...layout, head: pad.h }} />
        <Heading layout={layout} tab={tab} collection={collection} stats={stats} />
        <View style={{ position: 'absolute', left: 0, top: bind + head, width: pad.w, height: view, overflow: 'hidden' }}>
          <Animated.FlatList
            ref={scroll}
            data={page.lines}
            keyExtractor={(line) => line.key}
            getItemLayout={(_, index) => ({ index, offset: page.lines[index]?.y ?? page.height, length: page.lines[index]?.h ?? 0 })}
            renderItem={({ item: line }) => (
              <View style={[{ width: pad.w, height: line.h }, ALONE]}>
                <Ruling lines={Math.round(line.h / pen.line)} height={pen.line} />
                {draw(line)}
              </View>
            )}
            itemLayoutAnimation={glide ? GLIDE : undefined}
            initialNumToRender={Math.ceil(view / pen.line) + 2}
            maxToRenderPerBatch={4}
            updateCellsBatchingPeriod={16}
            windowSize={5}
            ListFooterComponent={ending}
            onScroll={onScroll}
            scrollEventThrottle={32}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          />
        </View>
        <View pointerEvents="none" style={[styles.margin, { left: margin, top: bind + head, height: view }]} />
        <Strip
          words={words}
          layout={layout}
          lift={lift}
          canPull={canTear}
          disabled={quiet}
          armed={armed}
          onArmed={setArmed}
          onPulling={(now) => {
            // A press that never became a pull ends here too, and must still count.
            if (pulling.current) pulledAt.current = Date.now();
            pulling.current = now;
          }}
          onPress={onStrip}
          onTear={onPull}
        />
        {asking && rounds ? (
          <AskSlip
            question={`Tear it off for a new ${round}?`}
            consequence={consequenceOf(stats.done, left, wording.done, rounds.loses)}
            yes="Tear it off"
            layout={layout}
            onYes={tear}
            onNo={() => setAsking(false)}
          />
        ) : null}
        <Animated.View pointerEvents="none" style={[styles.sheen, { top: bind }, sheen]} />
      </Animated.View>
    </Animated.View>
  );
});

/** The printed ruling, under what is written on it. */
function Ruling({ lines, height }: { lines: number; height: number }) {
  return Array.from({ length: lines }, (_, at) => (
    <View key={at} pointerEvents="none" style={[styles.rule, { top: (at + 1) * height - 1 }]} />
  ));
}

function consequenceOf(done: number, left: number, got: string, loses: readonly string[]): string {
  return [
    `${done === 1 ? 'The one strike goes' : `All ${done} strikes go`} and everything is pencilled in again.`,
    left > 0 ? `${left} not ${got} will be flagged.` : '',
    loses.length > 0 ? `The ${loses.join(' and ')} on this sheet ${loses.length > 1 || loses[0] === 'due dates' ? 'go' : 'goes'} too.` : '',
  ].filter(Boolean).join(' ');
}

/** A stroke of highlighter over the one that was picked. */
function Highlight({ layout, width }: { layout: PadLayout; width: number }) {
  const { pen, text } = layout;
  const across = useSharedValue(0);
  useEffect(() => {
    across.set(withDelay(260, withTiming(1, { duration: 340, easing: Easing.out(Easing.quad) })));
  }, [across]);
  const stroke = useAnimatedStyle(() => ({ width: (width + 16) * across.value }));
  return <Animated.View style={[styles.highlight, { left: text - 8, top: pen.line * 0.25, height: pen.line * 0.62 }, stroke]} />;
}

function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const up = Keyboard.addListener('keyboardDidShow', (event) => setHeight(event.endCoordinates.height));
    const down = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      up.remove();
      down.remove();
    };
  }, []);
  return height;
}

const styles = StyleSheet.create({
  untouchable: { pointerEvents: 'none' },
  rule: { position: 'absolute', left: 0, right: 0, height: 1.1, backgroundColor: colour.rule },
  margin: { position: 'absolute', width: 1.3, backgroundColor: '#E59A8F' },
  under: { position: 'absolute', left: 0, backgroundColor: 'rgba(58,46,22,0.2)', boxShadow: '0px 10px 26px rgba(40,32,14,0.35)' },
  sheen: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#6E5B34' },
  highlight: { position: 'absolute', backgroundColor: colour.marker, borderRadius: 4, borderTopRightRadius: 10, transform: [{ rotate: '-0.8deg' }] },
});
