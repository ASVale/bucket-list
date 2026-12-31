import IconCamera from '@tabler/icons-react-native/IconCamera';
import { useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { VISIT_LIMITS, visitsOf, type ItemView, type Visit } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { useStore } from '@/state/store';
import type { ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';

import { LiveText } from '../a11y/Live';
import { Print } from '../pictures/Print';
import { picturePaths } from '../pictures/words';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { PencilField } from '../sketch/PencilField';
import { colors, space } from '../tokens';
import { againWords } from './again';
import { ConfirmSlip } from './ConfirmSlip';
import { DateControl } from './DateControl';
import { whenPhrase } from './dateMaths';
import { Entry } from './Sheet';
import { capitalise } from './words';

/** More than this and the earlier ones are folded away until asked for. */
const SHOWN = 5;
/** A comment longer than this is folded to a few lines. */
const LONG = 260;

/**
 * Going back to something already done. One quiet question under the first time;
 * nothing is asked for, and none of it changes the date, the score or any count.
 */
export function WentAgain({ list, item }: { list: ListState; item: ItemView }) {
  const router = useRouter();
  const { collection, tracker } = list;
  const visits = visitsOf(tracker.entries[item.id]);
  const again = againWords(collection.wording);
  /** The visit being written: an id, or 'new'. */
  const [writing, setWriting] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [refused, setRefused] = useState(false);
  const store = useStore.getState;

  // The bin bags are bought every week.
  if (collection.kind === 'checklist') return null;

  const toPicture = (visitId: string, view = false) => {
    const paths = picturePaths(collection.id, item.id, visitId);
    router.push((view ? paths.view : paths.edit) as Href);
  };
  const full = visits.length >= VISIT_LIMITS.perItem;
  const hidden = all || visits.length <= SHOWN + 1 ? 0 : visits.length - SHOWN;

  return (
    <Entry mark={visits.length > 0 ? 'done' : 'none'} label={visits.length > 0 ? again : undefined}>
      {hidden > 0 ? <TextButton label={`Show the ${hidden} before these`} onPress={() => setAll(true)} /> : null}
      {visits.slice(hidden).map((visit) => (
        <View key={visit.id} style={styles.visit}>
          {writing === visit.id ? (
            <VisitForm
              title={item.title}
              visit={visit}
              onSave={(at, note) => store().editVisit(collection.id, item.id, visit.id, { at, note })}
              onClose={() => setWriting(null)}
            />
          ) : removing === visit.id ? (
            <ConfirmSlip
              question="Take this one off?"
              consequence={`It was ${whenPhrase(new Date(visit.at), new Date())}. ${lossOf(visit)} ${item.title} stays ${collection.wording.done}. It cannot be undone.`}
              confirmLabel="Take it off"
              cancelLabel="Keep it"
              onCancel={() => setRemoving(null)}
              onConfirm={() => {
                setRemoving(null);
                haptic.warned();
                store().removeVisit(collection.id, item.id, visit.id);
              }}
            />
          ) : (
            <VisitLine
              visit={visit}
              title={item.title}
              onEdit={() => setWriting(visit.id)}
              onRemove={() => setRemoving(visit.id)}
              onPicture={(view) => toPicture(visit.id, view)}
            />
          )}
        </View>
      ))}
      {writing === 'new' ? (
        <VisitForm
          title={item.title}
          onSave={(at, note) => {
            const id = store().addVisit(collection.id, item.id, { at, note });
            setRefused(id === null);
            return id;
          }}
          onPicture={toPicture}
          onClose={() => setWriting(null)}
        />
      ) : full ? (
        <Text maxFontSizeMultiplier={PLAIN} style={styles.quiet}>That is all {VISIT_LIMITS.perItem} there is room for. Take one off to write another.</Text>
      ) : (
        <TextButton
          label={visits.length > 0 ? 'And again?' : `${again}?`}
          accessibilityLabel={`${again}? Write down another time for ${item.title}`}
          onPress={() => {
            setRefused(false);
            setWriting('new');
          }}
        />
      )}
      {refused ? (
        <LiveText maxFontSizeMultiplier={PLAIN} how="assertive" style={styles.quiet}>It could not be kept. This device may be short of room.</LiveText>
      ) : null}
    </Entry>
  );
}

function lossOf({ note, picture }: Visit): string {
  if (note && picture) return 'What you wrote and its picture go with it.';
  if (note) return 'What you wrote goes with it.';
  return picture ? 'Its picture goes with it.' : 'Nothing is written on it.';
}

function VisitLine({ visit, title, onEdit, onRemove, onPicture }: {
  visit: Visit;
  title: string;
  onEdit: () => void;
  onRemove: () => void;
  onPicture: (view: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const when = whenPhrase(new Date(visit.at), new Date());
  const long = (visit.note?.length ?? 0) > LONG;
  return (
    <>
      <View style={styles.line}>
        <View style={styles.words}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.when}>{capitalise(when)}</Text>
          {visit.note ? (
            <Text maxFontSizeMultiplier={PLAIN} style={styles.note} numberOfLines={long && !open ? 5 : undefined}>{visit.note}</Text>
          ) : null}
          {long ? <TextButton label={open ? 'Fold it up' : 'Read it all'} onPress={() => setOpen(!open)} /> : null}
        </View>
        {visit.picture ? (
          <Print picture={visit.picture} size={84} tilt={2} label={`Picture of ${title}, ${when}`} onPress={() => onPicture(true)} />
        ) : null}
      </View>
      <View style={styles.actions}>
        <TextButton label="Change" accessibilityLabel={`Change what you wrote ${when}`} onPress={onEdit} />
        {visit.picture ? null : (
          <TextButton label="Add a picture" accessibilityLabel={`Add a picture from ${when}`} onPress={() => onPicture(false)} />
        )}
        <TextButton destructive label="Take off" accessibilityLabel={`Take off the time ${when}`} onPress={onRemove} />
      </View>
    </>
  );
}

/** The day and a comment. Words left in it are kept when the card closes, as a note's are. */
function VisitForm({ title, visit, onSave, onPicture, onClose }: {
  title: string;
  visit?: Visit;
  /** The id of a new one, or null if there was no room for it. */
  onSave: (at: string, note: string | undefined) => string | null | void;
  /** Left out once it is written down: its line has a place for a picture. */
  onPicture?: (visitId: string) => void;
  onClose: () => void;
}) {
  const [at, setAt] = useState(() => (visit ? new Date(visit.at) : new Date()));
  const [note, setNote] = useState(visit?.note ?? '');
  /** What has been changed and not kept yet. */
  const loose = useRef<(() => void) | null>(null);
  const hold = (day: Date, words: string) => {
    const changed = visit
      ? words.trim() !== (visit.note ?? '') || day.toISOString() !== new Date(visit.at).toISOString()
      : words.trim() !== '';
    loose.current = changed ? () => void onSave(day.toISOString(), words.trim() || undefined) : null;
  };
  const flush = useCallback(() => {
    loose.current?.();
    loose.current = null;
  }, []);
  useEffect(() => flush, [flush]);

  const save = (withPicture = false) => {
    loose.current = null;
    haptic.thud();
    const id = onSave(at.toISOString(), note.trim() || undefined);
    onClose();
    if (withPicture && id) onPicture?.(id);
  };
  const left = VISIT_LIMITS.note - note.length;

  return (
    <View style={styles.form}>
      <DateControl
        value={at}
        onChange={(day) => {
          setAt(day);
          hold(day, note);
        }}
      />
      <PencilField
        multiline
        value={note}
        maxLength={VISIT_LIMITS.note}
        placeholder="How was it this time?"
        placeholderTextColor={colors.pencil}
        accessibilityLabel={`What you want to say about ${title} this time`}
        onChangeText={(words) => {
          setNote(words);
          hold(at, words);
        }}
        style={styles.field}
      />
      {left <= 200 ? <LiveText maxFontSizeMultiplier={PLAIN} style={styles.quiet}>{left} characters left</LiveText> : null}
      <InkButton label={visit ? 'Keep the changes' : 'Write it down'} onPress={() => save()} />
      {onPicture ? (
        <PencilButton
          label="Write it down and add a picture"
          icon={<IconCamera size={20} color={colors.ink} strokeWidth={1.7} />}
          onPress={() => save(true)}
        />
      ) : null}
      <TextButton
        label="Never mind"
        onPress={() => {
          loose.current = null;
          onClose();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  visit: { borderBottomWidth: 1, borderBottomColor: colors.rule, paddingTop: space.sm, marginBottom: space.xs },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  words: { flex: 1, minWidth: 0 },
  when: { fontFamily: font.mono.medium, fontSize: 14, lineHeight: 20, color: colors.ink },
  note: { fontFamily: font.caveat.semibold, fontSize: 23, lineHeight: 29, color: colors.ink, marginTop: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xl },
  form: { gap: space.md, paddingVertical: space.sm },
  field: {
    minHeight: 92,
    paddingHorizontal: 0,
    paddingVertical: space.sm,
    fontFamily: font.caveat.semibold,
    fontSize: 24,
    lineHeight: 30,
    color: colors.ink,
    textAlignVertical: 'top',
    borderBottomWidth: 1,
    borderBottomColor: colors.pencil,
  },
  quiet: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
});
