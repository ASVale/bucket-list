import IconPlus from '@tabler/icons-react-native/IconPlus';
import type { ReactElement } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ItemView } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { TextButton } from '@/ui/sketch/buttons';
import { colors, minTouch, space } from '@/ui/tokens';

/** Something that may be what is meant, and the one thing pressing it does. */
export function FoundLine({ item, does, label, plus = false, picture, onPress }: {
  item: Pick<ItemView, 'title' | 'subtitle'>;
  does: string;
  label: string;
  plus?: boolean;
  /** Its poster or cover. Null keeps the place for one that is coming, or that there is not. */
  picture?: ReactElement | null;
  onPress(): void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.line, pressed && styles.pressed]}>
      {picture === undefined ? null : <View style={styles.picture}>{picture}</View>}
      <View style={styles.words}>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.title}>
          {item.title}
          {item.subtitle ? <Text style={styles.subtitle}>{`  ${item.subtitle}`}</Text> : null}
        </Text>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.does}>{does}</Text>
      </View>
      {plus ? <IconPlus size={20} strokeWidth={1.8} color={colors.ink} /> : null}
    </Pressable>
  );
}

/** Something this sheet has just put on the list. */
export function AddedLine({ title, how, onUndo, onNot }: { title: string; how?: string; onUndo(): void; onNot?: () => void }) {
  return (
    <View style={styles.line}>
      <View style={styles.words}>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.title}>{title}</Text>
        {how ? <Text maxFontSizeMultiplier={PLAIN} style={styles.how}>{how}</Text> : null}
        {onNot ? <TextButton label="Not this one" accessibilityLabel={`${title} is not ${how}`} onPress={onNot} style={styles.not} /> : null}
      </View>
      <TextButton label="Undo" accessibilityLabel={`Undo adding ${title}`} onPress={onUndo} style={styles.undo} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm,
    borderBottomWidth: 1, borderBottomColor: colors.rule,
  },
  pressed: { backgroundColor: colors.paper },
  words: { flex: 1, minWidth: 0 },
  picture: { width: 36, height: 54, overflow: 'hidden', backgroundColor: colors.paper },
  title: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 21, color: colors.ink },
  subtitle: { fontFamily: font.inter.regular, fontSize: 14, color: colors.pencil },
  does: {
    fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: colors.ink,
    textDecorationLine: 'underline', textDecorationColor: colors.faint,
  },
  how: { fontFamily: font.inter.regular, fontSize: 13, lineHeight: 18, color: colors.pencil },
  not: { alignSelf: 'flex-start' },
  undo: { minWidth: minTouch, alignItems: 'flex-end', alignSelf: 'center' },
});
