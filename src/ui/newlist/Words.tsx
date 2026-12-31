import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Wording } from '@/core';
import { PencilTick } from '@/forms/plain/PencilTick';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { PencilField } from '../sketch/PencilField';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { cleanWord, sameWording, WORD_LIMIT, wordingChoices, type Topic } from './topics';
import { Lined } from '../Lined';

/** A blank in a printed sentence, filled in by hand. */
function Blank({
  value,
  label,
  onCommit,
}: {
  value: string;
  label: string;
  onCommit: (text: string) => void;
}) {
  // null = not being edited, so a suggestion chosen elsewhere shows at once.
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? value;
  return (
    <PencilField
      accessibilityLabel={label}
      value={text}
      maxLength={WORD_LIMIT}
      autoCapitalize="none"
      onChangeText={(next) => {
        setDraft(next);
        if (next.trim()) onCommit(cleanWord(next, value));
      }}
      onBlur={() => setDraft(null)}
      returnKeyType="done"
      selectTextOnFocus
      maxFontSizeMultiplier={PLAIN}
      // Room for the word and a little more, as a dotted line on a form has.
      style={[styles.blank, { width: Math.max(86, [...text].length * 10.5 + 26) }]}
    />
  );
}

/** The words a list uses, as a sentence with the gaps filled in. */
export function WordsSentence({ value, onChange }: { value: Wording; onChange: (wording: Wording) => void }) {
  return (
    <View style={styles.sentence}>
      <Text style={styles.printed}>Each</Text>
      <Blank value={value.noun} label="Word for one thing on the list" onCommit={(noun) => onChange({ ...value, noun })} />
      <Text style={styles.printed}>starts out</Text>
      <Blank value={value.todo} label="Word for not done yet" onCommit={(todo) => onChange({ ...value, todo })} />
      <Text style={styles.printed}>and ends up</Text>
      <Blank value={value.done} label="Word for done" onCommit={(done) => onChange({ ...value, done })} />
    </View>
  );
}

/** Pairs of words to take as they are. */
export function WordSuggestions({
  topic,
  value,
  onChange,
}: {
  topic: Topic;
  value: Wording;
  onChange: (wording: Wording) => void;
}) {
  return (
    <View style={styles.suggestions}>
      {wordingChoices(topic).map((choice) => {
        const on = sameWording(choice, value);
        return (
          <Pressable
            key={choice.done}
            accessibilityRole="button"
            aria-selected={on}
            accessibilityLabel={`Use the words ${choice.todo} and ${choice.done}`}
            onPress={() => {
              haptic.step();
              onChange(choice);
            }}
            style={styles.suggestion}>
            {on ? <Sketch mark="swipe" color={colors.highlighter} seed={choice.done.length} style={styles.swipe} /> : null}
            <Text style={styles.suggestionText}>
              {choice.todo} / {choice.done}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The same line before and after, in the words chosen. Tap to see it change. */
export function SampleLine({ title, wording }: { title: string; wording: Wording }) {
  const [ticked, setTicked] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Example: ${title}, ${ticked ? wording.done : wording.todo}. Tap to see it ${ticked ? 'undone' : 'ticked'}`}
      onPress={() => {
        haptic.tap();
        setTicked((current) => !current);
      }}
      style={styles.sample}>
      <View style={styles.sampleMargin} />
      <PencilTick seed={5} ticked={ticked} />
      <View style={styles.sampleWords}>
        <Lined style={[styles.sampleTitle, ticked && { color: colors.pencil }]} numberOfLines={1}>
          {title}
        </Lined>
        <Text style={styles.sampleState}>{ticked ? `${wording.done} today` : wording.todo}</Text>
      </View>
      {ticked ? null : <Text style={styles.try}>try it</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sentence: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm, rowGap: space.xs },
  printed: { fontFamily: font.inter.regular, fontSize: 17, lineHeight: 26, color: colors.ink },
  blank: {
    height: minTouch,
    padding: 0,
    paddingHorizontal: 4,
    fontFamily: font.caveat.bold,
    fontSize: 24,
    textAlign: 'center',
    color: '#1D3A6E',
    borderBottomWidth: 1.5,
    borderStyle: 'dotted',
    borderBottomColor: colors.pencil,
   
  },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xs, marginLeft: -space.sm, marginTop: space.sm },
  suggestion: { minHeight: minTouch, justifyContent: 'center', paddingHorizontal: space.sm },
  swipe: { top: 9, bottom: 9 },
  suggestionText: { fontFamily: font.inter.medium, fontSize: 14, color: colors.ink },
  sample: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 62,
    marginTop: space.md,
    paddingHorizontal: space.sm,
    backgroundColor: colors.paper,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: colors.rule,
  },
  sampleMargin: { position: 'absolute', left: 48, top: 0, bottom: 0, width: 1.5, backgroundColor: colors.margin, opacity: 0.6 },
  sampleWords: { flex: 1, minWidth: 0, marginLeft: space.sm },
  sampleTitle: { fontFamily: font.inter.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  sampleState: { fontFamily: font.mono.medium, fontSize: 12, lineHeight: 17, color: colors.pencil },
  try: { fontFamily: font.caveat.bold, fontSize: 18, color: colors.pencil, marginRight: space.xs },
});
