import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { CollectionId } from '@/core';
import { readUsername } from '@/core/letterboxd';
import { filmSource } from '@/services/letterboxd';
import { useFeedIsOn, useLetterboxd } from '@/state/letterboxd';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { Scrap, scrapText } from '../listsettings/scraps';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import { colors, space } from '../tokens';
import { FilmStrip } from './art';
import { checkNow } from './keepUp';
import { checkedText, newsText, troubleWords } from './words';
import { Lined } from '../Lined';
import { LiveView } from '../a11y/Live';
import { BucketLine } from '../brand/BucketLoad';

/** Keeping a films list in step with a Letterboxd diary. Nothing at all while the switch is off. */
export function KeepUpCard({ listId }: { listId: CollectionId }) {
  const on = useFeedIsOn();
  const pretend = useLetterboxd((state) => state.pretend);
  const following = useLetterboxd((state) => (Object.hasOwn(state.following, listId) ? state.following[listId] : undefined));
  const [width, setWidth] = useState(0);
  if (!on) return null;
  return (
    <Scrap tilt={0.3} style={styles.card}>
      <View style={styles.strip} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
        <FilmStrip width={width} />
      </View>
      <Text style={styles.title} accessibilityRole="header">Letterboxd</Text>
      {!filmSource(pretend).works ? (
        <Elsewhere listId={listId} />
      ) : following ? (
        <Connected key={following.askedAt} listId={listId} />
      ) : (
        <Connect listId={listId} />
      )}
    </Scrap>
  );
}

/** In a browser, which Letterboxd does not let read a diary. */
function Elsewhere({ listId }: { listId: CollectionId }) {
  const router = useRouter();
  return (
    <>
      <Text style={scrapText.body}>
        On a phone or tablet, this list can keep up with your Letterboxd diary by itself. A browser is not allowed to look at it, so that only works in the app.
      </Text>
      <TextButton label="Bring in the file instead" onPress={() => router.push(`/letterboxd?to=${listId}` as never)} />
    </>
  );
}

function Connect({ listId }: { listId: CollectionId }) {
  const [typed, setTyped] = useState('');
  const [wrong, setWrong] = useState(false);
  const connect = () => {
    const username = readUsername(typed);
    setWrong(!username);
    if (!username) return;
    useLetterboxd.getState().follow(listId, username);
    void checkNow(listId);
  };
  return (
    <>
      <Text style={scrapText.body}>Log a film there, and it turns up here, watched and rated, the next time you open this list.</Text>
      <PencilField
        value={typed}
        onChangeText={(text) => {
          setTyped(text);
          setWrong(false);
        }}
        onSubmitEditing={connect}
        placeholder="Your username there"
        placeholderTextColor={colors.pencil}
        accessibilityLabel="Your Letterboxd username"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        spellCheck={false}
        maxLength={120}
        returnKeyType="done"
        maxFontSizeMultiplier={PLAIN}
        style={[styles.input, wrong && { borderBottomColor: colors.margin }]}
      />
      <LiveView>
        {wrong ? (
          <Text style={[scrapText.problem, styles.under]}>
            {typed.trim() ? 'A username there has only letters, numbers and underscores.' : 'Write your username first.'}
          </Text>
        ) : null}
      </LiveView>
      <InkButton label="Connect" accessibilityLabel="Connect this list to that diary" onPress={connect} style={styles.main} />
      <Text style={scrapText.quiet}>
        Only the name. You are never asked for your password, and if anything ever does ask, it is not this app. Your phone asks letterboxd.com for that public page and sends nothing else about you. The name stays on this device.
      </Text>
    </>
  );
}

function Connected({ listId }: { listId: CollectionId }) {
  const router = useRouter();
  const { username, checkedAt, trouble, news } = useLetterboxd((state) => state.following[listId]);
  const busy = useLetterboxd((state) => state.asking.includes(listId));
  // Taken afresh with each answer: see `key` above.
  const [now] = useState(() => new Date());
  const words = trouble && troubleWords(trouble, username);
  return (
    <>
      <Lined style={styles.name} numberOfLines={1} accessibilityLabel={`Connected to ${username}`}>@{username}</Lined>
      <LiveView arrives={false} style={styles.state}>
        {busy ? (
          <BucketLine label="Asking Letterboxd" />
        ) : (
          <>
            {words ? (
              <View style={styles.trouble}>
                <Text style={scrapText.strong}>{words.title}</Text>
                <Text style={scrapText.body}>{words.advice}</Text>
              </View>
            ) : (
              <Text style={news ? styles.news : scrapText.body}>{news ? `${newsText(news, now)}.` : 'Nothing new yet.'}</Text>
            )}
            <Text style={scrapText.quiet}>{checkedAt ? checkedText(checkedAt, now, trouble && 'answered') : 'It has not answered yet.'}</Text>
          </>
        )}
      </LiveView>
      <PencilButton label={busy ? 'Checking…' : 'Check now'} disabled={busy} onPress={() => void checkNow(listId)} style={styles.main} />
      <Text style={scrapText.quiet}>
        It also looks when you open the list, at most once an hour. The diary shows only the last fifty or so, so for everything before that, bring in the file.
      </Text>
      <View style={styles.links}>
        <TextButton label="Bring in the file" onPress={() => router.push(`/letterboxd?to=${listId}` as never)} />
        <TextButton
          label="Disconnect"
          accessibilityLabel={`Disconnect: forget the name ${username}. The films stay on the list`}
          destructive
          onPress={() => useLetterboxd.getState().forget(listId)}
        />
      </View>
      <Text style={scrapText.quiet}>Disconnecting forgets the name. The films stay.</Text>
    </>
  );
}

const styles = StyleSheet.create({
  card: { paddingTop: 28 },
  strip: { position: 'absolute', top: 0, left: 0, right: 0, height: 16, overflow: 'hidden' },
  title: { fontFamily: font.inter.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.3, color: colors.ink, marginBottom: space.xs },
  input: { minHeight: 50, padding: 0, marginTop: space.sm, fontFamily: font.inter.semibold, fontSize: 18, color: colors.ink, borderBottomWidth: 2, borderBottomColor: colors.ink },
  under: { marginTop: space.xs },
  main: { marginTop: space.md, marginBottom: space.md },
  name: { fontFamily: font.caveat.bold, fontSize: 28, lineHeight: 34, color: '#1D2B53', paddingRight: 6 },
  state: { gap: 2 },
  news: { fontFamily: font.inter.medium, fontSize: 15, lineHeight: 21, color: colors.tickGreen },
  trouble: { backgroundColor: '#FFF1A8', padding: space.md, marginVertical: space.xs, gap: 2 },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
});
