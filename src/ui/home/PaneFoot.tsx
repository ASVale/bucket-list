import { Pressable, StyleSheet, Text, View } from 'react-native';

import { examplesOn, type Collection } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { colors, minTouch } from '../tokens';
import { ArchivedLists } from './ArchivedLists';

/** The quiet lines at the end of a tab: which lists are examples, putting them in order, and the archived ones. */
export function PaneFoot({ lists, archived, width, onArrange, onOpened }: {
  lists: readonly Collection[];
  archived: readonly Collection[];
  width: number;
  onArrange: () => void;
  onOpened?: () => void;
}) {
  const examples = useStore((state) => lists.filter(({ id }) => examplesOn(state.trackers[id]) > 0).length);
  return (
    <View style={styles.foot}>
      {examples > 0 ? (
        <Text maxFontSizeMultiplier={PLAIN} style={styles.note}>
          {lists.length === 1 ? 'This is an example' : examples === lists.length ? 'These are examples' : examples === 1 ? 'One of these is an example' : `${examples} of these are examples`}, with a few things ticked to show you how {examples === 1 ? 'it looks' : 'they look'}.
        </Text>
      ) : null}
      {lists.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Move, pin or archive your lists"
          onPress={() => {
            haptic.tap();
            onArrange();
          }}
          style={({ pressed }) => [styles.line, { opacity: pressed ? 0.55 : 1 }]}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>Move, pin or archive lists</Text>
        </Pressable>
      ) : null}
      <ArchivedLists archived={archived} width={width} onOpened={onOpened} />
    </View>
  );
}

const styles = StyleSheet.create({
  foot: { marginTop: 4 },
  note: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: colors.pencil, maxWidth: 420, marginBottom: 6 },
  line: { minHeight: minTouch, justifyContent: 'center', alignSelf: 'flex-start' },
  text: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: colors.pencil },
});
