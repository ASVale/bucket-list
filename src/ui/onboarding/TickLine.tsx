import { Pressable, StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';

import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { PencilTick } from './PencilTick';

/** A sentence to agree to, with a box to tick. Never ticked beforehand. */
export function TickLine({
  label,
  on,
  onChange,
  wrong = false,
  radio = false,
  note,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
  wrong?: boolean;
  /** One of several, of which exactly one is chosen. */
  radio?: boolean;
  note?: string;
}) {
  return (
    <Pressable
      accessibilityRole={radio ? 'radio' : 'checkbox'}
      aria-checked={on}
      accessibilityLabel={note ? `${label}. ${note}` : label}
      onPress={() => {
        haptic.step();
        onChange(radio || !on);
      }}
      style={({ pressed }) => [styles.line, { opacity: pressed ? 0.6 : 1 }]}>
      <View style={styles.box}>
        <Sketch
          mark={radio ? 'ring' : 'box'}
          seed={label.length}
          color={wrong ? colors.margin : colors.ink}
          strokeWidth={wrong ? 2.2 : 1.6}
        />
        {on ? <PencilTick size={34} /> : null}
      </View>
      <View style={styles.words}>
        <Text style={styles.label}>{label}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { minHeight: minTouch, flexDirection: 'row', gap: space.md, alignItems: 'center', paddingVertical: 6 },
  box: { width: 28, height: 28 },
  words: { flex: 1 },
  label: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 22, color: colors.ink },
  note: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: '#5E594F' },
});
