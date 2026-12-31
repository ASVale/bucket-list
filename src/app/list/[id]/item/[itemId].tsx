import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { flags } from '@/config/flags';
import { hasShortlist, takesRecipe, type ItemView } from '@/core';
import { catalogue, resolveFormId } from '@/forms/catalogue';
import { haptic } from '@/forms/shared/haptics';
import { canEditItem, getCollection, useStore } from '@/state/store';
import { useItem, useListMeta, type ListState } from '@/state/useList';
import { PictureEntry } from '@/ui/pictures/PictureEntry';
import { RecipeEntry } from '@/ui/recipes/RecipeEntry';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { CalendarStub } from '@/ui/sheets/CalendarStub';
import { ConfirmSlip } from '@/ui/sheets/ConfirmSlip';
import { DateControl } from '@/ui/sheets/DateControl';
import { DueEntry } from '@/ui/sheets/DueEntry';
import { whenPhrase } from '@/ui/sheets/dateMaths';
import { OnLetterboxd } from '@/ui/letterboxd/OnLetterboxd';
import { MissingCard } from '@/ui/sheets/MissingCard';
import { NoteField } from '@/ui/sheets/NoteField';
import { QueueStrip } from '@/ui/sheets/QueueStrip';
import { RealPicture } from '@/ui/sheets/RealPicture';
import { WentAgain } from '@/ui/sheets/WentAgain';
import { ScoreMark } from '@/ui/sheets/ScoreMark';
import { EDGE, Entry, INDENT, Sheet, useCloseSheet, useScrollToFoot } from '@/ui/sheets/Sheet';
import { capitalise, goesWith, ordinal, sentimentWords, specimenLines } from '@/ui/sheets/words';
import { InkButton, PencilButton, TextButton } from '@/ui/sketch/buttons';
import { useWordSize } from '@/ui/sketch/useWordSize';
import { ItemComments } from '@/ui/social/comments/ItemComments';
import { GroupThing } from '@/ui/social/group/GroupThing';
import { groupsTick, WithGroup } from '@/ui/social/group/WithGroup';
import { colors, space } from '@/ui/tokens';
import { BucketScreen } from '@/ui/brand/BucketLoad';

export default function ItemSheet() {
  const { id, itemId, due } = useLocalSearchParams<{ id: string; itemId: string; due?: string }>();
  const hydrated = useStore((state) => state.hydrated);
  const found = useItem(id, itemId);
  const meta = useListMeta(id);
  const close = useCloseSheet(getCollection(id) ? id : undefined);
  // Blank while the sheet slides away after its item has been removed.
  const [leaving, setLeaving] = useState(false);

  if (leaving) return <View style={{ flex: 1, backgroundColor: colors.card }} />;
  if (!hydrated) return <BucketScreen label="Fetching your list" quiet backdrop={colors.card} />;
  if (!found) {
    return (
      <MissingCard
        eyebrow="Nothing here"
        title="This card is blank"
        text="There is nothing on this list by that name. It may have been taken off."
        onClose={close}
      />
    );
  }
  const { list, item } = found;
  if (meta?.visibility === 'group' && meta.groupId) return <GroupThing list={list} item={item} groupId={meta.groupId} />;

  return (
    <Sheet
      eyebrow={list.collection.title}
      title={item.title}
      closeLabel="Close"
      onClose={close}
      under={item.subtitle ? <Text maxFontSizeMultiplier={PLAIN} style={styles.subtitle}>{item.subtitle}</Text> : null}>
      {item.picture ? <PictureEntry collection={list.collection} item={item} /> : null}
      <RealPicture list={list} item={item} />
      <Specimen item={item} />
      {takesRecipe(list.collection, item) ? <RecipeEntry listId={list.collection.id} item={item} /> : null}
      <WithGroup list={list} item={item} />
      {item.status === 'done' ? (
        <DoneCard list={list} item={item} />
      ) : (
        <TodoCard list={list} item={item} dating={due === '1'} />
      )}
      <OnLetterboxd list={list} itemId={item.id} />
      <Entry label="Your note">
        <NoteField listId={list.collection.id} item={item} />
      </Entry>
      {item.picture ? null : <PictureEntry collection={list.collection} item={item} />}
      {/* Comments: owned by src/ui/social/comments. Draws nothing on a private list. */}
      <ItemComments listId={list.collection.id} itemId={item.id} />
      {item.status === 'done' && !groupsTick(list, item) ? <UndoEntry list={list} item={item} /> : null}
      {canEditItem(list.collection.id, item.id) ? (
        <RemoveEntry
          item={item}
          onRemove={() => {
            setLeaving(true);
            haptic.warned();
            useStore.getState().removeItem(list.collection.id, item.id);
            close();
          }}
        />
      ) : null}
    </Sheet>
  );
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Printed particulars, one per ruled line. Nothing is shown if none are known. */
function Specimen({ item }: { item: ItemView }) {
  const { scale, large } = useWordSize();
  const lines: [string, string][] = [];
  if (item.group) lines.push(['Section', item.group]);
  lines.push(...specimenLines(item.facts));
  if (item.tags?.length) lines.push(['Tags', item.tags.join(', ')]);
  if (lines.length === 0) return null;
  return (
    <View style={styles.specimen}>
      {lines.map(([label, value]) => (
        <View key={label} style={[styles.line, large && styles.wrap]} accessible accessibilityLabel={`${label}: ${value}`}>
          <Text maxFontSizeMultiplier={PLAIN} style={[styles.lineLabel, { width: 92 + 22 * (scale - 1) }]}>{label}</Text>
          <Text maxFontSizeMultiplier={PLAIN} style={[styles.lineValue, large && styles.beside]}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

interface CardProps {
  list: ListState;
  item: ItemView;
}

function TodoCard({ list, item, dating }: CardProps & { dating: boolean }) {
  const router = useRouter();
  const { collection, todo } = list;
  const isNext = list.next?.id === item.id && item.shortlisted === true;
  const apart = hasShortlist(collection);
  return (
    <>
      <Entry mark="open">
        {!apart ? (
          <QueueStrip rank={item.rank ?? 1} total={todo.length} />
        ) : item.shortlisted ? (
          // Ranks run through the shortlist first, so its own places are its ranks.
          <QueueStrip rank={item.rank ?? 1} total={list.shortlist.length} where="on the shortlist" />
        ) : (
          <Text maxFontSizeMultiplier={PLAIN} style={styles.notChosen}>Not on the shortlist</Text>
        )}
      </Entry>
      <Entry>
        <View style={styles.actions}>
          <InkButton
            label={`Mark as ${collection.wording.done}`}
            onPress={() => {
              useStore.getState().tick(collection.id, item.id);
              haptic.ticked();
              // Nobody needs asking how the bin bags were.
              if (collection.kind !== 'checklist') {
                router.replace(`/list/${collection.id}/rate/${item.id}`);
              }
            }}
          />
          <Text maxFontSizeMultiplier={PLAIN} style={styles.howTo}>{`On the list itself: ${lowerFirst(catalogue[resolveFormId(collection.formId)].howToTick)}`}</Text>
          <PencilButton
            label={isNext ? 'Already next' : 'Do next'}
            accessibilityLabel={isNext ? `${item.title} is already next` : `Do ${item.title} next`}
            disabled={isNext}
            onPress={() => {
              useStore.getState().makeNext(collection.id, item.id);
              haptic.thud();
            }}
          />
          {apart ? (
            <TextButton
              label={item.shortlisted ? 'Take it off the shortlist' : 'Put it on the shortlist'}
              onPress={() => {
                const { shortlist, unshortlist } = useStore.getState();
                (item.shortlisted ? unshortlist : shortlist)(collection.id, item.id);
              }}
            />
          ) : null}
        </View>
      </Entry>
      {flags.dueDates ? <DueEntry listId={collection.id} item={item} startOpen={dating} /> : null}
    </>
  );
}

function DoneCard({ list, item }: CardProps) {
  const router = useRouter();
  const [dating, setDating] = useState(false);
  const { large } = useWordSize();
  const { collection, tracker } = list;
  const words = sentimentWords(collection.wording);
  const doneAt = item.doneAt ? new Date(item.doneAt) : null;
  const band = item.sentiment ? tracker.ratings[item.sentiment] : [];
  const rate = () => router.push(`/list/${collection.id}/rate/${item.id}`);
  const when = doneAt ? whenPhrase(doneAt, new Date()) : 'some time ago';

  return (
    <>
      <Entry mark="done" label={`${capitalise(collection.wording.done)} ${when}`}>
        {dating ? (
          <>
            <DateControl
              value={doneAt ?? new Date()}
              onChange={(date) => useStore.getState().setDoneAt(collection.id, item.id, date)}
            />
            <TextButton label="That’s the date" onPress={() => setDating(false)} />
          </>
        ) : (
          <View style={[styles.dateRow, large && styles.wrap]}>
            {doneAt ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Change the date"
                onPress={() => {
                  haptic.tap();
                  setDating(true);
                }}
                style={({ pressed }) => ({ transform: [{ rotate: pressed ? '0deg' : '-2deg' }] })}>
                <CalendarStub date={doneAt} />
              </Pressable>
            ) : null}
            <TextButton label={doneAt ? 'Change the date' : 'Add a date'} onPress={() => setDating(true)} />
          </View>
        )}
      </Entry>

      {collection.kind === 'checklist' ? null : item.score !== undefined && item.sentiment ? (
        <Entry mark="done" label={words[item.sentiment].label}>
          <View style={[styles.scoreRow, large && styles.under]}>
            <ScoreMark value={item.score} />
            <Text maxFontSizeMultiplier={PLAIN} style={[styles.scoreText, large && styles.whole]}>
              {band.length === 1
                ? 'Out of 10. The only one you’ve put here so far.'
                : `Out of 10. ${ordinal(band.indexOf(item.id) + 1)} of ${band.length} under “${words[item.sentiment].label}”.`}
            </Text>
          </View>
          <View style={[styles.scoreActions, large && styles.wrap]}>
            <PencilButton label="Rate again" onPress={rate} style={large ? styles.growLarge : styles.grow} />
            <TextButton
              label="Clear rating"
              onPress={() => {
                useStore.getState().unrate(collection.id, item.id);
                haptic.warned();
              }}
            />
          </View>
        </Entry>
      ) : (
        <Entry mark="open" label="Not rated yet">
          <InkButton label="Rate it" accessibilityLabel={`Rate ${item.title}`} onPress={rate} />
        </Entry>
      )}
      <WentAgain list={list} item={item} />
    </>
  );
}

function UndoEntry({ list, item }: CardProps) {
  const [asking, setAsking] = useState(false);
  const toFoot = useScrollToFoot();
  const { done } = list.collection.wording;
  const checklist = list.collection.kind === 'checklist';
  const untick = () => {
    useStore.getState().untick(list.collection.id, item.id);
    haptic.warned();
  };
  const kept = [item.note && 'note', item.picture && 'picture', item.visits?.length && 'later visits'].filter(Boolean);
  const stays = kept.length === 0 ? '' : ` Your ${kept.join(', ').replace(/, ([^,]*)$/, ' and $1')} ${kept.length > 1 || item.visits?.length ? 'stay' : 'stays'}.`;
  const losses = item.score !== undefined ? 'its date and its rating' : 'its date';
  return (
    <Entry>
      {asking ? (
        <ConfirmSlip
          question={`Not ${done} after all?`}
          consequence={`${item.title} goes back to the top of the ${hasShortlist(list.collection) ? 'shortlist' : 'queue'}. You’ll lose ${losses}.${stays}`}
          confirmLabel={`Not ${done}`}
          cancelLabel="Keep it"
          onCancel={() => setAsking(false)}
          onShown={toFoot}
          onConfirm={untick}
        />
      ) : (
        <TextButton
          destructive
          label={`Not ${done} after all`}
          onPress={() => (checklist ? untick() : setAsking(true))}
        />
      )}
    </Entry>
  );
}

function RemoveEntry({ item, onRemove }: { item: ItemView; onRemove: () => void }) {
  const [asking, setAsking] = useState(false);
  const toFoot = useScrollToFoot();
  return (
    <Entry>
      {asking ? (
        <ConfirmSlip
          question={`Remove ${item.title}?`}
          consequence={goesWith(item) ?? 'Nothing is ticked, rated or noted on it. It cannot be undone.'}
          confirmLabel="Remove"
          cancelLabel="Keep it"
          onCancel={() => setAsking(false)}
          onShown={toFoot}
          onConfirm={onRemove}
        />
      ) : (
        <TextButton destructive label="Remove from this list" onPress={() => setAsking(true)} />
      )}
    </Entry>
  );
}

const styles = StyleSheet.create({
  subtitle: { fontFamily: font.inter.regular, fontSize: 16, color: colors.pencil },
  specimen: { paddingLeft: INDENT, paddingRight: EDGE },
  line: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.rule,
    paddingVertical: 8,
  },
  lineLabel: { fontFamily: font.inter.regular, fontSize: 13, color: colors.pencil },
  lineValue: { flex: 1, fontFamily: font.mono.medium, fontSize: 13, lineHeight: 18, color: colors.ink },
  notChosen: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.pencil },
  actions: { gap: space.md },
  howTo: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: space.xl, marginVertical: 4 },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginLeft: -4 },
  scoreText: { flex: 1, fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
  scoreActions: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginTop: space.md },
  grow: { flex: 1 },
  // For words much bigger than usual.
  wrap: { flexWrap: 'wrap', rowGap: space.sm },
  beside: { flexGrow: 1, flexShrink: 1, flexBasis: 150 },
  under: { flexDirection: 'column', alignItems: 'flex-start', gap: space.sm },
  whole: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto' },
  growLarge: { flexGrow: 1 },
});
