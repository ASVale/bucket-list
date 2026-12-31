import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { score as formatScore } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { Sketch } from '../sketch/Sketch';
import { useWordSize } from '../sketch/useWordSize';
import { colors } from '../tokens';

const RING_DELAY = 180;
const LARGE = { width: 158, height: 104 };
const SMALL = { width: 98, height: 70 };
/** What the card's margins take from the window. */
const AROUND = 72;

/** A score out of 10 with a pencil ring round it. `ceremony` writes it on. */
export function ScoreMark({ value, ceremony = false }: { value: number; ceremony?: boolean }) {
  const reduced = useReducedMotion();
  const box = ceremony ? LARGE : SMALL;
  // On a small phone the figure stops growing when it fills the card.
  const { scale, width } = useWordSize();
  const grow = Math.max(1, Math.min(scale, (width - AROUND) / box.width));
  const size = useSharedValue(ceremony && !reduced ? 0.5 : 1);

  useEffect(() => {
    if (!ceremony) return;
    size.value = withSpring(1, { damping: 12, stiffness: 190 });
    // The ring closes on the number, and that is what lands.
    const timer = setTimeout(haptic.thud, reduced ? 0 : RING_DELAY + 360);
    return () => clearTimeout(timer);
  }, [ceremony, reduced, size]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: size.value }, { rotate: '-3deg' }] }));

  return (
    <View
      accessible
      accessibilityLabel={`Score ${formatScore(value)} out of 10`}
      style={[styles.box, { width: box.width * grow, height: box.height * grow }]}>
      <Animated.View style={style}>
        <Text maxFontSizeMultiplier={grow} style={[styles.value, ceremony ? styles.valueLarge : styles.valueSmall]}>
          {formatScore(value)}
        </Text>
      </Animated.View>
      <Sketch
        mark="ring"
        color={colors.ink}
        strokeWidth={ceremony ? 2.6 : 2}
        seed={3}
        drawAfter={ceremony ? RING_DELAY : undefined}
      />
      {ceremony ? (
        <Sketch mark="ring" color={colors.pencil} strokeWidth={1.2} seed={9} drawAfter={RING_DELAY + 200} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
  value: { fontFamily: font.mono.bold, color: colors.ink },
  valueLarge: { fontSize: 54, letterSpacing: -3 },
  valueSmall: { fontSize: 32, letterSpacing: -1.5 },
});
