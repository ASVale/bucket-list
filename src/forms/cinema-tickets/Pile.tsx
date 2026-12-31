import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Collection, ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { dayMonth, score } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { slotFor, type FoyerLayout } from './layout';
import { colour } from './palette';
import { shadowSheet } from './paper';
import { Paper, Print } from './PaperImage';
import { fitTitleIn, hash } from './print';
import { StubBack, StubFront } from './Stub';
import type { Pose } from './tear';

interface PileProps {
  pile: ItemView[];
  collection: Collection;
  layout: FoyerLayout;
  onOpen: (item: ItemView) => void;
}

/** Watched films, scattered on the carpet. The newest lies on top. */
export function Pile({ pile, collection, layout, onOpen }: PileProps) {
  const { h, stubW } = layout.ticket;
  const { scale, capacity } = layout.pile;
  if (pile.length === 0) return <NoStubs layout={layout} collection={collection} />;
  const stubs = pile.slice(0, capacity).map((item, index) => {
    const slot = slotFor(pile.length - 1 - index, hash(item.id), layout);
    const rated = score(item.score);
    return (
      <Pressable
        key={item.id}
        accessibilityRole="button"
        accessibilityLabel={[
          item.title,
          `${collection.wording.done} ${dayMonth(item.doneAt)}`.trim(),
          rated ? `scored ${rated}` : 'not rated',
        ].join(', ')}
        accessibilityHint="Opens its details"
        onPress={() => {
          haptic.tap();
          onOpen(item);
        }}
        style={({ pressed }) => ({
          position: 'absolute',
          left: slot.x - h / 2,
          top: slot.y - stubW / 2,
          width: h,
          height: stubW,
          zIndex: capacity - index,
          transform: [{ rotate: `${slot.turn}deg` }, { scale: scale * (pressed ? 1.05 : 1) }],
        })}>
        <Paper sheet={shadowSheet('stub', h, stubW)} x={2} y={4} />
        <StubBack item={item} collection={collection} layout={layout} />
      </Pressable>
    );
  });
  // On an iPad's deep carpet, the places the next stubs will take are marked out.
  if (!layout.roomy || pile.length >= capacity) return stubs;
  return (
    <>
      <NoStubs layout={layout} collection={collection} from={pile.length} />
      {stubs}
    </>
  );
}

/** Before the first stub: the places on the carpet where stubs will lie. */
function NoStubs({ layout, collection, from = 0 }: { layout: FoyerLayout; collection: Collection; from?: number }) {
  const { h, stubW } = layout.ticket;
  const { wording } = collection;
  const { scale, capacity } = layout.pile;
  const first = from === 0 ? `First ${wording.noun || 'one'} ${wording.done} lands here` : 'The next stub lands here';
  const size =
    layout.text > 1
      ? fitTitleIn(first, { width: h * scale - 30, height: stubW * scale - 14, lines: 3, leading: 1.08 }, 14 * layout.text, 11)
      : 14;
  const count = layout.roomy ? capacity - from : Math.min(6, capacity);
  return Array.from({ length: count }, (_, place) => {
    const index = from + place;
    const slot = slotFor(index, hash(`place ${index}`), layout);
    return (
      <View
        key={index}
        style={{
          position: 'absolute',
          left: slot.x - (h * scale) / 2,
          top: slot.y - (stubW * scale) / 2,
          width: h * scale,
          height: stubW * scale,
          borderRadius: 6,
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: `rgba(233,163,173,${layout.roomy ? Math.max(0.24, 0.6 - place * 0.06) : 0.6 - index * 0.08})`,
          alignItems: 'center',
          justifyContent: 'center',
          padding: 10,
          transform: [{ rotate: `${slot.turn}deg` }],
        }}>
        {place === 0 ? (
          <Print
            style={{
              color: colour.rose,
              fontFamily: font.barlow.semibold,
              fontSize: size,
              lineHeight: size === 14 ? 15 : size * 1.08,
              letterSpacing: 0.4,
              textAlign: 'center',
              textTransform: 'uppercase',
            }}>
            {first}
          </Print>
        ) : null}
      </View>
    );
  });
}

const thud = () => haptic.thud();

/**
 * The stub between ticket and pile. Always mounted (invisible) with the
 * current film's paper, so its images are decoded before they are needed and
 * the swap from the ticket's own stub cannot flicker.
 */
export function FlyingStub({
  item,
  collection,
  layout,
  pose,
  ordinal,
  flying,
  date,
  onLanded,
}: {
  item: ItemView;
  collection: Collection;
  layout: FoyerLayout;
  pose: SharedValue<Pose>;
  /** Which stub of the pile this one will be. */
  ordinal: number;
  flying: boolean;
  date: string;
  onLanded: () => void;
}) {
  const { ticket, pile } = layout;
  const still = useReducedMotion();
  const t = useSharedValue(0);
  const bump = useSharedValue(0);
  const slot = slotFor(ordinal, hash(item.id), layout);
  const homeX = ticket.x + ticket.w - ticket.stubW / 2;
  const homeY = ticket.y + ticket.h / 2;

  useEffect(() => {
    if (!flying) {
      t.value = 0;
      return;
    }
    t.value = withTiming(
      1,
      { duration: still ? 220 : 1050, easing: Easing.linear },
      (finished) => {
        if (!finished) return;
        scheduleOnRN(thud);
        bump.value = withSequence(withTiming(1, { duration: 60 }), withSpring(0, { damping: 11, stiffness: 260 }));
        scheduleOnRN(onLanded);
      },
    );
  }, [flying, still, t, bump, onLanded]);

  const turn = useDerivedValue(() => {
    const at = t.value;
    const from = 90 + pose.value.turn;
    const glide = at * at * (3 - 2 * at);
    return from + (slot.turn - from) * glide + Math.sin(at * 9.4) * 20 * (1 - at);
  });

  // Sideways sway and rocking die away as it nears the floor.
  const place = useAnimatedStyle(() => {
    const at = t.value;
    if (still) {
      return {
        opacity: at,
        transform: [
          { translateX: slot.x },
          { translateY: slot.y },
          { rotate: `${slot.turn}deg` },
          { scale: pile.scale },
        ],
      };
    }
    const start = pose.value;
    const glide = at * at * (3 - 2 * at);
    const fade = 1 - at;
    const fall = Math.pow(at, 1.75);
    const jerk = Math.sin(Math.min(1, at / 0.28) * Math.PI);
    return {
      opacity: 1,
      transform: [
        {
          translateX:
            homeX + start.x + (slot.x - homeX - start.x) * glide + Math.sin(at * 8.2) * 30 * fade * at * 2,
        },
        { translateY: homeY + start.y + (slot.y - homeY - start.y) * fall - jerk * 16 },
        { rotate: `${turn.value}deg` },
        {
          scale:
            1 + (pile.scale - 1) * at + Math.sin(at * Math.PI) * 0.1 - bump.value * 0.04,
        },
      ],
    };
  });
  const turnOver = (at: number) => {
    'worklet';
    return interpolate(at, [0.2, 0.62], [0, 1], 'clamp') * Math.PI;
  };
  const front = useAnimatedStyle(() => {
    const side = Math.cos(turnOver(t.value));
    return { opacity: !still && side > 0 ? 1 : 0, transform: [{ scaleX: Math.max(0.02, side) }] };
  });
  const back = useAnimatedStyle(() => {
    const side = still ? 1 : -Math.cos(turnOver(t.value));
    return { opacity: side >= 0 ? 1 : 0, transform: [{ scaleX: Math.max(0.02, side) }] };
  });
  const shadow = useAnimatedStyle(() => {
    const lift = still ? 0 : Math.sin(t.value * Math.PI);
    // The light stays put while the stub turns, so turn the offset back.
    const angle = still ? 0 : (-turn.value * Math.PI) / 180;
    const [x, y] = [2 + lift * 16, 4 + lift * 26];
    return {
      opacity: 1 - lift * 0.45,
      transform: [
        { translateX: x * Math.cos(angle) - y * Math.sin(angle) },
        { translateY: x * Math.sin(angle) + y * Math.cos(angle) },
        { scaleX: still ? 1 : Math.max(0.1, Math.abs(Math.cos(turnOver(t.value)))) },
      ],
    };
  });

  const face = { position: 'absolute' as const, left: 0, top: 0 };
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        // Above every stub already lying in the pile.
        zIndex: pile.capacity + 1,
        opacity: flying ? 1 : 0,
      }}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: -ticket.h / 2,
            top: -ticket.stubW / 2,
            width: ticket.h,
            height: ticket.stubW,
          },
          place,
        ]}>
        <Animated.View style={[face, { width: ticket.h, height: ticket.stubW }, shadow]}>
          <Paper sheet={shadowSheet('stub', ticket.h, ticket.stubW)} />
        </Animated.View>
        <Animated.View style={[face, front]}>
          <StubFront item={item} collection={collection} layout={layout} />
        </Animated.View>
        <Animated.View style={[face, back]}>
          <StubBack item={item} collection={collection} layout={layout} date={date} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}
