import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Grain } from '@/forms/shared/Grain';
import { font } from '@/theme/fonts';

import { TextButton } from '../sketch/buttons';
import { colors, space } from '../tokens';

/** The paper every Discover page is on. */
export function Paper({ color = colors.paper }: { color?: string }) {
  return (
    <View pointerEvents="none" style={[styles.paper, { backgroundColor: color }]}>
      <Grain opacity={0.14} frequency={0.7} blendMode="srcOver" style={styles.grain} />
    </View>
  );
}

/** The name of a part of the page, with a way to the rest of it. */
export function PartHead({ title, note, more, moreLabel, onMore }: {
  title: string;
  note?: string;
  more?: string;
  /** Spoken instead of `more`. */
  moreLabel?: string;
  onMore?: () => void;
}) {
  return (
    <View style={styles.head}>
      <View style={styles.row}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {more && onMore ? <TextButton label={more} accessibilityLabel={moreLabel} onPress={onMore} /> : null}
      </View>
      {note ? <Text style={styles.note}>{note}</Text> : null}
    </View>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <Text style={styles.plain}>{children}</Text>;
}

const styles = StyleSheet.create({
  paper: { ...StyleSheet.absoluteFill },
  grain: { opacity: 0.5 },
  head: { marginTop: space.xxl, marginBottom: space.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md, minHeight: 44 },
  title: { flexShrink: 1, fontFamily: font.inter.bold, fontSize: 21, lineHeight: 27, letterSpacing: -0.5, color: colors.ink },
  note: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 20, color: colors.pencil, marginTop: -4 },
  plain: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: colors.pencil },
});
