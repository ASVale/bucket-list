import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  interpolate,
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

import type { Collection, ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { useLive } from '@/ui/a11y/Live';

import { haptic } from '../shared/haptics';
import type { FoyerLayout } from './layout';
import { colour } from './palette';
import { shadowSheet } from './paper';
import { Paper, Print } from './PaperImage';
import { tearFor } from './print';
import { StubBack } from './Stub';
import { TearStub } from './TearStub';
import type { Pose } from './tear';
import { BodyShadow, copyFor, TicketBody, type TicketCopy } from './Ticket';

/** How a ticket arrives: up from the strip, printed by the machine, or already there. */
export type Arrival = 'rise' | 'print' | 'still';

const thud = () => haptic.thud();

/** Places its children in the ticket slot and brings them in. */
function Arrive({
  arrival,
  layout,
  children,
}: {
  arrival: Arrival;
  layout: FoyerLayout;
  children: React.ReactNode;
}) {
  const { ticket, tonight, width, strip, labelH } = layout;
  const still = useReducedMotion();
  const [printing, setPrinting] = useState(arrival === 'print' && !still);
  const y = useSharedValue(
    still || arrival === 'still' ? 0 : arrival === 'print' ? -ticket.h - 14 : strip.h + labelH,
  );
  const shown = useSharedValue(still || arrival === 'rise' ? 0 : 1);

  useEffect(() => {
    shown.value = withTiming(1, { duration: 200 });
    if (still) {
      if (arrival === 'print') haptic.thud();
      return;
    }
    if (arrival === 'rise') y.value = withSpring(0, { damping: 15, stiffness: 150 });
    if (arrival === 'print') {
      const feed = { duration: 110, easing: Easing.out(Easing.quad) };
      y.value = withSequence(
        // A beat with the slot empty: the machine making up its mind.
        withDelay(150, withTiming(-ticket.h * 0.66, feed)),
        withDelay(55, withTiming(-ticket.h * 0.36, feed)),
        withDelay(
          75,
          withTiming(0, { duration: 200, easing: Easing.in(Easing.quad) }, () => {
            scheduleOnRN(thud);
            scheduleOnRN(setPrinting, false);
          }),
        ),
        withTiming(5, { duration: 60 }),
        withSpring(0, { damping: 9, stiffness: 320 }),
      );
    }
    // Runs once: a ticket arrives once. A different ticket is a different key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [{ translateY: y.value }, { scale: interpolate(shown.value, [0, 1], [0.94, 1]) }],
  }));

  const mouth = tonight.slotY + 6;
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        top: mouth,
        width,
        height: ticket.h + 40,
        overflow: printing ? 'hidden' : 'visible',
      }}>
      <Animated.View
        style={[
          { position: 'absolute', left: ticket.x, top: ticket.y - mouth, width: ticket.w, height: ticket.h },
          style,
        ]}>
        {children}
      </Animated.View>
    </View>
  );
}

export interface TonightTicketProps {
  item: ItemView;
  collection: Collection;
  layout: FoyerLayout;
  arrival: Arrival;
  pose: SharedValue<Pose>;
  /** True from the moment the stub comes away. */
  torn: boolean;
  onTorn: () => void;
  onOpen: () => void;
}

/** Tonight's film. Its key must be the film, so each one arrives afresh. */
export function TonightTicket(props: TonightTicketProps) {
  const { item, collection, layout, arrival, pose, torn, onTorn, onOpen } = props;
  const { w, h, stubW } = layout.ticket;
  const still = useReducedMotion();
  const pull = useSharedValue(0);
  const leave = useSharedValue(0);
  const [hint, setHint] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  useEffect(() => {
    if (torn) {
      leave.value = withDelay(
        still ? 0 : 170,
        withTiming(1, { duration: still ? 200 : 460, easing: Easing.in(Easing.cubic) }),
      );
    }
  }, [torn, still, leave]);

  const body = useAnimatedStyle(() => ({
    opacity: still ? 1 - leave.value : 1,
    transform: [
      { translateX: still ? 0 : leave.value * -(layout.left + w + 40) },
      { translateY: still ? 0 : leave.value * 34 },
      { rotate: `${-pull.value * 0.9 - (still ? 0 : leave.value * 10)}deg` },
    ],
  }));

  const showHint = () => {
    setHint(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setHint(false), 2200);
  };

  const seen = item.status === 'done';
  const copy = copyFor(item, collection, layout);
  return (
    <Arrive arrival={arrival} layout={layout}>
      <Animated.View style={[StyleSheet.absoluteFill, { width: w - stubW }, body]}>
        <BodyShadow layout={layout} />
      </Animated.View>
      {seen ? (
        <LooseStub item={item} collection={collection} layout={layout} />
      ) : (
        <TearStub
          item={item}
          collection={collection}
          layout={layout}
          pull={pull}
          pose={pose}
          gone={torn}
          onTorn={onTorn}
          onHint={showHint}
        />
      )}
      <Animated.View style={[{ width: w - stubW, height: h }, body]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${item.title}. ${copy.foot ?? ''}`}
          accessibilityHint="Opens its details"
          onPress={onOpen}>
          <TicketBody copy={copy} layout={layout} variant={tearFor(item)} />
        </Pressable>
      </Animated.View>
      {hint && !torn ? <Hint layout={layout} /> : null}
    </Arrive>
  );
}

function Hint({ layout }: { layout: FoyerLayout }) {
  const words = 'Pull to tear, or hold';
  const live = useLive(words);
  return (
    <Animated.View
      {...live}
      entering={FadeIn.duration(160)}
      exiting={FadeOut.duration(200)}
      pointerEvents="none"
      style={[styles.hint, { top: -layout.labelH - 21 }]}>
      <Print grows style={styles.hintText}>{words}</Print>
    </Animated.View>
  );
}

/** A watched film's stub went long ago, so it lies loose beside the ticket. */
function LooseStub({ item, collection, layout }: Pick<TonightTicketProps, 'item' | 'collection' | 'layout'>) {
  const { w, h, stubW } = layout.ticket;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      style={{
        position: 'absolute',
        left: w - stubW / 2 - h / 2 + 2,
        top: h / 2 - stubW / 2 + 3,
        width: h,
        height: stubW,
        transform: [{ rotate: '97deg' }, { scale: 0.94 }],
      }}>
      <Paper sheet={shadowSheet('stub', h, stubW)} x={6} y={-3} />
      <StubBack item={item} collection={collection} layout={layout} />
    </View>
  );
}

/** A ticket that is a notice rather than a film: house full, nothing showing. */
export function NoticeTicket({
  copy,
  layout,
  onPress,
  hint,
}: {
  copy: TicketCopy;
  layout: FoyerLayout;
  onPress: () => void;
  hint: string;
}) {
  const { w, h, stubW } = layout.ticket;
  return (
    <Arrive arrival="rise" layout={layout}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${copy.title}. ${copy.head}`}
        accessibilityHint={hint}
        onPress={onPress}
        style={{ position: 'absolute', left: stubW / 2, width: w - stubW, height: h, transform: [{ rotate: '-2deg' }] }}>
        <BodyShadow layout={layout} />
        <TicketBody copy={copy} layout={layout} variant={0} />
      </Pressable>
    </Arrive>
  );
}

const styles = StyleSheet.create({
  hint: {
    position: 'absolute',
    right: 0,
    backgroundColor: colour.sign,
    borderColor: colour.brass,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  hintText: {
    color: colour.bulb,
    fontFamily: font.barlow.semibold,
    fontSize: 14,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
});
