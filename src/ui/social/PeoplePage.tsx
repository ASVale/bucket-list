import { Pressable, StyleSheet, Text, View } from 'react-native';

import { titleById } from '@/core/rewards';
import { haptic } from '@/forms/shared/haptics';
import type { PersonCard } from '@/services/backend/types';
import { useSession } from '@/state/session';
import { useProfile } from '@/state/social';
import { font } from '@/theme/fonts';

import { Avatar } from '../avatars/Avatar';
import { colors, minTouch, space } from '../tokens';
import { useInCommon } from './useInCommon';
import { inCommonLine } from './words';
import { Lined } from '../Lined';

const NONE: string[] = [];

/** One line of the address book: the letter in the margin, then the person. */
export function AddressLine({ person, letter, selected, last, onPress }: {
  person: PersonCard; letter?: string; selected?: boolean; last?: boolean; onPress: (person: PersonCard) => void;
}) {
  const mine = useSession((state) => state.profile?.interests) ?? NONE;
  const { data } = useProfile(person.id);
  const title = titleById(person.titleId ?? '')?.name;
  const lists = useInCommon(data?.lists);
  const common = data ? inCommonLine(mine, data.interests, lists.length) : '';
  return (
    <Pressable
      accessibilityRole="button"
      aria-selected={Boolean(selected)}
      accessibilityLabel={[person.displayName, title, common].filter(Boolean).join(', ')}
      accessibilityHint="Opens their page"
      onPress={() => {
        haptic.tap();
        onPress(person);
      }}
      style={({ pressed }) => [styles.line, last && styles.last, { backgroundColor: selected ? '#FFF3A8' : pressed ? '#FBF6E8' : colors.card }]}>
      <Text style={styles.letter} aria-hidden>{letter ?? ''}</Text>
      <View style={styles.margin} />
      <Avatar id={person.avatarId} size={46} />
      <View style={styles.text}>
        <Lined style={styles.name} numberOfLines={1}>{person.displayName}</Lined>
        {title ? <Lined style={styles.small} numberOfLines={1}>{title}</Lined> : null}
        {common ? <Lined style={styles.small} numberOfLines={2}>{common}</Lined> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: Math.max(minTouch, 76), paddingVertical: space.sm, paddingRight: space.md, borderBottomWidth: 1, borderBottomColor: colors.rule },
  last: { borderBottomWidth: 0 },
  letter: { width: 34, textAlign: 'right', fontFamily: font.mono.bold, fontSize: 15, color: '#B3282D' },
  margin: { position: 'absolute', left: 40, top: 0, bottom: 0, width: 1, backgroundColor: colors.margin, opacity: 0.6 },
  text: { flex: 1, gap: 1 },
  name: { fontFamily: font.inter.semibold, fontSize: 16.5, lineHeight: 22, letterSpacing: -0.2, color: colors.ink },
  small: { fontFamily: font.inter.regular, fontSize: 13.5, lineHeight: 18.5, color: colors.pencil },
});
