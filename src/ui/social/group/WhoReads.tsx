import { StyleSheet, Text, View } from 'react-native';

import { firstName } from '../words';
import { whoIsTold, type CollectionId, type ItemId } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useGroups, useSharing } from '@/state/social';
import { useStore } from '@/state/store';
import { useListMeta } from '@/state/useList';
import { font } from '@/theme/fonts';

import { LiveView } from '../../a11y/Live';
import { PLAIN } from '../../a11y/textScale';
import { Faces } from '../../home/Faces';
import { TextButton } from '../../sketch/buttons';
import { colors } from '../../tokens';
import { letThemSee, whoReads } from './words';

/**
 * Under a field for a note: who can read what is written there, by face and name, or
 * that nobody can. Something kept from them, because it was written before groups could
 * see it, can be shown to them from here.
 */
export function WhoReads({ listId, itemId, toRate }: { listId: CollectionId; itemId: ItemId; toRate?: boolean }) {
  const visibility = useListMeta(listId)?.visibility;
  const sharing = useSharing(listId).data;
  const inGroup = useGroups().data?.some(({ myRole }) => myRole !== 'invited') ?? false;
  const note = useStore((state) => whoIsTold(state, listId, itemId, 'note'));
  const rating = useStore((state) => whoIsTold(state, listId, itemId, 'sentiment'));
  if (!visibility) return null;
  // Until it is known who is in a group, better nothing than the wrong thing.
  if (!sharing && visibility !== 'private') return null;
  const people = sharing?.readers ?? [];
  const names = people.map(({ displayName }) => firstName(displayName));
  const read = whoReads({ names, visibility, linked: (sharing?.inGroups.length ?? 0) > 0, inGroup, note, rating, toRate });
  if (!read) return null;
  return (
    <LiveView arrives={false} says={read.says} style={styles.all}>
      <View style={styles.line}>
        {read.seen ? <Faces company={{ faces: people.slice(0, 3), names, words: '' }} size={22} /> : null}
        <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>{read.says}</Text>
      </View>
      {read.offer.length ? (
        <TextButton
          label={letThemSee(names, read.offer.length > 1)}
          onPress={() => {
            haptic.tap();
            for (const field of read.offer) useStore.getState().tellGroups(listId, itemId, field);
          }}
        />
      ) : null}
    </LiveView>
  );
}

const styles = StyleSheet.create({
  all: { marginTop: 8 },
  line: { minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: 8 },
  text: { flex: 1, fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
});
