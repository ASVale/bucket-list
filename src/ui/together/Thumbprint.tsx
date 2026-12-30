import { useCallback, useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/forms/shared/haptics';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Ridges of a thumb, from the middle out, on a 120 × 150 pad. */
const RIDGES = [
  'M60 92Q58 78 60 68Q63 62 66 69Q68 82 65 98',
  'M51 96Q47 76 52 62Q60 50 70 60Q77 76 74 104',
  'M43 104Q36 78 43 57Q58 36 77 53Q87 74 83 110',
  'M36 112Q25 80 33 51Q55 22 85 46Q98 74 92 114',
  'M29 118Q14 78 24 43Q52 8 93 38Q109 72 101 114',
  'M56 108Q58 118 54 130M66 110Q68 122 65 134M76 114Q77 124 73 133',
  'M46 112Q48 122 44 130M86 118Q86 124 84 129',
  'M22 104Q6 66 20 34Q50 -4 98 28Q118 58 111 98',
];
const LENGTH = 260;
const HOLD_MS = 750;

/**
 * Press and hold to leave a thumbprint, ridge by ridge. Letting go early lifts
 * the ink off again. A screen reader sets it off with its ordinary double tap;
 * for anyone else who cannot hold, put a plain button beside it.
 */
export function Thumbprint({ colour, label, onDone, size = 150 }: {
  colour: string;
  label: string;
  onDone: () => void;
  size?: number;
}) {
  const reduced = useReducedMotion();
  const ink = useSharedValue(0);
  const down = useSharedValue(0);
  const finish = useCallback(() => {
    haptic.thud();
    onDone();
  }, [onDone]);
  useEffect(() => () => cancelAnimation(ink), [ink]);

  const pad = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.value * 0.05 }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      // Asked for by assistive technology only: see the note above.
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={finish}
      onPressIn={() => {
        haptic.tap();
        down.set(withTiming(1, { duration: 120 }));
        ink.set(
          withTiming(1, { duration: HOLD_MS * (1 - ink.get()), easing: Easing.linear }, (done) => {
            if (done) scheduleOnRN(finish);
          }),
        );
      }}
      onPressOut={() => {
        down.set(withTiming(0, { duration: 160 }));
        if (ink.get() < 1) ink.set(withTiming(0, { duration: 260 }));
      }}
      style={{ width: size, height: size * 1.16, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[styles.pad, { borderRadius: size * 0.46 }, pad]}>
        <Svg width={size * 0.8} height={size} viewBox="0 0 120 150">
          {RIDGES.map((d) => (
            <Path key={d} d={d} fill="none" stroke={colour} strokeWidth={4.4} strokeLinecap="round" opacity={0.2} />
          ))}
          {RIDGES.map((d, index) => (
            <Ridge key={d} d={d} index={index} ink={ink} colour={colour} plain={reduced} />
          ))}
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

function Ridge({ d, index, ink, colour, plain }: {
  d: string;
  index: number;
  ink: SharedValue<number>;
  colour: string;
  plain: boolean;
}) {
  const props = useAnimatedProps(() => {
    // Each ridge starts a little after the one inside it.
    const at = Math.max(0, Math.min(1, ink.value * 1.7 - index * 0.1));
    return plain
      ? { strokeDashoffset: 0, strokeOpacity: ink.value }
      : { strokeDashoffset: LENGTH * (1 - at), strokeOpacity: at > 0.01 ? 1 : 0 };
  });
  return (
    <AnimatedPath
      d={d}
      fill="none"
      stroke={colour}
      strokeWidth={4.8}
      strokeLinecap="round"
      strokeDasharray={`${LENGTH} ${LENGTH}`}
      animatedProps={props}
    />
  );
}

const styles = StyleSheet.create({
  pad: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFDF8',
    boxShadow: 'inset 0px 2px 7px rgba(50,38,16,0.22), 0px 1px 0px rgba(255,255,255,0.7)',
  },
});
