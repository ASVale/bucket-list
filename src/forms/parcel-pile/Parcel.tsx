import { memo, useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type GestureResponderEvent, type ViewInstance } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { ItemId } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useGrown } from '../engines/useGrown';
import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import { boxSheet, boxTrims, curlSheet, flatSheet, glossSheet, gumSheet, stampSheet, wrapSheet } from './draw/parcel';
import { bowSheet, ribbonSheet } from './draw/present';
import { tagSheet } from './draw/cupboard';
import { fitHand } from './hand';
import { BOW_AT, FOLD_MS, RIBBON_MS, noAt, shakeAt, usePileMotion } from './motion';
import { C } from './palette';
import { NOBODY, STAMP, TUCK, groupOf, type BoxSpec } from './rows';
import { hashOf } from './seed';
import { Stretched } from './Stretched';
import { Written } from './Written';
import type { PileWords } from './wording';

/** The paper pulled this much of the way is let go to wrap the rest itself. */
const ENOUGH = 0.42;
/** As much of it as shows before it is drawn across: the first of the pull too, while the rest is painted. */
const EDGE_W = 100;

/** A length of paper for the widest parcel. */
export const paperFor = ({ paper, cut, sheet }: BoxSpec) => wrapSheet(paper, cut, sheet);

/**
 * A finger may scroll the shelves from the paper's edge. On the web the detector's own `touchAction` is
 * lost whenever the gesture is set again (Gesture Handler 3), so the gesture is told as well.
 */
const SCROLLS = Platform.OS === 'web' ? 'pan-y' : undefined;

export interface ParcelLook {
  box: BoxSpec;
  words: PileWords;
  /** Everything in the cupboard is socks. */
  hidden: boolean;
  first: boolean;
}

/** What is on its label, or what it says instead. */
export function decoyFor(id: ItemId, words: PileWords): string {
  return words.decoys[hashOf(id) % words.decoys.length];
}

/** The end of a parcel as it is in its pile. */
export const ParcelFace = memo(function ParcelFace({ box, words, hidden, first }: ParcelLook) {
  const { w, h, cut, kind, item, flat, paper } = box;
  const grown = useGrown();
  const name = hidden ? { lines: [decoyFor(item.id, words)], size: (flat ? 19 : 24) * grown } : box.name;
  const pencil = hidden ? '' : box.under;
  if (flat) {
    return (
      <>
        <Stretched sheet={flatSheet(cut, kind)} w={w} h={h} />
        <View style={[styles.words, { left: 14, height: h, paddingTop: 5, flexDirection: 'row', alignItems: 'center' }]}>
          <Written text={name} colour="#3B3522" seed={item.id} />
        </View>
      </>
    );
  }
  return (
    <>
      <Stretched sheet={boxSheet(cut, kind)} w={w} h={h} />
      {boxTrims(w, h, kind).map(({ sheet, x, y }) => <SheetImage key={sheet.key} sheet={sheet} x={x} y={y} />)}
      <View style={[styles.words, { left: 14, height: h, paddingTop: first && grown > 1 ? 17 : 3 }]}>
        <Written text={name} colour={C.marker} seed={item.id} />
        {pencil ? <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={[styles.pencil, grown > 1 && box.price ? { maxWidth: w - 14 - TUCK - STAMP.w - 20 } : null]}>{pencil}</Text> : null}
      </View>
      {box.price && !hidden ? <Stamp paper={paper} price={box.price} right={TUCK + 9} top={(h - STAMP.h) / 2 - 1} tilt={((hashOf(item.id) >>> 3) % 9) - 4} /> : null}
      {first && !hidden ? <FirstLabel text={words.first} /> : null}
    </>
  );
});

export function Stamp({ paper, price, right, top, tilt, w = STAMP.w, h = STAMP.h, now }: {
  paper: number; price: string; right: number; top: number; tilt: number; w?: number; h?: number;
  /** Painted before anything else: it is being looked at. */
  now?: boolean;
}) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right, top, width: w, height: h, transform: [{ rotate: `${tilt}deg` }] }}>
      <SheetImage first={now} sheet={stampSheet(paper, w, h)} />
      <View style={{ position: 'absolute', left: w * 0.09, right: w * 0.09, top: h * 0.55, height: h * 0.36, alignItems: 'center', justifyContent: 'center' }}>
        <Text
          numberOfLines={1}
          allowFontScaling={false}
          style={{ fontFamily: font.fraunces.bold, fontSize: w * (price.length > 4 ? 0.23 : price.length > 3 ? 0.285 : 0.37), lineHeight: w * 0.44, color: '#3A2410', fontVariant: ['lining-nums'] }}>
          {price}
        </Text>
      </View>
    </View>
  );
}

const FIRST = { w: 92, h: 21 };
function FirstLabel({ text }: { text: string }) {
  const grown = useGrown();
  const [w, h] = [Math.round(FIRST.w * grown), Math.round(FIRST.h * grown)];
  return (
    <View pointerEvents="none" style={[styles.first, { width: w, height: h }]}>
      <SheetImage sheet={gumSheet(w, h, 4)} />
      <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} style={styles.firstWords}>{text}</Text>
    </View>
  );
}

interface Progress {
  /** How much of the front the paper covers. */
  paper: SharedValue<number>;
  ribbon: SharedValue<number>;
  bow: SharedValue<number>;
}

/** Their paper, pulled across from the right; then the ribbon, and the bow. */
function Wrapping({ box, words, hidden, progress, dressed, whole }: Omit<ParcelLook, 'first'> & {
  progress: Progress;
  dressed: boolean;
  /** All of the paper is wanted, not only the end of it that shows. */
  whole: boolean;
}) {
  const { w, h, paper, item } = box;
  const { paper: pulled, ribbon, bow } = progress;
  const at = Math.round(w * 0.78);
  const cover = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - pulled.value) * w }] }));
  const down = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.min(1, ribbon.value * 1.6) }] }));
  const along = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.max(0, ribbon.value * 1.6 - 0.6) }] }));
  const lands = useAnimatedStyle(() => ({
    opacity: Math.min(1, bow.value * 4),
    transform: [{ translateY: (1 - bow.value) * -30 }, { scale: 0.7 + bow.value * 0.3 }, { rotate: `${(1 - bow.value) * -22}deg` }],
  }));
  const tag = useAnimatedStyle(() => ({ opacity: Math.min(1, bow.value * 2), transform: [{ rotate: `${-1.6 + (1 - bow.value) * 9}deg` }] }));
  const tagW = Math.round(w * 0.66);
  const grown = useGrown();
  const tagH = Math.round(46 * grown);
  const title = hidden ? decoyFor(item.id, words) : item.title;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, styles.clip]}>
        <Animated.View style={[StyleSheet.absoluteFill, cover]}>
          {whole ? <SheetImage first sheet={paperFor(box)} /> : null}
          <SheetImage sheet={wrapSheet(paper, EDGE_W, box.sheet)} />
          {dressed ? <SheetImage sheet={glossSheet(w, h, paper)} /> : null}
          <Stretched sheet={curlSheet(paper)} x={-5} w={8} h={h} />
        </Animated.View>
      </View>
      {dressed ? (
        <>
          <Animated.View style={[{ position: 'absolute', left: 0, top: h * 0.46, width: w, height: 13, transformOrigin: `${at}px center` }, along]}>
            <SheetImage sheet={ribbonSheet(paper, w, 13)} />
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', left: at - 7, top: 0, width: 14, height: h, transformOrigin: 'center top' }, down]}>
            <SheetImage sheet={ribbonSheet(paper, 14, h)} />
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', left: 10, top: h / 2 - tagH / 2 + 1, width: tagW, height: tagH, transformOrigin: 'left center' }, tag]}>
            <SheetImage sheet={tagSheet(tagW, tagH)} />
            <View style={styles.wrappedName}>
              <Written text={fitHand(title, { width: tagW - 44, lines: grown > 1 ? 2 : 1, max: 21 * grown, min: 15 * grown })} colour={C.marker} seed={item.id} />
            </View>
          </Animated.View>
          <Animated.View style={[{ position: 'absolute', left: at - 40, top: h * 0.46 - 18, width: 80, height: 62 }, lands]}>
            <SheetImage sheet={bowSheet(paper, 80)} />
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

/** It as it is in its pile, standing still: what is seen as it is pulled out. */
export function StillParcel({ wrapped, ...look }: ParcelLook & { wrapped: boolean }) {
  const progress = useProgress(wrapped, look.box.w);
  return (
    <View style={StyleSheet.absoluteFill}>
      <ParcelFace {...look} first={look.first && !wrapped} />
      {look.box.flat ? null : <Wrapping {...look} progress={progress} dressed={wrapped} whole={wrapped} />}
    </View>
  );
}

function useProgress(wrapped: boolean, w: number): Progress {
  const paper = useSharedValue(wrapped ? 1 : TUCK / w);
  const ribbon = useSharedValue(wrapped ? 1 : 0);
  const bow = useSharedValue(wrapped ? 1 : 0);
  const [progress] = useState(() => ({ paper, ribbon, bow }));
  return progress;
}

export interface ParcelProps extends ParcelLook {
  /** Being wrapped now, or wrapped a moment ago and still in its place. */
  state: 'open' | 'wrapping' | 'wrapped';
  out: boolean;
  onTake(id: ItemId, event: GestureResponderEvent, tilt: number): void;
  onWrap(id: ItemId): void;
  /** Its paper was pulled while it is disguised. */
  onRefuse(id: ItemId): void;
  onNode(id: ItemId, node: ViewInstance | null): void;
}

export const Parcel = memo(function Parcel({ state, out, onTake, onWrap, onRefuse, onNode, ...look }: ParcelProps) {
  const { box, words, hidden, first } = look;
  const { item, w, h, x, tilt, flat } = box;
  const { id } = item;
  const reduced = useReducedMotion();
  const rest = TUCK / w;
  const progress = useProgress(state === 'wrapped', w);
  const { paper, ribbon, bow } = progress;

  useEffect(() => {
    if (state === 'wrapped') {
      paper.set(1);
      ribbon.set(1);
      bow.set(1);
      return;
    }
    if (state === 'open') {
      paper.set(withTiming(rest, { duration: 260 }));
      ribbon.set(0);
      bow.set(0);
      return;
    }
    if (reduced) {
      paper.set(1);
      ribbon.set(1);
      bow.set(withTiming(1, { duration: 200 }));
      return;
    }
    paper.set(withTiming(1, { duration: FOLD_MS, easing: Easing.inOut(Easing.cubic) }));
    ribbon.set(withDelay(FOLD_MS - 40, withTiming(1, { duration: RIBBON_MS, easing: Easing.out(Easing.quad) })));
    bow.set(withDelay(BOW_AT, withSpring(1, { damping: 9, stiffness: 210, mass: 0.7 })));
    const knocks = [
      setTimeout(haptic.step, FOLD_MS),
      setTimeout(haptic.step, FOLD_MS + RIBBON_MS / 2),
      setTimeout(haptic.thud, BOW_AT + 90),
    ];
    return () => knocks.forEach(clearTimeout);
  }, [state, rest, reduced, paper, ribbon, bow]);

  // The paper at the right is taken hold of and drawn across. The rest of it is painted once somebody touches it.
  const [held, setHeld] = useState(false);
  const from = useSharedValue(0);
  const pan = usePanGesture({
    enabled: state === 'open' && !flat,
    // @ts-expect-error -- taken, but not in the published type
    touchAction: SCROLLS,
    activeOffsetX: [-8, 100000],
    failOffsetY: [-14, 14],
    onBegin: (event) => {
      'worklet';
      from.set(event.absoluteX);
      scheduleOnRN(setHeld, true);
    },
    onActivate: () => {
      'worklet';
      if (hidden) scheduleOnRN(onRefuse, id);
    },
    onUpdate: (event) => {
      'worklet';
      // The paper stays where it is.
      if (hidden) return;
      paper.set(Math.min(1, Math.max(rest, rest + (from.get() - event.absoluteX) / (w * 0.9))));
    },
    onDeactivate: (event) => {
      'worklet';
      if (hidden) return;
      if (!event.canceled && (paper.get() > ENOUGH || event.velocityX < -900)) scheduleOnRN(onWrap, id);
      else paper.set(withSpring(rest, { damping: 16, stiffness: 180 }));
    },
  });
  const nudge = () => {
    if (hidden) return onRefuse(id);
    haptic.tap();
    if (state === 'open') paper.set(withSequence(withTiming(rest + 0.14, { duration: 170 }), withSpring(rest, { damping: 11, stiffness: 190 })));
  };

  const { shake, pile, chosen, no, refused, lift, coming } = usePileMotion();
  const mine = groupOf(item);
  const phase = (hashOf(id) % 63) / 10;
  const rattles = !flat && state === 'open';
  const shaken = useAnimatedStyle(() => {
    const t = shake.value;
    const whose = pile.value;
    const hard = rattles && (whose === null || whose === mine) ? shakeAt(t, chosen.value === id) : 0;
    const turned = no.value;
    const aside = refused.value === id ? noAt(turned) : 0;
    const risen = lift.value;
    const up = coming.value === id ? risen : 0;
    return {
      transform: [
        { translateX: aside + hard * 3.4 * Math.sin(t * 92 + phase) },
        { translateY: up * -3 + hard * -1.6 * Math.abs(Math.sin(t * 74 + phase)) },
        { rotate: `${tilt + hard * 0.9 * Math.sin(t * 108 + phase * 2)}deg` },
        { scale: 1 + up * 0.02 },
      ],
    };
  });

  const done = state !== 'open';
  const whom = mine === NOBODY ? '' : `, ${words.forWhom(mine)}`;
  const label = hidden
    ? `${decoyFor(id, words)}, ${words.hidden}${whom}`
    : [`${item.title}${whom}`, done ? words.done : words.todo, first && !done && words.first, box.under, box.price && `about ${box.price}`, item.picture && 'has a picture']
        .filter(Boolean).join(', ');
  const node = useCallback((view: ViewInstance | null) => onNode(id, view), [id, onNode]);
  return (
    <Animated.View style={[{ position: 'absolute', left: x, top: 0, width: w, height: h, opacity: out ? 0 : 1 }, shaken]}>
      <Pressable
        ref={node}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hidden ? undefined : 'Pulls it out'}
        onPress={(event) => onTake(id, event, tilt)}
        style={({ pressed }) => [StyleSheet.absoluteFill, flat && styles.reach, pressed && { transform: [{ translateY: 1 }, { scale: 0.992 }] }]}>
        <View style={{ width: w, height: h }}>
          <ParcelFace {...look} first={first && !done} />
          {flat ? null : <Wrapping {...look} progress={progress} dressed={done} whole={done || held} />}
        </View>
      </Pressable>
      {!flat && !done ? (
        <GestureDetector gesture={pan} touchAction="pan-y">
          <View aria-hidden importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.hold}>
            <Pressable accessible={false} tabIndex={-1} onPress={nudge} style={StyleSheet.absoluteFill} />
          </View>
        </GestureDetector>
      ) : null}
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  words: { position: 'absolute', top: 0, justifyContent: 'center' },
  pencil: { fontFamily: font.patrick.regular, fontSize: 14.5, lineHeight: 18, color: C.pencil, letterSpacing: 0.15, marginTop: 1, paddingLeft: 1 },
  first: { position: 'absolute', left: 10, top: -11, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-2.4deg' }] },
  firstWords: { fontFamily: font.barlow.bold, fontSize: 12, lineHeight: 15, letterSpacing: 0.7, color: C.red, textTransform: 'uppercase' },
  clip: { overflow: 'hidden', borderRadius: 2 },
  wrappedName: { position: 'absolute', left: 32, top: 0, bottom: 0, justifyContent: 'center' },
  /** 44 high for a finger; the card is a little less. */
  reach: { marginVertical: -2 },
  hold: { position: 'absolute', right: -6, top: 0, bottom: 0, width: 44 },
});
