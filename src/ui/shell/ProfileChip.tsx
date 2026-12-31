import { Pressable, StyleSheet, Text, View } from 'react-native';

import { titleById } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import { useMyAvatar, useMyTitle } from '@/state/myLook';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Avatar } from '../avatars';
import { colors, space } from '../tokens';
import { useLarger } from './larger';

/** Whose lists these are: their picture, their name and the title they wear. Goes to the profile. */
export function ProfileChip({ wide, onPress }: { wide: boolean; onPress: () => void }) {
  const { lines } = useLarger();
  const name = useSession((state) => state.profile?.displayName) || 'You';
  const avatar = useMyAvatar();
  const titleId = useMyTitle();
  const title = titleById(titleId)?.name ?? '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}${title ? `, ${title}` : ''}. Open your profile`}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.chip, wide && styles.chipWide, { opacity: pressed ? 0.6 : 1 }]}>
      <View aria-hidden>
        <Avatar id={avatar} size={wide ? 48 : 44} />
      </View>
      <View style={wide && styles.words}>
        <Text style={[styles.name, !wide && styles.nameNarrow]} numberOfLines={lines(wide ? 1 : 2)} maxFontSizeMultiplier={PLAIN}>
          {name}
        </Text>
        {wide && title ? (
          <Text style={styles.title} numberOfLines={lines(2)} maxFontSizeMultiplier={PLAIN}>
            {title}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { alignItems: 'center', gap: 6, minHeight: 64, justifyContent: 'center' },
  chipWide: { flexDirection: 'row', justifyContent: 'flex-start', gap: space.md },
  words: { flex: 1 },
  name: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 23, letterSpacing: -0.4, color: colors.ink },
  nameNarrow: { fontSize: 14, lineHeight: 17, letterSpacing: -0.2, textAlign: 'center' },
  title: { fontFamily: font.inter.medium, fontSize: 12, lineHeight: 16, color: colors.pencil },
});
