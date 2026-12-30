import { useCallback, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Collection, ItemView, Vote } from '@/core';
import { haptic } from '@/forms/shared/haptics';

import { GoldStar } from './GoldStar';
import { ItemObject } from './objects/ItemObject';
import { sizeIn, type Size } from './objects/shared';

/** How far it must be carried to count, in points; a flick needs less. */
const COMMIT = 78;
const SPRING = { damping: 16, stiffness: 210, mass: 0.8 };

export interface VotingCardProps {
  collection: Collection;
  item: ItemView;
  room: Size;
  /** What was answered, once it has been: the card then goes where it belongs. */
  vote: Vote | null;
  /** Come back up out of the envelope (or down off the pile) after an undo. */
  returning: Vote | null;
  /** From the middle of the card to inside the envelope, and how small it goes in. */
  drop: { y: number; scale: number };
  /** -1 being carried away, 1 being carried to the envelope. Read by the envelope. */
  lean: SharedValue<number>;
  onVote: (vote: Vote) => void;
  onGone: (itemId: string) => void;
}

/**
 * The thing being decided on. Carry it down into the envelope for yes, push it
 * away up the desk for no.
 */
export function VotingCard(props: VotingCardProps) {
  const { collection, item, room, vote, returning, drop, lean, onVote, onGone } = props;
  const reduced = useReducedMotion();
  const size = sizeIn(collection.formId, room);
  const x = useSharedValue(0);
  const y = useSharedValue(returning === null ? 0 : returning === 'no' ? -room.height : drop.y);
  const scale = useSharedValue(returning && returning !== 'no' ? drop.scale : returning ? 1 : 0.93);
  const fade = useSharedValue(returning ? 1 : 0);
  const star = useSharedValue(0);
  const downX = useSharedValue(0);
  const downY = useSharedValue(0);
  const { id } = item;
  const gone = useCallback(() => onGone(id), [onGone, id]);

  useEffect(() => {
    const quick = reduced ? 1 : 0;
    if (vote === null) {
      // Dealt, or brought back by an undo.
      x.set(withSpring(0, SPRING));
      y.set(quick ? 0 : withSpring(0, SPRING));
      scale.set(quick ? 1 : withSpring(1, SPRING));
      fade.set(withTiming(1, { duration: 130 }));
      star.set(0);
      return;
    }
    if (reduced) {
      if (vote === 'love') star.set(1);
      fade.set(withDelay(vote === 'love' ? 320 : 0, withTiming(0, { duration: 160 }, () => scheduleOnRN(gone))));
      return;
    }
    if (vote === 'no') {
      const out = { duration: 270, easing: Easing.in(Easing.quad) };
      y.set(withTiming(-room.height - 90, out));
      x.set(withTiming(x.get() * 1.6 - 50, out));
      fade.set(withDelay(130, withTiming(0, { duration: 140 }, () => scheduleOnRN(gone))));
      return;
    }
    // The star is licked and stuck on first, and everyone gets a look at it.
    const wait = vote === 'love' ? 430 : 0;
    if (vote === 'love') star.set(withSpring(1, { damping: 9, stiffness: 240 }));
    const into = { duration: 330, easing: Easing.bezier(0.5, 0, 0.75, 0.6) };
    x.set(withDelay(wait, withTiming(0, { duration: 220 })));
    scale.set(withDelay(wait, withTiming(drop.scale, into)));
    y.set(
      withDelay(
        wait,
        withSequence(
          withTiming(y.get() - 12, { duration: 70 }),
          withTiming(drop.y, into, () => scheduleOnRN(gone)),
        ),
      ),
    );
    // Where it lands is worked out when it sets off; a turn of the screen mid-flight can wait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vote, reduced]);

  const pan = usePanGesture({
    enabled: vote === null,
    minDistance: 5,
    onBegin: (event) => {
      'worklet';
      downX.set(event.absoluteX);
      downY.set(event.absoluteY);
    },
    onUpdate: (event) => {
      'worklet';
      x.set(event.absoluteX - downX.get());
      y.set(event.absoluteY - downY.get());
      lean.set(Math.max(-1, Math.min(1, y.get() / COMMIT)));
    },
    onDeactivate: (event) => {
      'worklet';
      const [dx, dy] = [x.get(), y.get()];
      const sideways = Math.abs(dx) > Math.abs(dy) * 1.4;
      // Down is yes and up is no. Those who swipe from habit mean right and left.
      const go = sideways ? dx : dy;
      const speed = sideways ? event.velocityX : event.velocityY;
      const sure = Math.abs(go) > COMMIT || (Math.abs(go) > 22 && Math.abs(speed) > 620 && speed * go > 0);
      lean.set(withTiming(0, { duration: 180 }));
      if (sure && !event.canceled) {
        scheduleOnRN(haptic.tap);
        scheduleOnRN(onVote, go > 0 ? 'yes' : 'no');
      } else {
        x.set(withSpring(0, SPRING));
        y.set(withSpring(0, SPRING));
      }
    },
  });

  const card = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { rotate: `${Math.max(-14, Math.min(14, x.value * 0.05)) + (y.value < 0 ? y.value * 0.012 : 0)}deg` },
      { scale: scale.value },
    ],
  }));
  const stuck = useAnimatedStyle(() => ({
    opacity: star.value > 0.02 ? 1 : 0,
    transform: [{ rotate: `${12 + (1 - star.value) * 90}deg` }, { scale: 2.1 - 1.1 * star.value }],
  }));

  return (
    <View pointerEvents="box-none" style={styles.place}>
      <GestureDetector gesture={pan}>
        <Animated.View style={[{ width: size.width, height: size.height }, styles.grab, card]}>
          <ItemObject collection={collection} item={item} room={room} />
          <Animated.View pointerEvents="none" style={[styles.star, stuck]}>
            <GoldStar size={62} />
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  grab: { cursor: 'pointer' },
  star: { position: 'absolute', right: -14, top: -20 },
});
