import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { titleById } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import { useMyTitle } from '@/state/myLook';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { colors } from '../tokens';
import { useLarger } from './larger';

/**
 * Whose binder this is: a clip-on name badge with their name and the title they
 * wear. Goes to the profile.
 */
export function ProfileChip({ wide }: { wide: boolean }) {
  const router = useRouter();
  const { lines } = useLarger();
  const name = useSession((state) => state.profile?.displayName) || 'You';
  const titleId = useMyTitle();
  const title = titleById(titleId)?.name ?? '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}${title ? `, ${title}` : ''}. Open your profile`}
      onPress={() => {
        haptic.tap();
        router.navigate('/me');
      }}
      style={({ pressed }) => [styles.badge, { transform: [{ rotate: '-1.4deg' }, { translateY: pressed ? 2 : 0 }] }]}>
      <Svg width={26} height={16} style={styles.clip}>
        <Path d="M4 3Q4 1 6 1H20Q22 1 22 3V14H4Z" fill="#B9BDC1" />
        <Path d="M4 3Q4 1 6 1H20Q22 1 22 3V5H4Z" fill="#E4E6E8" />
        <Path d="M10 9H16V12H10Z" fill="#7D8489" />
      </Svg>
      <View style={styles.band}>
        <Text style={styles.bandText} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>
          {wide ? 'This binder belongs to' : 'Belongs to'}
        </Text>
      </View>
      <Text style={[styles.name, !wide && styles.nameNarrow]} numberOfLines={lines(wide ? 1 : 2)} maxFontSizeMultiplier={PLAIN}>
        {name}
      </Text>
      {wide && title ? (
        <Text style={styles.title} numberOfLines={lines(1)} maxFontSizeMultiplier={PLAIN}>
          {title}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    backgroundColor: colors.card,
    borderRadius: 7,
    paddingBottom: 9,
    minHeight: 64,
    marginTop: 8,
    boxShadow: '1px 4px 9px rgba(14,18,24,0.4)',
  },
  clip: { position: 'absolute', alignSelf: 'center', top: -10, zIndex: 1 },
  band: {
    backgroundColor: '#C93A3F',
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    alignItems: 'center',
    paddingTop: 6,
    paddingBottom: 3,
  },
  bandText: { fontFamily: font.inter.medium, fontSize: 9.5, lineHeight: 12, color: '#FFFFFF', textAlign: 'center' },
  name: {
    fontFamily: font.inter.bold,
    fontSize: 18,
    lineHeight: 23,
    letterSpacing: -0.4,
    color: colors.ink,
    textAlign: 'center',
    paddingHorizontal: 8,
    marginTop: 6,
  },
  nameNarrow: { fontSize: 14, lineHeight: 17 },
  title: {
    fontFamily: font.inter.medium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.pencil,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
});
