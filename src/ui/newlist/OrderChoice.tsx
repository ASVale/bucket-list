import { Pressable, StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { Sketch } from '../sketch/Sketch';
import { colors, space } from '../tokens';

const ANSWERS = [
  { ranked: true, title: 'Yes', text: 'I’ll drag the best to the top' },
  { ranked: false, title: 'No', text: 'Any of them will do' },
] as const;

/** Whether the list is ranked. The answer is ringed, as on a paper form. */
export function OrderChoice({ value, onChange }: { value: boolean; onChange: (ranked: boolean) => void }) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Does the order matter?">
      {ANSWERS.map(({ ranked, title, text }) => {
        const on = ranked === value;
        return (
          <Pressable
            key={title}
            accessibilityRole="radio"
            aria-checked={on}
            accessibilityLabel={`${title}. ${text}`}
            onPress={() => {
              haptic.step();
              onChange(ranked);
            }}
            style={styles.answer}>
            <View style={styles.word}>
              {on ? <Sketch key="ring" mark="ring" color={colors.ink} strokeWidth={2} seed={title.length + 2} drawAfter={0} /> : null}
              <Text style={[styles.title, !on && { color: colors.pencil }]}>{title}</Text>
            </View>
            <Text style={styles.text}>{text}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.lg },
  answer: { flex: 1, minHeight: 64 },
  word: { alignSelf: 'flex-start', minWidth: 62, minHeight: 40, alignItems: 'center', justifyContent: 'center', marginLeft: -8 },
  title: { fontFamily: font.inter.bold, fontSize: 18, color: colors.ink },
  text: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: colors.pencil },
});
