import { Canvas, ColorMatrix, FractalNoise, Group, Path, Skia } from '@shopify/react-native-skia';
import { useCallback, useMemo } from 'react';
import { Platform, View } from 'react-native';
import { usePanGesture } from 'react-native-gesture-handler';
import {
  Easing,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '../shared/haptics';
import { colour } from './palette';

interface Dot {
  x: number;
  y: number;
}
interface Mote extends Dot {
  vx: number;
  vy: number;
  r: number;
  /** On the dust clock, in seconds. */
  born: number;
}

const LIFE = 0.95;
const MOST_MOTES = 90;
/** How much line is drawn between two scratches of the haptic. */
const SCRATCH = 17;
/** A finger may scroll the page from here. On the web the gesture has to say so itself: what the detector says is lost when the gesture is set again. */
const SCROLLS = Platform.OS === 'web' ? 'pan-y' : undefined;

const scratch = () => haptic.step();
const enough = () => haptic.tap();

export interface ChalkLineOptions {
  /** Where the finger may draw, in the box's own coordinates. */
  area: { x: number; y: number; w: number; h: number };
  /** How far the line must reach sideways to count. */
  need: number;
  enabled: boolean;
  onCrossed: () => void;
}

/**
 * The line that appears under the finger, and the dust that falls from it.
 * Everything here runs on the UI thread; React only hears about it when the
 * line is long enough and the finger lifts.
 */
export function useChalkLine({ area, need, enabled, onCrossed }: ChalkLineOptions) {
  const dots = useSharedValue<Dot[]>([]);
  const motes = useSharedValue<Mote[]>([]);
  const shown = useSharedValue(0);
  const clock = useSharedValue(0);
  const drawing = useSharedValue(false);
  const scratched = useSharedValue(0);
  const crossed = useSharedValue(false);
  const auto = useSharedValue(0);

  const shed = useCallback(
    (x: number, y: number, count: number, force: number) => {
      'worklet';
      const now = clock.value;
      const alive = motes.value.filter((mote) => now - mote.born < LIFE);
      for (let at = 0; at < count && alive.length < MOST_MOTES; at++) {
        const angle = Math.random() * Math.PI * 2;
        alive.push({
          x: x + (Math.random() - 0.5) * 6,
          y: y + (Math.random() - 0.5) * 6,
          vx: Math.cos(angle) * force * Math.random(),
          vy: Math.sin(angle) * force * 0.7 * Math.random() - force * 0.15,
          r: 0.6 + Math.random() * 1.3,
          born: now - Math.random() * 0.12,
        });
      }
      motes.set(alive);
      // Let the clock run on just long enough for this dust to land.
      clock.set(withTiming(now + 1.1, { duration: 1100, easing: Easing.linear }));
    },
    [clock, motes],
  );

  const press = useCallback(
    (x: number, y: number) => {
      'worklet';
      dots.set([{ x, y }]);
      shown.set(1);
      scratched.set(0);
      crossed.set(false);
      shed(x, y, 5, 24);
    },
    [crossed, dots, scratched, shed, shown],
  );

  const drag = useCallback(
    (x: number, y: number) => {
      'worklet';
      const line = dots.value;
      const last = line[line.length - 1];
      if (!last) return;
      const step = Math.hypot(x - last.x, y - last.y);
      if (step < 2.5 || line.length > 260) return;
      dots.set([...line, { x, y }]);
      shed(x, y + 2, 2, 20);
      const before = Math.floor(scratched.value / SCRATCH);
      scratched.set(scratched.value + step);
      if (Math.floor(scratched.value / SCRATCH) !== before) scheduleOnRN(scratch);
    },
    [dots, scratched, shed],
  );

  const reach = useCallback(() => {
    'worklet';
    let low = Infinity;
    let high = -Infinity;
    for (const dot of dots.value) {
      low = Math.min(low, dot.x);
      high = Math.max(high, dot.x);
    }
    return high - low;
  }, [dots]);

  const fade = useCallback(() => {
    'worklet';
    shown.set(
      withTiming(0, { duration: 260 }, (finished) => {
        if (finished) dots.set([]);
      }),
    );
  }, [dots, shown]);

  const pan = usePanGesture({
    enabled,
    // @ts-expect-error -- taken, but not in the published type
    touchAction: SCROLLS,
    activeOffsetX: [-9, 9],
    failOffsetY: [-14, 14],
    onActivate: (event) => {
      'worklet';
      drawing.set(true);
      // Start where the finger went down, not where the gesture was recognised.
      press(area.x + event.x - event.translationX, area.y + event.y - event.translationY);
    },
    onUpdate: (event) => {
      'worklet';
      if (!drawing.value) return;
      const x = Math.min(area.x + area.w + 4, Math.max(area.x - 4, area.x + event.x));
      const y = Math.min(area.y + area.h, Math.max(area.y - 14, area.y + event.y));
      drag(x, y);
      if (!crossed.value && reach() >= need) {
        crossed.set(true);
        scheduleOnRN(enough);
      }
    },
    onFinalize: () => {
      'worklet';
      if (!drawing.value) return;
      drawing.set(false);
      if (crossed.value) scheduleOnRN(onCrossed);
      else fade();
    },
  });

  // The same line, drawn for someone who holds the ring instead.
  const middle = area.y + area.h / 2;
  const from = area.x + (area.w - need * 1.5) / 2;
  const reachAcross = need * 1.5;
  useAnimatedReaction(
    () => auto.value,
    (at, before) => {
      if (at <= 0 || before === null || at === before) return;
      drag(from + reachAcross * at, middle + 6 - at * 11 + Math.sin(at * 11) * 2.2);
    },
  );
  const strikeAcross = useCallback(() => {
    'worklet';
    auto.set(0);
    press(from, middle + 6);
    auto.set(
      withTiming(1, { duration: 330, easing: Easing.inOut(Easing.quad) }, (finished) => {
        if (finished) scheduleOnRN(onCrossed);
      }),
    );
  }, [auto, from, middle, onCrossed, press]);

  const wipe = useCallback(() => {
    shown.set(0);
    dots.set([]);
  }, [dots, shown]);

  // `need` is a fair measure of how long the title is; the canvas needs neither.
  return useMemo(
    () => ({ pan, dots, motes, shown, clock, strikeAcross, shed, wipe, fade }),
    [pan, dots, motes, shown, clock, strikeAcross, shed, wipe, fade],
  );
}

export type ChalkLine = ReturnType<typeof useChalkLine>;

const [R, G, B] = Skia.Color(colour.white);
const TOOTH = [0, 0, 0, 0, R, 0, 0, 0, 0, G, 0, 0, 0, 0, B, 0, 0, 0, 7, -2.55];
const EDGE = { x: 14, y: 10, below: 90 };

/** The one live canvas on the board: small, and still unless chalk is moving. */
export function ChalkCanvas({ line, w, h }: { line: ChalkLine; w: number; h: number }) {
  const { dots, motes, shown, clock } = line;
  const stroke = useDerivedValue(() => {
    const path = Skia.PathBuilder.Make();
    const points = dots.value;
    if (points.length > 0) path.moveTo(points[0].x, points[0].y);
    for (let at = 1; at < points.length; at++) {
      const [a, b] = [points[at - 1], points[at]];
      path.quadTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
    if (points.length > 1) path.lineTo(points[points.length - 1].x, points[points.length - 1].y);
    const built = path.build();
    path.dispose();
    return built;
  });
  const dust = useDerivedValue(() => {
    const path = Skia.PathBuilder.Make();
    const now = clock.value;
    for (const mote of motes.value) {
      const age = now - mote.born;
      if (age < 0 || age >= LIFE) continue;
      path.addCircle(
        mote.x + mote.vx * age,
        mote.y + mote.vy * age + 150 * age * age,
        mote.r * (1 - (age / LIFE) * 0.75),
      );
    }
    const built = path.build();
    path.dispose();
    return built;
  });
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: -EDGE.x, top: -EDGE.y, width: w + EDGE.x * 2, height: h + EDGE.y + EDGE.below }}>
      <Canvas style={{ flex: 1 }}>
        <Group transform={[{ translateX: EDGE.x }, { translateY: EDGE.y }]}>
          <Group opacity={shown}>
            <Path path={stroke} style="stroke" strokeWidth={13} strokeCap="round" strokeJoin="round" color="rgba(244,241,232,0.13)" />
            <Path path={stroke} style="stroke" strokeWidth={6.5} strokeCap="round" strokeJoin="round">
              <FractalNoise freqX={0.55} freqY={0.55} octaves={2} seed={3} />
              <ColorMatrix matrix={TOOTH} />
            </Path>
            <Path path={stroke} style="stroke" strokeWidth={2.6} strokeCap="round" strokeJoin="round" color="rgba(244,241,232,0.8)" />
          </Group>
          <Path path={dust} color="rgba(244,241,232,0.85)" />
        </Group>
      </Canvas>
    </View>
  );
}
