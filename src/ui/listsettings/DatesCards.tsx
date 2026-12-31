import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { dateIn, type CalendarDate, type Pace, type Wording } from '@/core';
import { PencilTick } from '@/forms/plain/PencilTick';
import { haptic } from '@/forms/shared/haptics';
import { useSettings } from '@/state/settings';
import { useStore } from '@/state/store';
import { useListMeta } from '@/state/useList';

import { CalendarPage } from '../sheets/CalendarPage';
import { CalendarStub } from '../sheets/CalendarStub';
import { Chip } from '../sheets/Chip';
import { asDate, howFar, quickTargets } from '../sheets/futureDates';
import { PencilButton, TextButton } from '../sketch/buttons';
import { useWordSize } from '../sketch/useWordSize';
import { LiveView } from '../a11y/Live';
import { space } from '../tokens';
import { PaperClip, Scrap, scrapText, Tag } from './scraps';
import { paceSentence, reminderSentence } from './words';
import { PLAIN } from '@/ui/a11y/textScale';

/** The note clipped in: when the whole list is to be finished by. */
export function FinishByNote({
  listId,
  finishBy,
  pace,
  wording,
}: {
  listId: string;
  finishBy: CalendarDate | undefined;
  pace: Pace | null;
  wording: Wording;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [today] = useState(() => dateIn(new Date()));
  const { large } = useWordSize();
  const { setTarget, clearTarget } = useStore.getState();
  return (
    <View>
      <PaperClip />
      <Scrap colour="#FFF1A8" tilt={open ? 0 : -0.8} style={styles.note}>
        <Text maxFontSizeMultiplier={PLAIN} style={[scrapText.strong, styles.noteTitle]} accessibilityRole="header">
          Finish it by
        </Text>
        {finishBy ? (
          <View style={[styles.dated, large && styles.wrap]}>
            <CalendarStub date={asDate(finishBy)} />
            <LiveView arrives={false} style={large ? styles.beside : styles.words}>
              <Text maxFontSizeMultiplier={PLAIN} style={scrapText.strong}>{howFar(finishBy, today)}</Text>
              {pace ? <Text maxFontSizeMultiplier={PLAIN} style={scrapText.body}>{paceSentence(pace, wording)}</Text> : null}
            </LiveView>
          </View>
        ) : (
          <Text maxFontSizeMultiplier={PLAIN} style={scrapText.body}>
            No date set. Give it one and you will see how many a month that means.
          </Text>
        )}
        {open ? (
          <View style={styles.picker}>
            <View style={styles.chips}>
              {quickTargets(today).map(({ label, on }) => (
                <Chip key={label} label={label} on={finishBy === on} onPress={() => setTarget(listId, on)} />
              ))}
            </View>
            <CalendarPage value={finishBy ?? null} onChange={(on) => setTarget(listId, on)} />
          </View>
        ) : null}
        <View style={styles.links}>
          <TextButton
            label={open ? 'That’s it' : finishBy ? 'Change the date' : 'Set a date'}
            onPress={() => setOpen(!open)}
          />
          {finishBy ? (
            <TextButton
              label="Take it off"
              accessibilityLabel="Take the finish date off"
              destructive
              onPress={() => {
                clearTarget(listId);
                setOpen(false);
              }}
            />
          ) : null}
          <TextButton label="See the timeline" onPress={() => router.replace(`/list/${listId}/timeline` as never)} />
        </View>
      </Scrap>
    </View>
  );
}

/** Whether this list may remind, tied on like a luggage tag. */
export function ReminderTag({ listId }: { listId: string }) {
  const router = useRouter();
  const reminders = useSettings((state) => state.reminders);
  const muted = reminders.muted.includes(listId);
  return (
    <Tag title="Reminders">
      <Pressable
        accessibilityRole="switch"
        aria-checked={!muted}
        accessibilityLabel="Let this list remind me"
        onPress={() => {
          haptic.step();
          useSettings.getState().setMuted(listId, !muted);
        }}
        style={styles.toggle}>
        <PencilTick seed={9} ticked={!muted} />
        <Text maxFontSizeMultiplier={PLAIN} style={[scrapText.strong, styles.words]}>Let this list remind me</Text>
      </Pressable>
      <Text maxFontSizeMultiplier={PLAIN} style={[scrapText.quiet, { color: '#4A3A1D' }]}>{reminderSentence(reminders, muted)}</Text>
      <TextButton label="Reminders for the whole app" onPress={() => router.push('/settings/notifications' as never)} />
    </Tag>
  );
}

/** A strip off the list itself, and the way to change many lines at once. */
export function ItemsStrip({ listId, count, noun, films }: { listId: string; count: string; noun: string; films?: boolean }) {
  const router = useRouter();
  const fixed = useListMeta(listId)?.fixed;
  return (
    <Scrap title={count} tilt={-0.4}>
      <Text maxFontSizeMultiplier={PLAIN} style={scrapText.body}>
        {fixed
          ? 'A fixed set, the same for everybody who keeps it. You can make it your own and change what is on it.'
          : 'Rename them, sort them into sections, tag them or clear some out, several at a time.'}
      </Text>
      <PencilButton
        label="Edit what’s on it"
        accessibilityLabel={`Edit every ${noun} on the list`}
        onPress={() => router.push(`/list/${listId}/edit` as never)}
        style={styles.edit}
      />
      <TextButton label="Add from a spreadsheet" onPress={() => router.push(`/import?to=${listId}` as never)} />
      {films ? <TextButton label="Bring in from Letterboxd" onPress={() => router.push(`/letterboxd?to=${listId}` as never)} /> : null}
    </Scrap>
  );
}

const styles = StyleSheet.create({
  note: { paddingTop: 30 },
  noteTitle: { fontSize: 18, marginLeft: 38, marginBottom: space.sm },
  dated: { flexDirection: 'row', gap: space.lg, alignItems: 'center', marginBottom: space.sm },
  words: { flex: 1 },
  wrap: { flexWrap: 'wrap' },
  beside: { flexGrow: 1, flexShrink: 1, flexBasis: 170 },
  picker: { marginTop: space.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -space.sm },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  edit: { marginTop: space.md },
});
