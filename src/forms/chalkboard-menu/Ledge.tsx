import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { haptic } from '../shared/haptics';
import { Chalk, Mark } from './Drawn';
import { ems } from './hand';
import type { BoardLayout } from './layout';
import { ringSheet, underlineSheet } from './marks';
import { colour } from './palette';
import { BELL, bellSheet, eraserSheet, plungerSheet, signSheet, stubSheet } from './room';

export interface Bell {
  /** What the sign beside it says, on two lines. */
  sign: [string, string];
  label: string;
  disabled: boolean;
  onRing: () => void;
}

/** What stands on the ledge: chalks, the eraser unless it is in use, and the bell. */
export function Ledge({ layout, eraserAway, bell }: { layout: BoardLayout; eraserAway: boolean; bell: Bell | null }) {
  const { height, width, ledgeH, side, scale, grown } = layout;
  const shelfY = height - ledgeH;
  const gone = useSharedValue(0);
  useEffect(() => {
    gone.value = withTiming(eraserAway ? 1 : 0, { duration: eraserAway ? 80 : 260 });
  }, [eraserAway, gone]);
  const eraser = useAnimatedStyle(() => ({ opacity: 1 - gone.value, transform: [{ translateY: gone.value * -16 }] }));
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 1 }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: side + 4, top: shelfY - 9 }, eraser]}>
        <Mark sheet={eraserSheet()} style={{ transform: [{ rotate: '-1.5deg' }] }} />
      </Animated.View>
      <Mark sheet={stubSheet(colour.pink, 21)} x={side + 72} y={shelfY + 11} style={{ transform: [{ rotate: '9deg' }] }} />
      <Mark sheet={stubSheet('#FFFFFF', 27)} x={side + 30} y={shelfY + 14.5} style={{ transform: [{ rotate: '-4deg' }] }} />
      {width >= 360 ? <Mark sheet={stubSheet(colour.yellow, 16)} x={side + 95} y={shelfY + 7} style={{ transform: [{ rotate: '-14deg' }] }} /> : null}
      {bell ? <ServiceBell bell={bell} right={side + 2} bottom={ledgeH - 17} scale={scale} grown={grown} /> : null}
    </View>
  );
}

function ServiceBell({ bell, right, bottom, scale, grown }: { bell: Bell; right: number; bottom: number; scale: number; grown: number }) {
  const still = useReducedMotion();
  const push = useSharedValue(0);
  const ring = useSharedValue(0);
  const plunger = useAnimatedStyle(() => ({ transform: [{ translateY: push.value * 4 }] }));
  const dome = useAnimatedStyle(() => ({ transform: [{ rotate: `${ring.value}deg` }] }));
  const signH = Math.round(52 * grown);
  const signW = Math.round(Math.max(ems(bell.sign[0]) * 21, ems(bell.sign[1]) * 17) * scale + 26);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={bell.label}
      disabled={bell.disabled}
      onPressIn={() => {
        push.value = withTiming(1, { duration: 50 });
      }}
      onPressOut={() => {
        push.value = withSpring(0, { damping: 9, stiffness: 420 });
      }}
      onPress={() => {
        haptic.tap();
        if (!still) {
          ring.value = withSequence(
            withTiming(-2.6, { duration: 40 }), withTiming(2.2, { duration: 55 }),
            withTiming(-1.5, { duration: 60 }), withTiming(0.9, { duration: 65 }), withTiming(0, { duration: 80 }),
          );
        }
        bell.onRing();
      }}
      hitSlop={{ top: 6, bottom: 12, right: 8 }}
      style={{ position: 'absolute', right, bottom, flexDirection: 'row', alignItems: 'flex-end' }}>
      <View style={{ width: signW, height: signH, alignItems: 'center', justifyContent: 'center', marginRight: 2, marginBottom: 2, transform: [{ rotate: '-2deg' }] }}>
        <Mark sheet={signSheet(signW, signH, 'bell')} x={0} y={0} />
        <Chalk size={21 * scale} tone={colour.yellow} style={{ marginBottom: -7 * grown, marginTop: -2 }}>{bell.sign[0]}</Chalk>
        <Chalk size={17 * scale} weight="semibold" tone={colour.dusty}>{bell.sign[1]}</Chalk>
      </View>
      <Animated.View style={[{ width: BELL.w, height: BELL.h, transformOrigin: 'bottom' }, dome]}>
        <Animated.View style={[{ position: 'absolute', left: BELL.w / 2 - 8, top: 0 }, plunger]}>
          <Mark sheet={plungerSheet()} />
        </Animated.View>
        <Mark sheet={bellSheet()} x={0} y={0} />
      </Animated.View>
    </Pressable>
  );
}

/** Chalked on the lip: which dishes the bell may bring back. */
export function PoolStrip({ layout, options, shorter, chosen, onChoose }: {
  layout: BoardLayout; options: string[]; shorter: string[]; chosen: number; onChoose: (index: number) => void;
}) {
  const { width, height, ledgeH, shelfH, lipH, scale, grown } = layout;
  const size = 21 * scale;
  const stripH = Math.round(38 * grown);
  const across = (texts: string[]) => texts.map((text) => Math.round(ems(text) * size + 38));
  const tight = grown > 1 && options.length > 1 && across(options).reduce((sum, each) => sum + each, 16) > width - 12;
  const written = tight ? shorter : options;
  const widths = across(written);
  const w = widths.reduce((sum, each) => sum + each, 0) + (options.length > 1 ? 16 : 12);
  const single = options.length === 1;
  return (
    <View
      accessibilityRole={single ? undefined : 'radiogroup'}
      accessibilityLabel={single ? undefined : 'What the bell may pick'}
      style={{ position: 'absolute', left: (width - w) / 2, top: height - ledgeH + shelfH + (lipH - stripH) / 2 + 2, width: w, height: stripH, zIndex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
      <Mark sheet={signSheet(w, stripH, 'strip')} x={0} y={0} />
      {options.map((option, index) => {
        const on = index === chosen;
        const rule = underlineSheet(widths[index] - 26, false);
        return (
          <Pressable
            key={option}
            disabled={single}
            accessibilityRole={single ? 'text' : 'radio'}
            accessibilityLabel={option}
            aria-checked={single ? undefined : on}
            hitSlop={{ bottom: 5 }}
            onPress={() => {
              haptic.tap();
              onChoose(index);
            }}
            style={{ width: widths[index], height: Math.max(44, stripH), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
            {single ? null : <Mark sheet={on ? ringSheet(11, colour.yellow, 3.6) : ringSheet(11, colour.dusty, 1.5)} />}
            <View>
              <Chalk size={size} weight={on ? 'bold' : 'semibold'} tone={on && !single ? colour.yellow : colour.dusty}>{written[index]}</Chalk>
              {on && !single ? <Mark sheet={rule} x={0} y={size * 1.06} style={{ opacity: 0.7 }} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
