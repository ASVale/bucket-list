import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { haptic } from '@/forms/shared/haptics';
import type { PersonCard } from '@/services/backend/types';
import { useMyAvatar } from '@/state/myLook';
import { useSession } from '@/state/session';
import { font } from '@/theme/fonts';

import { colors } from '../tokens';
import { page } from './look';
import { DOLL_RATIO, PaperDoll } from './PaperDoll';
import { firstName } from './words';
import { grown } from '../a11y/textScale';
import { Lined } from '../Lined';

/** You, as others see you. Null until you have a username. */
export function useMe(): PersonCard | null {
  const profile = useSession((state) => state.profile);
  const avatarId = useMyAvatar();
  if (!profile?.username) return null;
  const { id, username, displayName, titleId } = profile;
  return { id, username, displayName: displayName || username, avatarId, titleId };
}

/**
 * You and your friends as a chain of paper dolls, cut from one folded strip.
 * The last is still to be cut out: it adds someone.
 */
export function FriendChain({ friends, onPerson, onAdd, selected, inset }: {
  friends: readonly PersonCard[];
  onPerson: (person: PersonCard) => void;
  onAdd: () => void;
  selected?: string;
  inset: number;
}) {
  const me = useMe();
  const width = 80;
  const people = me ? [me, ...friends] : friends;
  // The dolls are cut bigger for bigger names, and the chain is slid along as before.
  const wide = Math.round(width * grown(useWindowDimensions().fontScale, 1.5));
  return (
    <FlatList
      horizontal
      data={people}
      keyExtractor={(person) => person.id}
      extraData={selected}
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -inset, flexGrow: 0 }}
      contentContainerStyle={{ paddingHorizontal: inset, paddingTop: 6 }}
      accessibilityLabel="You and your friends"
      renderItem={({ item, index }) => {
        const you = item.id === me?.id;
        const name = you ? 'You' : firstName(item.displayName);
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={you ? 'You, as friends see you' : `Open ${item.displayName}’s page`}
            aria-selected={selected === item.id}
            onPress={() => {
              haptic.tap();
              onPerson(item);
            }}
            style={({ pressed }) => ({ width: wide, transform: [{ translateY: pressed ? -4 : 0 }] })}>
            <PaperDoll id={item.id} avatarId={item.avatarId} width={wide} left={index > 0} right folded={index % 2 === 1} />
            <Lined style={[styles.name, selected === item.id && styles.on]} numberOfLines={1}>{name}</Lined>
          </Pressable>
        );
      }}
      ListFooterComponent={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add a friend"
          onPress={() => {
            haptic.tap();
            onAdd();
          }}
          style={({ pressed }) => ({ width: wide, opacity: pressed ? 0.55 : 1 })}>
          <Svg width={wide} height={wide * DOLL_RATIO} viewBox="0 0 100 132">
            <Path
              d="M41 50H59L62 57Q78 58 86 44Q92 38 97 45Q96 62 82 72Q74 77 66 75L70 104L73 130H55L50 108L45 130H27L30 104L34 75Q20 76 0 80V66Q18 60 38 57ZM50 4A25 25 0 1 0 50.1 4"
              fill="none" stroke={page.pencil} strokeWidth={1.8} strokeDasharray="5 4" />
            <Path d="M50 19V39M40 29H60" stroke={colors.ink} strokeWidth={3} strokeLinecap="round" />
          </Svg>
          <Text style={styles.name}>Add</Text>
        </Pressable>
      }
    />
  );
}

/** A short chain, for a group. More than `most` are said in words. */
export function MiniChain({ people, width, most = 6 }: {
  people: readonly { person: PersonCard; asked?: boolean }[]; width: number; most?: number;
}) {
  const shown = people.slice(0, most);
  return (
    <View style={{ flexDirection: 'row' }} aria-hidden>
      {shown.map(({ person, asked }, index) => (
        <PaperDoll
          key={person.id} id={person.id} avatarId={person.avatarId} width={width}
          left={index > 0} right={index < shown.length - 1} outline={asked} folded={index % 2 === 1}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  name: { fontFamily: font.inter.medium, fontSize: 13, lineHeight: 18, textAlign: 'center', color: colors.ink, marginTop: 3, paddingHorizontal: 3 },
  on: { fontFamily: font.inter.bold, backgroundColor: colors.highlighter },
});
