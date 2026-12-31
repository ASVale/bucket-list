import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { font } from '@/theme/fonts';
import { grown, PAINTED } from '@/ui/a11y/textScale';

import { haptic } from '../shared/haptics';
import { palette } from './palette';
import type { VialWords } from './wording';

export type Pool = 'todo' | 'both';

const CHOICES: Pool[] = ['todo', 'both'];

/**
 * Which waters the droplet may fall into: a glass tube lying on its side, half
 * full for new waters only, run right through for any of them.
 */
export function PoolSwitch({
  pool,
  words,
  onChange,
  reduced,
}: {
  pool: Pool;
  words: VialWords['pools'];
  onChange: (pool: Pool) => void;
  reduced: boolean;
}) {
  const text = grown(useWindowDimensions().fontScale, PAINTED);
  const share = useSharedValue(pool === 'both' ? 1 : 0.5);
  useEffect(() => {
    const to = pool === 'both' ? 1 : 0.5;
    share.set(reduced ? withTiming(to, { duration: 1 }) : withSpring(to, { damping: 13, stiffness: 120 }));
  }, [pool, reduced, share]);
  const water = useAnimatedStyle(() => ({ width: `${Math.min(1, share.value) * 100}%` }));

  return (
    <View accessibilityRole="radiogroup" style={[styles.tube, { width: 232 * text }]}>
      <Animated.View style={[styles.water, water]}>
        <View style={styles.meniscus} />
      </Animated.View>
      <View pointerEvents="none" style={styles.shine} />
      {CHOICES.map((choice) => {
        const [name, says] = words[choice];
        const under = choice === 'todo' || pool === 'both';
        return (
          <Pressable
            key={choice}
            accessibilityRole="radio"
            accessibilityLabel={says}
            aria-checked={pool === choice}
            onPress={() => {
              haptic.tap();
              onChange(choice);
            }}
            style={styles.choice}>
            <Text
              maxFontSizeMultiplier={PAINTED}
              style={[
                styles.name,
                { color: under ? '#fff' : palette.soft },
                pool === choice && styles.chosen,
              ]}>
              {name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tube: {
    alignSelf: 'center',
    maxWidth: '100%',
    height: 30,
    flexDirection: 'row',
    borderRadius: 15,
    borderWidth: 1.5,
    borderColor: palette.glass,
    backgroundColor: 'rgba(255,255,255,0.55)',
    boxShadow: '1px 2px 4px rgba(23, 59, 68, 0.16)',
  },
  water: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 13,
    backgroundColor: '#1F7680',
    overflow: 'hidden',
  },
  meniscus: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: 'rgba(190, 236, 234, 0.75)',
  },
  shine: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 3,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  // 44 down, standing proud of the tube above and below.
  choice: { flex: 1, height: 44, marginTop: -8.5, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.inter.medium, fontSize: 12.5 },
  chosen: { fontFamily: font.inter.semibold, textDecorationLine: 'underline' },
});
