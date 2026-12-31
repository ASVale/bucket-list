import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, ReduceMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { colors, space } from '../tokens';

const KRAFT = '#E2C797';
const BROWN = '#4A3414';

/**
 * Stands in for the email that is not sent: a slip in an envelope. Says so in
 * as many words. Only shown when the backend has a demo inbox.
 */
export function DemoInbox({ code, onUse }: { code: string; onUse: () => void }) {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  return (
    <Animated.View key={code} entering={FadeInUp.duration(320).delay(220).reduceMotion(ReduceMotion.System)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Demo inbox. No email is sent in this preview. Your code is ${[...code].join(' ')}. Fill it in.`}
        onPress={() => {
          haptic.tap();
          onUse();
        }}
        style={({ pressed }) => [
          styles.envelope,
          { transform: [{ rotate: '-0.7deg' }, { translateY: pressed ? 2 : 0 }] },
        ]}>
        <Svg width={34} height={26} viewBox="0 0 34 26" style={styles.flap}>
          <Path
            d="M1.5 2H32.5V24H1.5ZM1.5 2L17 14.5L32.5 2"
            fill="none"
            stroke="#7A5A2C"
            strokeWidth={1.7}
            strokeLinejoin="round"
          />
        </Svg>
        <View style={styles.words}>
          <Text style={styles.label} maxFontSizeMultiplier={PLAIN}>
            Demo inbox
          </Text>
          <Text style={styles.honest}>No email is sent in this preview.</Text>
          <View style={styles.slip}>
            <Text style={styles.yours}>Your code is</Text>
            <Text style={styles.code} maxFontSizeMultiplier={PLAIN}>
              {spaced}
            </Text>
          </View>
          <Text style={styles.tap}>Tap to fill it in</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  envelope: {
    flexDirection: 'row',
    gap: space.md,
    padding: space.lg,
    backgroundColor: KRAFT,
    borderRadius: 3,
    maxWidth: 400,
    boxShadow: '2px 5px 10px rgba(50,40,20,0.22)',
  },
  flap: { marginTop: 2 },
  words: { flex: 1 },
  label: { fontFamily: font.mono.bold, fontSize: 14, lineHeight: 19, color: BROWN },
  honest: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: BROWN },
  slip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    columnGap: space.sm,
    marginTop: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    backgroundColor: colors.card,
    boxShadow: '1px 1px 3px rgba(50,40,20,0.25)',
  },
  yours: { fontFamily: font.inter.regular, fontSize: 14, color: colors.ink },
  code: { fontFamily: font.mono.bold, fontSize: 22, lineHeight: 28, color: colors.ink },
  tap: {
    fontFamily: font.inter.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: BROWN,
    marginTop: space.sm,
    textDecorationLine: 'underline',
  },
});
