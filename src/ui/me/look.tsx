/** The Me pages: leaves of sage sugar paper, the colour of the Me divider card. */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';

import { TextButton } from '../sketch/buttons';
import { colors, space, type } from '../tokens';

export const sage = {
  paper: '#DBE4CE',
  /** Darker than pencil on white, so it still reads on green. */
  pencil: '#4C5643',
  rule: '#BCC9AB',
  shadow: 'rgba(44,54,30,0.24)',
} as const;

export function SagePaper() {
  return (
    <View pointerEvents="none" style={styles.paper}>
      <Grain opacity={0.2} frequency={0.55} blendMode="srcOver" style={styles.grain} />
    </View>
  );
}

/** A part of the page: its heading, perhaps a way further in, and what it holds. */
export function Part({ title, note, more, children, style }: {
  title: string;
  note?: string;
  more?: { label: string; spoken: string; onPress: () => void };
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {more ? <TextButton label={more.label} accessibilityLabel={more.spoken} onPress={more.onPress} style={styles.more} /> : null}
      </View>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { ...StyleSheet.absoluteFill, backgroundColor: sage.paper },
  grain: { opacity: 0.5 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, minHeight: 44 },
  title: { flexShrink: 1, fontFamily: font.inter.bold, fontSize: type.heading, lineHeight: 26, letterSpacing: -0.4, color: colors.ink },
  more: { alignSelf: 'center' },
  note: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 21, color: sage.pencil, marginTop: -4, marginBottom: space.md },
});
