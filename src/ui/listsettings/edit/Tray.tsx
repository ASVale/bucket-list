import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { ItemView } from '@/core';
import { upperFirst } from '@/core/schedule/words';
import { haptic } from '@/forms/shared/haptics';
import { TEXT_LIMITS } from '@/state/store';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { ConfirmSlip } from '../../sheets/ConfirmSlip';
import { PencilButton, TextButton } from '../../sketch/buttons';
import { PencilField } from '../../sketch/PencilField';
import { Sketch } from '../../sketch/Sketch';
import { LiveText } from '../../a11y/Live';
import { useWordSize } from '../../sketch/useWordSize';
import { colors, minTouch, space } from '../../tokens';
import { lossOf, tagSpread } from './bulk';

export type Job = 'section' | 'tags' | 'delete' | null;

export interface TrayProps {
  chosen: ItemView[];
  sections: string[];
  tags: string[];
  noun: string;
  doneWord: string;
  /** "3 films" */
  countLabel: string;
  job: Job;
  onJob: (job: Job) => void;
  onMove: (section: string | undefined) => void;
  onTag: (tag: string, on: boolean) => void;
  onDelete: () => void;
  /** What deleting them takes with it, where that is not simply everything on them. */
  loss?: string;
  onClear: () => void;
  /** Stands beside the list, so it is there before anything is chosen. */
  standing: boolean;
}

/** What can be done with the lines that are chosen. */
export function Tray(props: TrayProps) {
  const { chosen, sections, tags, noun, countLabel, job, onJob, standing } = props;
  const { large } = useWordSize();
  // In big words the whole tray scrolls, so the choices in it need not.
  const choices = large && !standing ? null : styles.choices;
  if (chosen.length === 0) {
    return standing ? (
      <View>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.heading}>Choose some lines</Text>
        <Text maxFontSizeMultiplier={PLAIN} style={styles.text}>
          Cross the boxes in the margin, then move them to a section, tag them or delete them together. A section’s own
          box takes everything in it.
        </Text>
        <Text maxFontSizeMultiplier={PLAIN} style={[styles.text, { marginTop: space.md }]}>Tap a {noun} to change its name.</Text>
      </View>
    ) : null;
  }

  if (job === 'delete') {
    return (
      <ConfirmSlip
        question={`Delete ${countLabel}?`}
        consequence={props.loss ?? lossOf(chosen, props.doneWord)}
        confirmLabel="Delete"
        cancelLabel="Keep"
        onCancel={() => onJob(null)}
        onConfirm={props.onDelete}
      />
    );
  }

  return (
    <View>
      <View style={styles.top}>
        <LiveText maxFontSizeMultiplier={PLAIN} style={styles.heading}>
          {job === 'section' ? `Move ${countLabel} to` : job === 'tags' ? `Tag ${countLabel}` : `${upperFirst(countLabel)} chosen`}
        </LiveText>
        <TextButton
          label={job ? 'Back' : 'Let go'}
          accessibilityLabel={job ? 'Back to what you can do' : 'Choose none'}
          onPress={() => (job ? onJob(null) : props.onClear())}
        />
      </View>
      {job === 'section' ? (
        <>
          <ScrollView style={choices} keyboardShouldPersistTaps="handled">
            {sections.map((name) => (
              <Choice key={name} label={name} state="none" role="button" onPress={() => props.onMove(name)} />
            ))}
            {chosen.some((item) => item.group) ? (
              <Choice label="No section" state="none" role="button" onPress={() => props.onMove(undefined)} />
            ) : null}
          </ScrollView>
          <WriteOne label="A new section" action="Move" onWrite={props.onMove} />
        </>
      ) : job === 'tags' ? (
        <>
          <ScrollView style={choices} keyboardShouldPersistTaps="handled">
            {tags.map((tag) => {
              const state = tagSpread(chosen, tag);
              return (
                <Choice
                  key={tag}
                  label={tag}
                  state={state}
                  role="checkbox"
                  onPress={() => props.onTag(tag, state !== 'all')}
                />
              );
            })}
          </ScrollView>
          <WriteOne label="A new tag" action="Add" onWrite={(tag) => props.onTag(tag, true)} />
        </>
      ) : (
        <View style={[styles.jobs, large && styles.jobsLarge, standing && { flexDirection: 'column' }]}>
          <PencilButton label="Section" accessibilityLabel="Move to a section" onPress={() => onJob('section')} style={!standing && (large ? styles.jobLarge : styles.job)} />
          <PencilButton label="Tags" onPress={() => onJob('tags')} style={!standing && (large ? styles.jobLarge : styles.job)} />
          <PencilButton
            label="Delete"
            onPress={() => {
              haptic.warned();
              onJob('delete');
            }}
            style={!standing && (large ? styles.jobLarge : styles.job)}
          />
        </View>
      )}
    </View>
  );
}

function Choice(props: { label: string; state: 'all' | 'some' | 'none'; role: 'button' | 'checkbox'; onPress: () => void }) {
  const { label, state, role, onPress } = props;
  const { large } = useWordSize();
  return (
    <Pressable
      accessibilityRole={role}
      aria-checked={role === 'checkbox' ? state === 'some' ? 'mixed' : state === 'all' : undefined}
      accessibilityLabel={label}
      onPress={() => {
        haptic.step();
        onPress();
      }}
      style={({ pressed }) => [styles.choice, { opacity: pressed ? 0.5 : 1 }]}>
      <View style={styles.choiceName}>
        {state === 'all' ? <Sketch mark="swipe" color={colors.highlighter} seed={label.length} style={styles.swipe} /> : null}
        <Text maxFontSizeMultiplier={PLAIN} style={styles.choiceText} numberOfLines={large ? undefined : 1}>
          {label}
        </Text>
      </View>
      {role === 'checkbox' && state !== 'none' ? (
        <Text maxFontSizeMultiplier={PLAIN} style={styles.state}>{state === 'all' ? 'on all' : 'on some'}</Text>
      ) : null}
    </Pressable>
  );
}

function WriteOne({ label, action, onWrite }: { label: string; action: string; onWrite: (text: string) => void }) {
  const [text, setText] = useState('');
  const write = () => {
    if (!text.trim()) return;
    onWrite(text.trim());
    setText('');
  };
  return (
    <View style={styles.write}>
      <PencilField
        value={text}
        onChangeText={setText}
        maxLength={TEXT_LIMITS.itemTitle}
        accessibilityLabel={label}
        placeholder={`${label}…`}
        placeholderTextColor={colors.pencil}
        returnKeyType="done"
        submitBehavior="submit"
        onSubmitEditing={write}
        style={styles.input}
      />
      {text.trim() ? <TextButton label={action} accessibilityLabel={`${action}: ${text.trim()}`} onPress={write} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.xs },
  heading: { flex: 1, fontFamily: font.inter.bold, fontSize: 18, lineHeight: 24, letterSpacing: -0.3, color: colors.ink },
  text: { fontFamily: font.inter.regular, fontSize: 15, lineHeight: 22, color: '#5F5A50', marginTop: space.xs },
  jobs: { flexDirection: 'row', gap: space.sm },
  job: { flex: 1, paddingHorizontal: space.xs },
  jobsLarge: { flexWrap: 'wrap' },
  jobLarge: { flexGrow: 1 },
  choices: { maxHeight: 220 },
  choice: { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: space.md, borderBottomWidth: 1, borderBottomColor: colors.rule },
  choiceName: { flexShrink: 1 },
  swipe: { left: -4, right: -5 },
  choiceText: { fontFamily: font.inter.medium, fontSize: 16, lineHeight: 24, color: colors.ink },
  state: { fontFamily: font.mono.regular, fontSize: 12, color: colors.pencil },
  write: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderBottomWidth: 1.5, borderBottomColor: colors.ink },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    padding: 0,
    fontFamily: font.inter.medium,
    fontSize: 16,
    color: colors.ink,
   
  },
});
