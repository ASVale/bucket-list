import { Pressable, StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { LiveText } from '../a11y/Live';
import { SHARING } from '../listsettings/words';
import { TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { useCanMeet } from '../social/Guest';
import { colors, minTouch, space } from '../tokens';
import { useDraft } from './draft';

/** Who can see the list being made. The answer is ringed, as on a paper form. Friends and everyone need an account. */
export function WhoSees({ onDone }: { onDone: () => void }) {
  const can = useCanMeet();
  const value = useDraft((state) => state.visibility);
  const choices = SHARING.filter(({ visibility }) => can || visibility === 'private' || visibility === 'groups');
  const chosen = choices.find(({ visibility }) => visibility === value) ?? choices[1];
  return (
    <View style={styles.all}>
      <View style={styles.top}>
        <Text maxFontSizeMultiplier={PLAIN} accessibilityRole="header" style={styles.head}>Who can see it</Text>
        <TextButton label="Done" accessibilityLabel="Done choosing who can see it" onPress={onDone} />
      </View>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Who can see this list">
        {choices.map(({ visibility, title, short }) => {
          const on = visibility === chosen.visibility;
          return (
            <Pressable
              key={visibility}
              accessibilityRole="radio"
              aria-checked={on}
              accessibilityLabel={`${title}. ${short}`}
              onPress={() => {
                haptic.step();
                useDraft.getState().setVisibility(visibility);
              }}
              style={styles.answer}>
              {on ? <Sketch key="ring" mark="ring" color={colors.ink} strokeWidth={1.8} seed={title.length + 2} drawAfter={0} /> : null}
              <Text maxFontSizeMultiplier={PLAIN} style={[styles.title, on && styles.on]}>{title}</Text>
            </Pressable>
          );
        })}
      </View>
      <LiveText arrives={false} maxFontSizeMultiplier={PLAIN} style={styles.text}>{chosen.short} You can change it in the list’s settings.</LiveText>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { paddingBottom: space.sm },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  head: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -9 },
  answer: { minHeight: minTouch, paddingHorizontal: 9, justifyContent: 'center' },
  title: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: colors.pencil },
  on: { fontFamily: font.inter.semibold, color: colors.ink },
  text: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil, marginTop: 2 },
});
