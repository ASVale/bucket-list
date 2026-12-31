import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import type { BoardSlot } from '../engines/board';
import { haptic } from '../shared/haptics';
import { Fold } from './Fold';
import type { Metrics, Rect } from './metrics';
import { C, tiltOf } from './palette';
import { Sticker } from './Sticker';

/** The peel itself; with the pause before it starts the hold is about 0.5 s. */
const PEEL_MS = 410;
const LIFTED = 1.32;
const click = () => haptic.step();

export interface PeelStickerProps {
  slot: BoardSlot;
  rect: Rect;
  metrics: Metrics;
  /** The finger has come off. Before the peel is finished, this undoes it. */
  released: boolean;
  /** No finger at all: play the whole thing (button or accessibility action). */
  auto: boolean;
  /** The sticker has touched the page: the slot's outline is now under it. */
  onLand(slot: BoardSlot): void;
  /** The sticker has settled. */
  onStuck(slot: BoardSlot): void;
  /** It was let go early and is back on its backing. */
  onCancel(): void;
}

/**
 * A sticker in the hand. It rises out of the slot on its release paper, peels
 * from the corner for as long as the slot is held, then is pressed down.
 */
export function PeelSticker({
  slot,
  rect,
  metrics,
  released,
  auto,
  onLand,
  onStuck,
  onCancel,
}: PeelStickerProps) {
  const reduced = useReducedMotion();
  const { w, h } = rect;
  const tilt = tiltOf(slot.id);
  const [committed, setCommitted] = useState(false);

  const rise = useSharedValue(0);
  const peel = useSharedValue(0);
  const drop = useSharedValue(0);
  const scale = useSharedValue(1);
  const rotate = useSharedValue(0);
  const ring = useSharedValue(0);
  const lean = useSharedValue(1);

  // It floats above the finger, but never off the edge of the screen.
  const spare = (w * LIFTED) / 2 + 12;
  const centre = rect.x + w / 2;
  const floatX = Math.max(spare, Math.min(metrics.width - spare, centre)) - centre;
  const floatY = Math.max(metrics.top + (h * LIFTED) / 2 - (rect.y + h / 2), -h * 1.08);

  // Callbacks change identity whenever the list does; the animation must not.
  const latest = useRef({ onLand, onStuck, onCancel });
  useEffect(() => {
    latest.current = { onLand, onStuck, onCancel };
  });
  const land = useCallback(() => {
    haptic.thud();
    latest.current.onLand(slot);
  }, [slot]);
  const stuck = useCallback(() => latest.current.onStuck(slot), [slot]);
  const cancelled = useCallback(() => latest.current.onCancel(), []);
  const commit = useCallback(() => setCommitted(true), []);

  useEffect(() => {
    if (reduced) {
      // No travel: the sticker simply appears over the slot as it is held.
      drop.set(1);
      rotate.set(tilt);
      rise.set(withTiming(1, { duration: PEEL_MS }, (done) => {
        if (done) scheduleOnRN(commit);
      }));
      return;
    }
    haptic.tap();
    rise.set(withSpring(1, { damping: 17, stiffness: 260 }));
    scale.set(withSpring(LIFTED, { damping: 15, stiffness: 240 }));
    rotate.set(withTiming(-tilt * 0.8, { duration: 200 }));
    peel.set(withTiming(
      0.6,
      { duration: PEEL_MS + (auto ? 120 : 0), easing: Easing.bezier(0.4, 0, 0.7, 1) },
      (done) => {
        if (done) scheduleOnRN(commit);
      },
    ));
    // Runs once per sticker; the parent gives each one its own key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Little clicks as the glue lets go.
  useAnimatedReaction(
    () => Math.floor(peel.get() / 0.2),
    (step, before) => {
      if (before !== null && step > before && drop.get() === 0) scheduleOnRN(click);
    },
  );

  // Let go early: back on the backing, back into the page.
  useEffect(() => {
    if (!released || committed || auto) return;
    peel.set(withTiming(0, { duration: 170 }));
    scale.set(withTiming(1, { duration: 220 }));
    rise.set(withDelay(
      reduced ? 0 : 60,
      withTiming(0, { duration: 180 }, (done) => {
        if (done) scheduleOnRN(cancelled);
      }),
    ));
  }, [released, committed, auto, peel, rise, scale, reduced, cancelled]);

  useEffect(() => {
    if (!committed) return;
    if (reduced) {
      land();
      stuck();
      return;
    }
    const down = 210;
    peel.set(withTiming(0, { duration: 130 }));
    drop.set(withTiming(1, { duration: down, easing: Easing.in(Easing.cubic) }, () => {
      scheduleOnRN(land);
    }));
    // Pressed flat past its size, then it springs back.
    scale.set(withSequence(
      withTiming(1.4, { duration: 70 }),
      withTiming(0.9, { duration: down - 70, easing: Easing.in(Easing.quad) }),
      withSpring(1, { damping: 9, stiffness: 330, mass: 0.7 }),
    ));
    rotate.set(withSequence(
      withTiming(-tilt * 2.4, { duration: down }),
      withSpring(tilt, { damping: 10, stiffness: 240, mass: 0.7 }),
    ));
    ring.set(withDelay(
      down,
      withTiming(1, { duration: 430, easing: Easing.out(Easing.cubic) }, () => {
        scheduleOnRN(stuck);
      }),
    ));
  }, [committed, reduced, drop, peel, ring, rotate, scale, tilt, land, stuck]);

  const holderStyle = useAnimatedStyle(() => {
    const away = rise.get() * (1 - drop.get());
    return {
      opacity: reduced ? rise.get() : interpolate(rise.get(), [0, 0.35], [0, 1], 'clamp'),
      transform: [
        { translateX: floatX * away },
        { translateY: floatY * away },
        { rotate: `${rotate.get()}deg` },
        { scale: scale.get() },
      ],
    };
  });
  const backingStyle = useAnimatedStyle(() => ({
    opacity: interpolate(rise.get(), [0, 0.4], [0, 1], 'clamp') * interpolate(drop.get(), [0, 0.55], [1, 0], 'clamp'),
    transform: [
      { translateX: floatX * rise.get() },
      { translateY: floatY * rise.get() - drop.get() * 26 },
      { rotate: `${-tilt * 0.8 * rise.get() - drop.get() * 14}deg` },
      { scale: 1 + (LIFTED - 1) * rise.get() },
    ],
  }));
  const highShadow = useAnimatedStyle(() => ({ opacity: (1 - drop.get()) * (1 - peel.get()) }));
  const lowShadow = useAnimatedStyle(() => ({ opacity: drop.get() }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: ring.get() === 0 ? 0 : (1 - ring.get()) * 0.55,
    transform: [{ rotate: `${tilt}deg` }, { scale: 1 + ring.get() * 0.24 }],
  }));

  return (
    <View
      pointerEvents="none"
      style={[styles.holder, { left: rect.x, top: rect.y, width: w, height: h }]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.ring, ringStyle]} />
      {reduced ? null : (
        <Animated.View style={[styles.backing, backingStyle]}>
          <Backing width={w + 10} height={h + 10} />
        </Animated.View>
      )}
      <Animated.View style={[StyleSheet.absoluteFill, holderStyle]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.high, highShadow]} />
        <Animated.View style={[StyleSheet.absoluteFill, styles.low, lowShadow]} />
        <Fold
          width={w}
          height={h}
          progress={peel}
          lean={lean}
          maxLean={38}
          curl={w * 0.3}
          radius={4}
          back={<View style={styles.glue} />}>
          <Sticker item={slot.item} position={slot.position} width={w} height={h} live />
        </Fold>
      </Animated.View>
    </View>
  );
}

/** Shiny release paper with its printed diagonal lines. */
function Backing({ width: w, height: h }: { width: number; height: number }) {
  const lines = Math.ceil((w + h) / 9);
  return (
    <View style={[styles.paper, { width: w, height: h }]}>
      <Svg width={w} height={h}>
        {Array.from({ length: lines }, (_, i) => (
          <Path key={i} d={`M${i * 9} 0 L${i * 9 - h} ${h}`} stroke={C.backingLine} strokeWidth={1.6} />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  // As high as Back, and after it, so a sticker held up there is over it.
  holder: { position: 'absolute', zIndex: 1 },
  backing: { position: 'absolute', left: -5, top: -5 },
  paper: {
    backgroundColor: C.backing,
    borderRadius: 5,
    overflow: 'hidden',
    boxShadow: '0px 8px 16px rgba(40,30,10,0.35)',
  },
  high: { borderRadius: 4, boxShadow: '0px 6px 12px rgba(40,30,10,0.35)' },
  low: { borderRadius: 4, boxShadow: '0px 2px 5px rgba(40,30,10,0.32)' },
  glue: { flex: 1, backgroundColor: '#F7F5EF', borderRadius: 4 },
  ring: { borderRadius: 6, borderWidth: 2.5, borderColor: '#8A7F5E' },
});
