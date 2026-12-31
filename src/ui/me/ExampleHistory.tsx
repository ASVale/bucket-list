import { StyleSheet, Text, View } from 'react-native';

import { useCountsExamples } from '@/state/rewards';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { colors, space } from '../tokens';

/** Said on Me for as long as the example lists are counted as the person's own. */
export function ExampleHistory() {
  if (!useCountsExamples()) return null;
  return (
    <View style={styles.tape}>
      <Text style={styles.text} maxFontSizeMultiplier={PLAIN}>Showing example history</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tape: { alignSelf: 'center', backgroundColor: colors.highlighter, paddingHorizontal: space.md, paddingVertical: 4, marginBottom: -12, transform: [{ rotate: '-0.8deg' }], boxShadow: '1px 2px 3px rgba(50,40,20,0.2)' },
  text: { fontFamily: font.mono.medium, fontSize: 13, lineHeight: 18, color: colors.ink },
});
