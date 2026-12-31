import { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { lengthOf, type FormId } from '@/core';
import { upperFirst } from '@/core/schedule/words';
import { catalogue } from '@/forms/catalogue';
import { TEXT_LIMITS } from '@/state/store';
import { font } from '@/theme/fonts';
import { grown, PAINTED, PLAIN } from '@/ui/a11y/textScale';

import { scrapText } from '../listsettings/scraps';
import { KindChoice } from '../newlist/kinds';
import { overBy } from '../newlist/NameStep';
import { OrderChoice } from '../newlist/OrderChoice';
import { styleReason, TOPICS } from '../newlist/topics';
import { SampleLine, WordsSentence, WordSuggestions } from '../newlist/Words';
import { Chip } from '../sheets/Chip';
import { TextButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import type { ListLook } from '../styles/previewData';
import { StyleCatalogue } from '../styles/StyleCatalogue';
import { colors, space } from '../tokens';
import { NO_TOPIC, useSheet, type SettledImport } from './sheetStore';
import { LiveView } from '../a11y/Live';

/** The name, subject and style of the list being made: the new-list page on one card. */
export function ListStep({ settled, look, width, needsName, onStyle }: {
  settled: SettledImport;
  look: ListLook;
  width: number;
  needsName: boolean;
  onStyle: (formId: FormId) => void;
}) {
  const title = useSheet((state) => state.choices.title);
  const { choose } = useSheet.getState();
  const [more, setMore] = useState(false);
  const over = overBy(settled.title);
  const reason = styleReason(settled.soundsLike);
  const bad = over > 0 || (needsName && !settled.title);
  const { topic, wording } = settled;
  const big = grown(useWindowDimensions().fontScale, PLAIN) > PAINTED;

  return (
    <View>
      <PencilField
        value={title}
        onChangeText={(text) => choose({ title: text })}
        placeholder="Name your list"
        multiline={big}
        numberOfLines={big ? 2 : 1}
        submitBehavior="blurAndSubmit"
        placeholderTextColor={colors.faint}
        accessibilityLabel="Name of the list"
        maxFontSizeMultiplier={PLAIN}
        style={[styles.input, bad && { borderBottomColor: colors.margin }]}
      />
      <LiveView arrives={false} style={styles.under}>
        {over > 0 ? (
          <Text style={scrapText.problem}>{TEXT_LIMITS.listTitle} letters is the most that fits. Take {over} off.</Text>
        ) : needsName && !settled.title ? (
          <Text style={scrapText.problem}>It needs a name first. You can change it later.</Text>
        ) : (
          <Text style={reason ? styles.found : scrapText.quiet}>
            {reason
              ? `${catalogue[settled.suggestedForm].name}, ${reason}`
              : `${TEXT_LIMITS.listTitle - lengthOf(settled.title)} letters left`}
          </Text>
        )}
      </LiveView>

      <Text style={styles.heading} accessibilityRole="header">What is it a list of?</Text>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="What is it a list of?">
        {TOPICS.map(({ id, about }) => (
          <Chip
            key={id}
            label={upperFirst(about)}
            on={topic.id === id}
            // A different subject brings its own words, order and style.
            onPress={() => choose({ topicId: id, kind: null, ranked: null, wording: null, formId: null })}
          />
        ))}
        <Chip
          label="Something else"
          on={topic.id === NO_TOPIC}
          onPress={() => choose({ topicId: NO_TOPIC, kind: null, ranked: null, wording: null, formId: null })}
        />
      </View>

      <TextButton
        label={more ? 'That’s settled' : 'Change its order and its words'}
        onPress={() => setMore(!more)}
      />
      {more ? (
        <View style={styles.more}>
          <KindChoice value={settled.kind} onChange={(kind) => choose({ kind })} />
          <Text style={styles.heading} accessibilityRole="header">Does the order matter?</Text>
          <OrderChoice value={settled.ranked} onChange={(ranked) => choose({ ranked })} />
          <Text style={styles.heading} accessibilityRole="header">In your words</Text>
          <WordsSentence value={wording} onChange={(next) => choose({ wording: next })} />
          <WordSuggestions topic={topic} value={wording} onChange={(next) => choose({ wording: next })} />
          <SampleLine title={look.items[0]?.title ?? topic.example} wording={wording} />
        </View>
      ) : (
        <Text style={scrapText.quiet}>
          Each {wording.noun} starts out “{wording.todo}” and ends up “{wording.done}”.
        </Text>
      )}

      <Text style={styles.heading} accessibilityRole="header">What should it look like?</Text>
      <StyleCatalogue
        look={look}
        sampleId={topic.sampleId}
        current={settled.formId}
        currentLabel="Chosen"
        suggested={reason ? { formId: settled.suggestedForm, reason } : null}
        onOpen={onStyle}
        width={width}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 56,
    padding: 0,
    fontFamily: font.inter.bold,
    fontSize: 26,
    letterSpacing: -0.7,
    color: colors.ink,
    borderBottomWidth: 2,
    borderBottomColor: colors.ink,
  },
  under: { minHeight: 44, justifyContent: 'center' },
  found: { fontFamily: font.caveat.bold, fontSize: 21, lineHeight: 25, color: colors.tickGreen, paddingRight: 6 },
  heading: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink, marginTop: space.xl, marginBottom: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm },
  more: { marginTop: space.md },
});
