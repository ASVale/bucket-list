import { useState } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { lengthOf } from '@/core';
import { catalogue } from '@/forms/catalogue';
import { TEXT_LIMITS } from '@/state/store';
import { font } from '@/theme/fonts';
import { grown, PAINTED, PLAIN } from '@/ui/a11y/textScale';

import { TextButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import { colors, space, type } from '../tokens';
import { useDraft } from './draft';
import { GummedLabel } from './GummedLabel';
import { QUICK_STARTS, styleReason, type Settled } from './topics';
import { LiveView } from '../a11y/Live';

const FEW = 8;

/** How many letters over the limit a name is; 0 when it fits. */
export const overBy = (title: string) => Math.max(0, lengthOf(title) - TEXT_LIMITS.listTitle);

export function NameStep({
  settled,
  needsName,
  onNext,
  onSheet,
}: {
  settled: Settled;
  /** The user tried to go on without one. */
  needsName: boolean;
  onNext: () => void;
  /** Make it from a spreadsheet instead. */
  onSheet: () => void;
}) {
  const title = useDraft((state) => state.title);
  const { setTitle, startFrom } = useDraft.getState();
  const [all, setAll] = useState(false);
  const over = overBy(settled.title);
  const reason = styleReason(title);
  const left = TEXT_LIMITS.listTitle - lengthOf(settled.title);
  const bad = over > 0 || (needsName && !settled.title);
  // Large words go to a second line rather than out of the side of the field.
  const big = grown(useWindowDimensions().fontScale, PLAIN) > PAINTED;

  return (
    <View>
      <PencilField
        value={title}
        onChangeText={setTitle}
        onSubmitEditing={onNext}
        submitBehavior="submit"
        multiline={big}
        numberOfLines={big ? 2 : 1}
        returnKeyType="next"
        placeholder="Name your list"
        placeholderTextColor={colors.pencil}
        accessibilityLabel="Name of the list"
        maxFontSizeMultiplier={PLAIN}
        style={[styles.input, bad && { borderBottomColor: colors.margin }]}
      />
      <LiveView arrives={false} style={styles.under}>
        {over > 0 ? (
          <Text style={styles.problem}>
            {TEXT_LIMITS.listTitle} letters is the most that fits. Take {over} off.
          </Text>
        ) : needsName && !settled.title ? (
          <View style={styles.nameless}>
            <Text style={styles.problem}>It needs a name first. You can change it later.</Text>
            <TextButton label="Just call it “My list”" onPress={() => setTitle('My list')} />
          </View>
        ) : reason ? (
          <Text style={styles.found}>
            {catalogue[settled.suggestedForm].name}, {reason}
          </Text>
        ) : left <= 15 ? (
          <Text style={styles.hint}>{left} letters left</Text>
        ) : settled.title && settled.topic.words.length > 0 ? (
          <Text style={styles.found}>Sounds like {settled.topic.about}</Text>
        ) : (
          <Text style={styles.hint}>Say what is on it, and it will dress itself to match.</Text>
        )}
      </LiveView>

      <Text style={styles.heading} accessibilityRole="header">
        Or take one ready written
      </Text>
      <View style={styles.labels}>
        {(all ? QUICK_STARTS : QUICK_STARTS.slice(0, FEW)).map((start, index) => (
          <GummedLabel
            key={start.title}
            title={start.title}
            seed={index + 1}
            chosen={title === start.title}
            onPress={() => startFrom(start.title, start.topicId)}
          />
        ))}
      </View>
      <TextButton label={all ? 'Fewer labels' : 'More labels'} onPress={() => setAll(!all)} />
      <View style={styles.sheet}>
        <Text style={styles.hint}>Already keep one in Excel or Google Sheets?</Text>
        <TextButton label="Make it from a spreadsheet" onPress={onSheet} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 56,
    padding: 0,
    fontFamily: font.inter.bold,
    fontSize: Platform.OS === 'web' ? 27 : 26,
    letterSpacing: -0.7,
    color: colors.ink,
    borderBottomWidth: 2,
    borderBottomColor: colors.ink,
   
  },
  under: { minHeight: 46, justifyContent: 'center' },
  found: { fontFamily: font.caveat.bold, fontSize: 21, lineHeight: 25, color: colors.tickGreen },
  hint: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
  problem: { fontFamily: font.inter.medium, fontSize: 14, lineHeight: 20, color: '#B4262B' },
  nameless: { paddingTop: space.md },
  heading: {
    fontFamily: font.inter.semibold,
    fontSize: type.body,
    color: colors.ink,
    marginTop: space.md,
    marginBottom: space.md,
  },
  sheet: { marginTop: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.rule },
  labels: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
});
