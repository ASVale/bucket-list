import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Sketch } from '../sketch/Sketch';
import { colors } from '../tokens';

/** The next list, not written yet: a pencilled outline on the desk. */
export function BlankCard({ width, height }: { width: number; height: number }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Start another list"
      onPress={() => {
        haptic.tap();
        router.push('/new');
      }}
      style={({ pressed }) => [
        styles.card,
        { width, height, backgroundColor: pressed ? colors.card : 'rgba(255,253,248,0.5)' },
      ]}>
      <Sketch mark="box" color={colors.pencil} dashed seed={5} />
      <Text style={styles.plus} allowFontScaling={false}>
        +
      </Text>
      <Text style={styles.text} maxFontSizeMultiplier={PLAIN}>
        Another list
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', justifyContent: 'center', borderRadius: 4, transform: [{ rotate: '-0.8deg' }] },
  plus: { fontFamily: font.inter.medium, fontSize: 30, lineHeight: 34, color: colors.ink },
  text: { fontFamily: font.inter.medium, fontSize: 13, lineHeight: 17, color: colors.ink, textAlign: 'center' },
});
