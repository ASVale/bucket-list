import { StyleSheet, Text, View } from 'react-native';

import { font } from '@/theme/fonts';

import { colors, space } from '../tokens';
import { useDraft } from './draft';
import { KindChoice } from './kinds';
import { OrderChoice } from './OrderChoice';
import type { Settled } from './topics';
import { SampleLine, WordsSentence, WordSuggestions } from './Words';

export function SortStep({ settled }: { settled: Settled }) {
  const { setKind, setRanked, setWording } = useDraft.getState();
  const first = useDraft((state) => state.items[0]?.title);
  return (
    <View>
      <KindChoice value={settled.kind} onChange={setKind} />
      <Text style={styles.heading} accessibilityRole="header">
        Does the order matter?
      </Text>
      <OrderChoice value={settled.ranked} onChange={setRanked} />
      <Text style={styles.heading} accessibilityRole="header">
        In your words
      </Text>
      <WordsSentence value={settled.wording} onChange={setWording} />
      <WordSuggestions topic={settled.topic} value={settled.wording} onChange={setWording} />
      <SampleLine title={first ?? settled.topic.example} wording={settled.wording} />
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: font.inter.semibold, fontSize: 18, color: colors.ink, marginTop: space.xl, marginBottom: space.sm },
});
