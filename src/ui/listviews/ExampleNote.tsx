import { StyleSheet, Text, View } from 'react-native';

import { examplesOn, type Tracker } from '@/core';
import { useCountsExamples } from '@/state/rewards';
import { font } from '@/theme/fonts';

import { colors, space } from '../tokens';

/** Over the figures of an example list, so that nobody takes them for their own. */
export function ExampleNote({ tracker }: { tracker: Tracker }) {
  const counted = useCountsExamples();
  const came = examplesOn(tracker);
  if (came === 0) return null;
  return (
    <View style={styles.row} accessible>
      <View style={styles.tag}>
        <Text style={styles.tagText} maxFontSizeMultiplier={1.3}>Example</Text>
      </View>
      <Text style={styles.text} maxFontSizeMultiplier={1.3}>
        {came === 1 ? 'One of these came' : `${came} of these came`} ready ticked with the list. {counted ? 'For now they are counted as yours.' : 'Only what you tick counts as yours.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.md },
  tag: { backgroundColor: colors.highlighter, paddingHorizontal: 7, paddingVertical: 1, transform: [{ rotate: '-1.5deg' }] },
  tagText: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 18, color: colors.ink },
  text: { flex: 1, maxWidth: 560, fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
});
