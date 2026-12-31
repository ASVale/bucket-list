import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { ink } from './palette';

/**
 * The randomiser: the brass bell that stands on a counter. Press it and it
 * rocks on its base, the map goes round a few places, and stops at one.
 */
interface Props {
  label: string;
  /** On the card in front of it. */
  text: string;
  hint: string;
  /** Goes up by one each time it is rung, so that it rocks again. */
  rung: number;
  disabled?: boolean;
  onPress(): void;
}

export default function Bell({ label, text, hint, rung, disabled, onPress }: Props) {
  const reduced = useReducedMotion();
  const rock = useSharedValue(0);
  useEffect(() => {
    if (rung === 0 || reduced) return;
    const to = (degrees: number, ms: number) => withTiming(degrees, { duration: ms, easing: Easing.inOut(Easing.quad) });
    rock.set(withSequence(to(-11, 70), to(9, 110), to(-6, 110), to(4, 100), to(-2, 90), to(0, 90)));
  }, [rung, reduced, rock]);
  const rocking = useAnimatedStyle(() => ({ transform: [{ translateY: 20 }, { rotate: `${rock.value}deg` }, { translateY: -20 }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={() => {
        haptic.thud();
        onPress();
      }}
      style={({ pressed }) => [styles.button, pressed && styles.pressed, disabled && styles.off]}>
      <Animated.View style={rocking}>
        <Svg width={62} height={50} viewBox="0 0 62 50">
          <Ellipse cx={32} cy={44.5} rx={27} ry={5} fill="rgba(20,12,8,0.4)" />
          <Ellipse cx={31} cy={41.5} rx={26} ry={5.6} fill="#241812" />
          <Ellipse cx={31} cy={39.6} rx={24.5} ry={4.8} fill="#3A2A20" />
          <Path d="M9.5 39C9.5 21 19 10.5 31 10.5S52.5 21 52.5 39c-6 3.4-37 3.4-43 0z" fill={ink.brass} stroke={ink.brassDeep} strokeWidth={1.2} strokeLinejoin="round" />
          <Path d="M9.8 37.2c8 3.2 34.4 3.2 42.4 0" stroke={ink.brassDeep} strokeWidth={1.1} fill="none" />
          <Path d="M17 31c1-8 5-14 10.5-16.4" stroke={ink.brassLight} strokeWidth={2.6} strokeLinecap="round" fill="none" />
          <Path d="M44.5 34c0.6-5-0.4-9.6-2.6-13" stroke={ink.brassDeep} strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.55} />
          <Rect x={28.4} y={5} width={5.2} height={7} rx={1.4} fill={ink.brassDeep} />
          <Ellipse cx={31} cy={4.6} rx={4.4} ry={2.6} fill={ink.brass} stroke={ink.brassDeep} strokeWidth={1} />
        </Svg>
      </Animated.View>
      <View style={styles.tag}>
        <Text maxFontSizeMultiplier={PAINTED} numberOfLines={1} style={styles.tagText}>{text.toUpperCase()}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { minWidth: 70, height: 72, alignItems: 'center', justifyContent: 'flex-end' },
  pressed: { transform: [{ translateY: 2 }] },
  off: { opacity: 0.45 },
  tag: {
    marginTop: -3,
    paddingHorizontal: 7,
    paddingVertical: 1,
    backgroundColor: ink.card,
    borderWidth: 1,
    borderColor: ink.sepia,
    borderRadius: 1.5,
    transform: [{ rotate: '-2deg' }],
  },
  tagText: { fontFamily: font.sofia.bold, fontSize: 11, lineHeight: 14, letterSpacing: 1.5, color: ink.sepia },
});
