import { Pressable, StyleSheet, Text, View } from 'react-native';

import { examplesOn, type Collection } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { useContentWidth } from '../shell/room';
import { colors, minTouch } from '../tokens';
import { ArchivedLists } from './ArchivedLists';
import { BOTH_FROM } from './look';
import { startList } from './startList';

/** The quiet lines at the end of a tab: which lists are examples, putting them in order, and the archived ones. */
export function PaneFoot({ lists, archived, width, errands = false, onArrange, onOpened }: {
  lists: readonly Collection[];
  archived: readonly Collection[];
  width: number;
  /** Beside the bucket lists, errands have no New button of their own: a line here starts one. */
  errands?: boolean;
  onArrange: () => void;
  onOpened?: () => void;
}) {
  const examples = useStore((state) => lists.filter(({ id }) => examplesOn(state.trackers[id]) > 0).length);
  const starts = useContentWidth() >= BOTH_FROM && errands && lists.length > 0;
  return (
    <View style={styles.foot}>
      {examples > 0 ? (
        <Text maxFontSizeMultiplier={PLAIN} style={styles.note}>
          {lists.length === 1 ? 'This is an example' : examples === lists.length ? 'These are examples' : examples === 1 ? 'One of these is an example' : `${examples} of these are examples`}, with a few things ticked to show you how {examples === 1 ? 'it looks' : 'they look'}.
        </Text>
      ) : null}
      {starts ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            haptic.tap();
            startList('errands');
          }}
          style={({ pressed }) => [styles.line, { opacity: pressed ? 0.55 : 1 }]}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>Start another errands list</Text>
        </Pressable>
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
