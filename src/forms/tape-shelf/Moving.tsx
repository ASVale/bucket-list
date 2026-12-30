import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { ItemView } from '@/core';

import { haptic } from '../shared/haptics';
import { SheetImage } from '../shared/SheetImage';
import { useCabinet } from './cabinet';
import { spineParts, tabSheet } from './draw/tape';
import { ROW } from './metrics';
import { Sleeve, TapeSpine } from './Spine';

/**
 * `sleeve`: the tab is snapped off, the tape goes into its sleeve, and it leaves
 * for the other shelf. `bare`: the sleeve comes off again and the tape goes back
 * to the pile. All of it is worked out from one clock.
 */
export type Way = 'sleeve' | 'bare';
export interface Move {
  id: string;
  way: Way;
  /** The tab went on the face, while the tape was out. */
  snapped: boolean;
}

const SNAP = 520;
const SLIDE = 430;
const REST = 330;
const LEAVE = 300;

const part = (t: number, from: number, long: number) => {
  'worklet';
  return Math.min(1, Math.max(0, (t - from) / long));
};
const easeOut = (t: number) => {
  'worklet';
  return 1 - (1 - t) ** 3;
};
const easeIn = (t: number) => {
  'worklet';
  return t * t * t;
};

/** A tape on its way from one shelf to the other. It is told once, does it, and says when it has gone. */
export function Moving({ item, width, way, snapped, closeUp = true, onGone }: {
  item: ItemView;
  width: number;
  way: Way;
  snapped: boolean;
  /** Its row shuts behind it. Not so for the machine's mouth. */
  closeUp?: boolean;
  onGone(): void;
}) {
  const { reduced } = useCabinet();
  const wait = way === 'sleeve' && !snapped ? SNAP : 60;
  const all = reduced ? 700 : wait + SLIDE + REST + LEAVE;
  const clock = useSharedValue(0);
  const { tab, poke } = spineParts(width, ROW);
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  }, [onGone]);

  const [tabOff, setTabOff] = useState(snapped || way === 'bare');
  useEffect(() => {
    clock.set(0);
    clock.set(withTiming(all, { duration: all, easing: Easing.linear }));
    const timers = [
      setTimeout(() => gone.current(), all + 20),
      ...(reduced ? [setTimeout(haptic.thud, 200)] : [
        ...(wait === SNAP ? [setTimeout(haptic.slam, 150)] : []),
        setTimeout(way === 'sleeve' ? haptic.thud : haptic.step, wait + SLIDE - 40),
      ]),
      setTimeout(() => setTabOff(true), wait),
    ];
    return () => timers.forEach(clearTimeout);
  }, [all, clock, reduced, wait, way]);

  const row = useAnimatedStyle(() => {
    const t = clock.value;
    const leaving = part(t, all - (reduced ? 200 : LEAVE), reduced ? 200 : LEAVE);
    return { height: closeUp ? ROW * (1 - easeIn(leaving)) : ROW };
  });
  const tape = useAnimatedStyle(() => {
    const t = clock.value;
    const leaving = easeIn(part(t, all - (reduced ? 200 : LEAVE), reduced ? 200 : LEAVE));
    // Out of the row a little way to be handled, and a knock when the sleeve is home.
    const out = easeOut(part(t, 0, 160));
    const knock = Math.sin(part(t, wait + SLIDE - 60, 190) * Math.PI);
    const toward = way === 'sleeve' ? 1 : -1;
    return {
      opacity: 1 - leaving,
      transform: [
        { translateX: reduced ? 0 : -6 * out - toward * 5 * knock + toward * 190 * leaving },
        { scale: 1 + 0.03 * out * (1 - leaving) },
      ],
    };
  });
  const sleeve = useAnimatedStyle(() => {
    const t = clock.value;
    const on = part(t, reduced ? 0 : wait, reduced ? 200 : SLIDE);
    if (reduced) return { opacity: way === 'sleeve' ? on : 1 - on, transform: [{ translateX: 0 }, { rotate: '0deg' }] };
    const away = way === 'sleeve' ? 1 - easeOut(on) : easeIn(on);
    return {
      opacity: Math.min(1, (1 - away) * 5),
      transform: [{ translateX: away * (width + 40) }, { rotate: `${away * 3}deg` }],
    };
  });
  const flying = useAnimatedStyle(() => {
    const t = clock.value;
    // Bent back, then it gives.
    const bend = part(t, 0, 150);
    const fly = part(t, 150, 420);
    return {
      opacity: fly > 0.75 ? (1 - fly) * 4 : 1,
      transform: [
        { translateX: -34 * fly },
        { translateY: -2 * bend - 54 * fly + 130 * fly * fly },
        { rotate: `${-14 * bend - 400 * fly}deg` },
        { scale: 1 + 0.5 * fly * (1 - fly) },
      ],
    };
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.row, row, { width }]}>
      <Animated.View style={[{ width, height: ROW }, tape]}>
        <TapeSpine item={item} width={width} tab={reduced && !tabOff} />
        {way === 'sleeve' && !snapped && !reduced ? (
          <Animated.View style={[styles.tab, { left: tab.x, top: tab.y, width: tab.w, height: tab.h }, flying]}>
            <SheetImage sheet={tabSheet(width, ROW)} />
          </Animated.View>
        ) : null}
        <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: `${poke}px 50%` }, sleeve]}>
          <Sleeve item={item} width={width} first />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { zIndex: 5 },
  tab: { position: 'absolute' },
});
