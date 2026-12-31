import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChromeButton } from '@/forms/shared/ChromeButton';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { BucketLoad } from '../brand/BucketLoad';
import { fitSize } from '../launcher/format';
import { colors } from '../tokens';
import { useLarger } from './larger';

interface OpeningProps {
  title: string;
  /** How the list stands: "12 of 30 watched". */
  line?: string;
  /** The colour of what is being fetched, and whether writing on it is light. */
  backdrop: string;
  light: boolean;
  width: number;
  onBack: () => void;
}

/**
 * What holds the place of a view that is still being fetched: its own colour,
 * whose it is, and the way back, so that a screen never opens on nothing. The logo is written while it waits.
 */
export function Opening({ title, line, backdrop, light, width, onBack }: OpeningProps) {
  const insets = useSafeAreaInsets();
  const { lines } = useLarger();
  const ink = light ? '#F6E9C9' : colors.ink;
  return (
    <View style={[styles.fill, { backgroundColor: backdrop, paddingTop: insets.top + 8 }]}>
      <View style={styles.bar}>
        <ChromeButton kind="back" onPress={onBack} color={ink} />
        <View style={styles.words}>
          <Text
            accessibilityRole="header"
            numberOfLines={lines(2)}
            maxFontSizeMultiplier={PLAIN}
            style={[styles.title, { color: ink, fontSize: fitSize(title, width - 120, 0.56, 18, 24) }]}>
            {title}
          </Text>
          {line ? (
            <Text numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN} style={[styles.line, { color: ink }]}>
              {line}
            </Text>
          ) : null}
        </View>
        <View style={styles.balance} />
      </View>
      <BucketLoad label={`Opening ${title}`} quiet size={112} dark={light} style={styles.load} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  /** In the middle of what is left, a little high, as the eye has it. */
  load: { flex: 1, paddingBottom: '22%' },
  bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  words: { flex: 1, minWidth: 0, alignItems: 'center' },
  title: { fontFamily: font.inter.bold, letterSpacing: -0.4, textAlign: 'center' },
  line: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 18, opacity: 0.85 },
  balance: { width: 40 },
});
