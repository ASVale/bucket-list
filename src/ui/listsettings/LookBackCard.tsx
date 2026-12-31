import { Pressable, StyleSheet, Text, View } from 'react-native';

import { looksBack, mayLookBack, type Collection, type Tracker } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import { PLAIN } from '@/ui/a11y/textScale';

import { LIST_SORTS } from '../listSorts';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { Scrap, scrapText } from './scraps';

/**
 * Whether this is a list to look back on. Guessed until one is pressed, and only
 * ever the person's own say. One that starts again can be nothing but errands.
 */
export function LookBackCard({ collection, tracker }: { collection: Collection; tracker: Tracker }) {
  if (!mayLookBack(collection)) {
    return (
      <Scrap title={LIST_SORTS.errands.one} tilt={-0.4}>
        <Text maxFontSizeMultiplier={PLAIN} style={scrapText.quiet}>{LIST_SORTS.errands.line}</Text>
      </Scrap>
    );
  }
  const on = looksBack(collection, tracker);
  return (
    <Scrap title="What it’s for" tilt={-0.4}>
      <View accessibilityRole="radiogroup" accessibilityLabel="What it’s for">
        {([true, false] as const).map((lookBack) => {
          const { one, line } = lookBack ? LIST_SORTS.lookBack : LIST_SORTS.errands;
          const chosen = on === lookBack;
          return (
            <Pressable
              key={one}
              accessibilityRole="radio"
              aria-checked={chosen}
              accessibilityLabel={`${one}. ${line}`}
              onPress={() => {
                haptic.step();
                useStore.getState().setLookBack(collection.id, lookBack);
              }}
              style={({ pressed }) => [styles.choice, { opacity: pressed ? 0.6 : 1 }]}>
              <View style={styles.ring}>
                <Sketch mark="ring" color={chosen ? colors.ink : colors.pencil} strokeWidth={1.5} seed={one.length} />
                {chosen ? <View style={styles.dot} /> : null}
              </View>
              <View style={styles.words}>
                <View style={styles.name}>
                  {chosen ? <Sketch mark="swipe" color={colors.highlighter} seed={one.length} style={styles.swipe} /> : null}
                  <Text maxFontSizeMultiplier={PLAIN} style={scrapText.strong}>{one}</Text>
                </View>
                {chosen ? <Text maxFontSizeMultiplier={PLAIN} style={scrapText.quiet}>{line}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Scrap>
  );
}

const styles = StyleSheet.create({
  choice: { flexDirection: 'row', gap: space.md, minHeight: minTouch, paddingVertical: 10 },
  ring: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.ink },
  words: { flex: 1, minWidth: 0 },
  name: { alignSelf: 'flex-start' },
  swipe: { left: -5, right: -6 },
});
