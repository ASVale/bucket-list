import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Collection } from '@/core';
import { useStore } from '@/state/store';

import { KindChoice, KindSketch, kindTitle } from '../newlist/kinds';
import { OrderChoice } from '../newlist/OrderChoice';
import { readTopic, withArticle } from '../newlist/topics';
import { WordsSentence, WordSuggestions } from '../newlist/Words';
import { TextButton } from '../sketch/buttons';
import { space } from '../tokens';
import { Scrap, scrapText } from './scraps';
import { PLAIN } from '@/ui/a11y/textScale';

/** What sort of list it is and the words it uses: a summary that opens up. */
export function SortCard({ collection }: { collection: Collection }) {
  const [open, setOpen] = useState(false);
  const { id, kind, ranked, wording, title } = collection;
  const change = useStore.getState().setListDetails;
  return (
    <Scrap title="What sort of list it is" tilt={open ? 0 : 0.5}>
      {open ? (
        <>
          <KindChoice value={kind} onChange={(next) => change(id, { kind: next })} />
          <Text maxFontSizeMultiplier={PLAIN} style={[scrapText.strong, styles.question]} accessibilityRole="header">
            Does the order matter?
          </Text>
          <OrderChoice value={ranked} onChange={(next) => change(id, { ranked: next })} />
          <Text maxFontSizeMultiplier={PLAIN} style={[scrapText.strong, styles.question]} accessibilityRole="header">
            Its words
          </Text>
          <WordsSentence value={wording} onChange={(next) => change(id, { wording: next })} />
          <WordSuggestions topic={readTopic(title)} value={wording} onChange={(next) => change(id, { wording: next })} />
          <Text maxFontSizeMultiplier={PLAIN} style={[scrapText.quiet, { marginTop: space.sm }]}>
            Nothing you have ticked is lost, whatever you change here.
          </Text>
        </>
      ) : (
        <View style={styles.summary}>
          <KindSketch kind={kind} />
          <Text maxFontSizeMultiplier={PLAIN} style={[scrapText.body, styles.words]}>
            {kindTitle(kind)}. {ranked ? 'The order matters.' : 'In no particular order.'} It starts out as{' '}
            {withArticle(wording.noun)} {wording.todo}, and ends up {wording.done}.
          </Text>
        </View>
      )}
      <TextButton
        label={open ? 'That’s it' : 'Change'}
        accessibilityLabel={open ? 'Finish changing the sort of list' : 'Change the sort of list and its words'}
        onPress={() => setOpen(!open)}
      />
    </Scrap>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start', marginTop: space.xs },
  words: { flex: 1 },
  question: { marginTop: space.xl, marginBottom: space.xs },
});
