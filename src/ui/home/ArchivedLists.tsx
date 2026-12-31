import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import type { Collection } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { colors, minTouch, space } from '../tokens';
import { ICONS } from './look';
import { Spine } from './Spine';

/** The archived lists of one tab, behind a quiet line at the foot of it. Nothing on them is lost. */
export function ArchivedLists({ archived, width, onOpened }: {
  archived: readonly Collection[];
  width: number;
  /** They are below the edge of the screen: whoever holds them scrolls to them. */
  onOpened?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  if (archived.length === 0) return null;
  const across = width >= 620 ? 2 : 1;
  const each = (width - (across - 1) * space.xl) / across;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Archived lists, ${archived.length}`}
        aria-expanded={open}
        onPress={() => {
          haptic.tap();
          setOpen(!open);
          if (!open) setTimeout(() => onOpened?.(), 60);
        }}
        style={({ pressed }) => [styles.line, { opacity: pressed ? 0.55 : 1 }]}>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>Archived lists ({archived.length})</Text>
        <Svg width={11} height={11} viewBox="4 4 16 16" style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
          <Path d={ICONS.on} fill="none" stroke={colors.pencil} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </Pressable>
      {open ? (
        <Animated.View entering={reduced ? undefined : FadeIn.duration(180)} style={styles.all}>
          {archived.map((collection) => (
            <View key={collection.id} style={[styles.row, { width: each }]}>
              <Spine collection={collection} width={each - 92} height={52} />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Restore ${collection.title}`}
                onPress={() => {
                  haptic.thud();
                  useStore.getState().unarchiveList(collection.id);
                }}
                style={({ pressed }) => [styles.restore, { opacity: pressed ? 0.55 : 1 }]}>
                <Text maxFontSizeMultiplier={1.35} style={styles.restoreText}>Restore</Text>
              </Pressable>
            </View>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8 },
  text: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: colors.pencil },
  all: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl, rowGap: 10, paddingTop: 6, paddingBottom: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  restore: { width: 84, minHeight: minTouch, alignItems: 'center', justifyContent: 'center' },
  restoreText: { fontFamily: font.inter.semibold, fontSize: 15, lineHeight: 20, color: colors.ink, textDecorationLine: 'underline' },
});
