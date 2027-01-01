import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { ItemView, Sentiment } from '@/core';
import { score as formatScore } from '@/forms/shared/dates';
import { haptic } from '@/forms/shared/haptics';
import type { GroupWords, PersonCard } from '@/services/backend/types';
import { useGroupProgress } from '@/state/social';
import { useStore } from '@/state/store';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';

import { PLAIN } from '../../a11y/textScale';
import { Avatar } from '../../avatars/Avatar';
import { NoteField } from '../../sheets/NoteField';
import { sentimentWords } from '../../sheets/words';
import { PencilButton, TextButton } from '../../sketch/buttons';
import { useWordSize } from '../../sketch/useWordSize';
import { colors, space } from '../../tokens';
import { useMe } from '../Chain';
import { firstName } from '../words';
import { useFace, usePeople } from './people';
import { ScoreRing } from './ScoreRing';
import { nothingFrom } from './words';

/** What everybody in the group thought of one thing: a rating and a note from each, and one's own to write. */
export function Thoughts({ list, item, groupId }: { list: ListState; item: ItemView; groupId: string }) {
  const router = useRouter();
  const { collection } = list;
  const people = usePeople(groupId);
  const words = useGroupProgress(groupId, collection.id).data?.words[item.id] ?? [];
  const others = words.filter(({ person }) => person.id !== people.myId);
  const labels = sentimentWords(collection.wording);
  const me = useMe();
  const done = item.status === 'done';
  const rates = done && collection.kind !== 'checklist';
  const rate = () => router.push(`/list/${collection.id}/rate/${item.id}`);
  const rated = rates && item.score !== undefined && item.sentiment ? { score: item.score, sentiment: item.sentiment } : null;
  return (
    <View>
      <Text maxFontSizeMultiplier={PLAIN} accessibilityRole="header" style={styles.head}>{rates || others.some(({ sentiment }) => sentiment) ? 'Ratings and notes' : 'Notes'}</Text>
      <View style={styles.card}>
        {others.map((one) => <Theirs key={one.person.id} words={one} label={one.sentiment ? labels[one.sentiment].label : undefined} />)}
        {done && others.length === 0 && people.others.length > 0 ? (
          <Text maxFontSizeMultiplier={PLAIN} style={styles.nothing}>{nothingFrom(people.others)}</Text>
        ) : null}
        <One
          person={me} name="You" sentiment={rated ? labels[rated.sentiment].label : undefined} score={rated?.score}
          end={rates && !rated ? <PencilButton label="Rate it" accessibilityLabel={`Rate ${item.title}`} onPress={rate} /> : null}>
          {rated ? (
            <View style={styles.again}>
              <TextButton label="Rate again" onPress={rate} />
              <TextButton label="Clear" accessibilityLabel="Clear your rating" onPress={() => { useStore.getState().unrate(collection.id, item.id); haptic.warned(); }} />
            </View>
          ) : null}
          <View style={styles.note}><NoteField listId={collection.id} item={item} /></View>
        </One>
      </View>
    </View>
  );
}

function Theirs({ words: { person, note, score }, label }: { words: GroupWords; label?: string }) {
  return (
    <One person={person} name={firstName(person.displayName)} sentiment={label} score={score} ruled>
      {note ? <Text maxFontSizeMultiplier={PLAIN} selectable style={styles.said}>{note}</Text> : null}
    </One>
  );
}

function One({ person, name, sentiment, score, end, ruled = false, children }: {
  person: PersonCard | null; name: string; sentiment?: ReturnType<typeof sentimentWords>[Sentiment]['label']; score?: number; end?: ReactNode; ruled?: boolean; children?: ReactNode;
}) {
  const face = useFace(person);
  const { large } = useWordSize();
  return (
    <View style={[styles.one, ruled && styles.ruled]}>
      <Avatar id={face} size={38} />
      <View style={styles.words}>
        <View style={[styles.top, large && { flexWrap: 'wrap' }]}>
          <View
            accessible accessibilityLabel={[name, sentiment, score !== undefined && `${formatScore(score)} out of 10`].filter(Boolean).join('. ')}
            style={styles.who}>
            <Text maxFontSizeMultiplier={PLAIN} style={styles.name}>{name}</Text>
            {sentiment ? <Text maxFontSizeMultiplier={PLAIN} style={styles.sentiment}>{sentiment}</Text> : null}
          </View>
          {score !== undefined ? <ScoreRing value={score} seed={name.length + 2} /> : end}
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.4, color: colors.ink, marginBottom: space.sm },
  card: { backgroundColor: '#FBF6EA', borderWidth: 1, borderColor: colors.rule, borderRadius: 4, paddingHorizontal: 14 },
  one: { flexDirection: 'row', gap: 12, paddingVertical: 14 },
  ruled: { borderBottomWidth: 1, borderBottomColor: colors.rule },
  words: { flex: 1, minWidth: 0 },
  top: { minHeight: 45, flexDirection: 'row', alignItems: 'center', gap: space.md },
  who: { flex: 1 },
  name: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 21, color: colors.ink },
  sentiment: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 19, color: colors.pencil },
  said: { fontFamily: font.inter.regular, fontSize: 16, lineHeight: 24, color: colors.ink, marginTop: 4 },
  nothing: { fontFamily: font.inter.regular, fontSize: 14.5, lineHeight: 21, color: colors.pencil, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.rule },
  again: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.lg },
  note: { marginTop: 6 },
});
