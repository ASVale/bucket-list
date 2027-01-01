import IconPlane from '@tabler/icons-react-native/IconPlane';
import IconTrain from '@tabler/icons-react-native/IconTrain';
import { memo, useCallback, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { font } from '@/theme/fonts';

import type { Row } from '../engines/rows';
import { dayMonthYear } from '../shared/dates';
import { haptic } from '../shared/haptics';
import type { Board } from './metrics';
import { colour } from './palette';
import { RowView } from './RowView';
import type { RowText } from './scene';

export interface BoardRowProps {
  row: Row;
  text: RowText;
  metrics: Board;
  /** False while another row is landing or the row has already landed. */
  canLand: boolean;
  onOpen: (id: string) => void;
  onLand: (id: string) => void;
}

/** How far the name slides to show the LAND tile. */
const REVEAL = 74;
/** A finger may scroll the page from here. On the web the gesture has to say so itself: what the detector says is lost when the gesture is set again. */
const SCROLLS = Platform.OS === 'web' ? 'pan-y' : undefined;
const SPRING = { damping: 17, stiffness: 210, mass: 0.8 };

/**
 * A destination on the board. Tap opens it. Drag right and a plane flies in
 * over the row; bring it down on the status flaps and let go to land.
 */
export const BoardRow = memo(function BoardRow({
  row,
  text,
  metrics,
  canLand,
  onOpen,
  onLand,
}: BoardRowProps) {
  const reduced = useReducedMotion();
  const { width, pad, name, nameCells, status, statusX, rowHeight, words } = metrics;
  const threshold = Math.max(96, Math.min(150, width * 0.32));
  const departure = row.status !== 'done';
  const enabled = departure && canLand;

  const drag = useSharedValue(0);
  const armed = useSharedValue(0);
  /** 0 while under the finger; runs to 1 as the plane taxis off. */
  const taxi = useSharedValue(0);
  const [flying, setFlying] = useState(false);
  const dragged = useRef(false);

  const begin = useCallback(() => {
    dragged.current = true;
    setFlying(true);
  }, []);
  const finish = useCallback(() => {
    setFlying(false);
    // The press that ends a drag on the web arrives just after it.
    setTimeout(() => (dragged.current = false), 60);
  }, []);
  const land = useCallback(() => {
    onLand(row.id);
  }, [onLand, row.id]);

  const touchDown = useCallback(() => {
    'worklet';
    armed.set(0);
    drag.set(
      withTiming(0, { duration: 190, easing: Easing.out(Easing.cubic) }, () => {
        scheduleOnRN(land);
      }),
    );
    taxi.set(
      withTiming(1, { duration: 420, easing: Easing.in(Easing.quad) }, (done) => {
        if (!done) return;
        taxi.set(0);
        scheduleOnRN(finish);
      }),
    );
  }, [armed, drag, finish, land, taxi]);

  const pan = usePanGesture({
    enabled,
    // @ts-expect-error -- taken, but not in the published type
    touchAction: SCROLLS,
    activeOffsetX: 14,
    failOffsetX: -12,
    failOffsetY: [-12, 12],
    onActivate: () => {
      'worklet';
      taxi.set(0);
      scheduleOnRN(begin);
    },
    onUpdate: (event) => {
      'worklet';
      drag.set(Math.max(0, event.translationX - 14));
      const over = drag.get() >= threshold ? 1 : 0;
      if (over !== armed.get()) {
        armed.set(over);
        scheduleOnRN(haptic.step);
      }
    },
    onDeactivate: (event) => {
      'worklet';
      if (!event.canceled && drag.get() >= threshold) {
        touchDown();
      } else {
        armed.set(0);
        drag.set(
          withSpring(0, SPRING, (done) => {
            // Cut short by a new drag, which now has the plane.
            if (done) scheduleOnRN(finish);
          }),
        );
      }
    },
  });

  const autoLand = useCallback(() => {
    if (!enabled) return;
    haptic.tap();
    if (reduced) {
      land();
      return;
    }
    begin();
    drag.set(
      withTiming(threshold, { duration: 460, easing: Easing.inOut(Easing.quad) }, (done) => {
        if (done) touchDown();
      }),
    );
  }, [begin, drag, enabled, land, reduced, threshold, touchDown]);

  const slide = useAnimatedStyle(() => {
    const over = Math.max(0, drag.get() - REVEAL);
    return { transform: [{ translateX: Math.min(drag.get(), REVEAL) + over * 0.12 }] };
  });

  const renderName = useCallback(
    (strip: ReactNode) => (
      <View style={{ width: name.pitch * nameCells, height: name.height, overflow: 'hidden' }}>
        {flying ? <LandTile armed={armed} height={name.height} word={words.flaps.hold} /> : null}
        <Animated.View style={[styles.slider, slide]}>{strip}</Animated.View>
      </View>
    ),
    [armed, flying, name.height, name.pitch, nameCells, slide, words],
  );

  const label = departure
    ? `${row.item.title}, ${row.status === 'next' ? 'next up' : `number ${row.position} in the queue`}`
    : `${row.item.title}, ${words.landed} ${dayMonthYear(row.item.doneAt)}`;

  return (
    <GestureDetector gesture={pan}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={
          departure ? `Opens the details. Hold, or swipe right, once ${words.landed}.` : undefined
        }
        accessibilityActions={enabled ? [{ name: 'land', label: words.land(row.item.title) }] : []}
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'land') autoLand();
        }}
        delayLongPress={420}
        onLongPress={departure ? autoLand : undefined}
        onPress={() => {
          if (dragged.current) return;
          haptic.tap();
          onOpen(row.id);
        }}
        style={({ pressed }) => ({ height: rowHeight, opacity: pressed && !flying ? 0.72 : 1 })}>
        <RowView text={text} metrics={metrics} renderName={departure ? renderName : undefined} />
        {flying ? (
          <Plane
            drag={drag}
            taxi={taxi}
            threshold={threshold}
            from={pad - 26}
            to={statusX + (status.pitch * 9) / 2 - 15}
            exit={width + 20}
            rowHeight={rowHeight}
            train={words.trains}
          />
        ) : null}
      </Pressable>
    </GestureDetector>
  );
});

type Shared = ReturnType<typeof useSharedValue<number>>;

function LandTile({ armed, height, word }: { armed: Shared; height: number; word: string }) {
  const lit = useAnimatedStyle(() => ({ opacity: withTiming(armed.get(), { duration: 90 }) }));
  return (
    <View style={[styles.land, { height, width: REVEAL - 4 }]}>
      <Text allowFontScaling={false} style={[styles.landText, { color: colour.landed }]}>
        {word}
      </Text>
      <Animated.View style={[StyleSheet.absoluteFill, styles.landLit, lit]}>
        <Text allowFontScaling={false} style={[styles.landText, { color: colour.ink }]}>
          {word}
        </Text>
      </Animated.View>
    </View>
  );
}

interface PlaneProps {
  drag: Shared;
  taxi: Shared;
  threshold: number;
  from: number;
  to: number;
  exit: number;
  rowHeight: number;
  /** On rails: it comes along the row and stops at the status. */
  train: boolean;
}

/** Comes in high on the left, loses height, and touches down on the status. */
function Plane({ drag, taxi, threshold, from, to, exit, rowHeight, train }: PlaneProps) {
  const top = rowHeight / 2 - 15;
  const plane = useAnimatedStyle(() => {
    const along = taxi.get() > 0 ? 1 : Math.min(1, drag.get() / threshold);
    const x = interpolate(along, [0, 1], [from, to]) + taxi.get() * (exit - to);
    const height = train ? 0 : interpolate(along, [0, 0.8, 1], [17, 5, 0]);
    // Nose down on the approach, a flare just before the wheels touch.
    const pitch = train ? 0 : interpolate(along, [0, 0.7, 0.88, 1], [9, 9, -5, 0]);
    return {
      opacity: interpolate(along, [0, 0.12], [0, 1], 'clamp') * (1 - Math.pow(taxi.get(), 4)),
      transform: [
        { translateX: x },
        { translateY: -height },
        { rotate: `${pitch}deg` },
        { scale: 1 + height * 0.012 },
      ],
    };
  });
  const shadow = useAnimatedStyle(() => {
    const along = taxi.get() > 0 ? 1 : Math.min(1, drag.get() / threshold);
    const x = interpolate(along, [0, 1], [from, to]) + taxi.get() * (exit - to);
    return {
      opacity: interpolate(along, [0, 0.12, 1], [0, 0.25, 0.7]) * (1 - taxi.get()),
      transform: [{ translateX: x + (1 - along) * 12 }, { translateY: 3 + (1 - along) * 9 }],
    };
  });
  if (train) {
    return (
      <Animated.View pointerEvents="none" style={[styles.plane, { top }, plane]}>
        <IconTrain size={30} color={colour.white} strokeWidth={1.8} />
      </Animated.View>
    );
  }
  return (
    <>
      <Animated.View pointerEvents="none" style={[styles.plane, { top }, shadow]}>
        <IconPlane size={30} color="#000" fill="#000" strokeWidth={1} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.plane, { top }, plane]}>
        <IconPlane size={30} color={colour.ink} fill={colour.white} strokeWidth={1.2} />
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  /** Opaque, so the LAND tile never shows through the gaps between flaps. */
  slider: { backgroundColor: colour.slot },
  land: {
    position: 'absolute',
    left: 0,
    top: 0,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: colour.landed,
    backgroundColor: '#0E2418',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  landLit: { backgroundColor: colour.landed, alignItems: 'center', justifyContent: 'center' },
  landText: { fontFamily: font.spaceMono.bold, fontSize: 15, letterSpacing: 1.5 },
  plane: { position: 'absolute', left: 0 },
});
