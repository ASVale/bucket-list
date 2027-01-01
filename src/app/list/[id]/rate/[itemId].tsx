import IconPencil from '@tabler/icons-react-native/IconPencil';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  answer,
  beginRating,
  isSettled,
  maxComparisons,
  opponent,
  type Comparison,
  type ItemView,
  type Sentiment,
  type Verdict,
} from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { getCollection, useStore } from '@/state/store';
import { useItem, type ListState } from '@/state/useList';
import { font } from '@/theme/fonts';
import { PLAIN } from '@/ui/a11y/textScale';
import { PictureOffer } from '@/ui/pictures/PictureEntry';
import { RewardStrip } from '@/ui/rewards/RewardStrip';
import { DateControl } from '@/ui/sheets/DateControl';
import { whenPhrase } from '@/ui/sheets/dateMaths';
import { HeadToHead } from '@/ui/sheets/HeadToHead';
import { MissingCard } from '@/ui/sheets/MissingCard';
import { NoteField } from '@/ui/sheets/NoteField';
import { ScoreMark } from '@/ui/sheets/ScoreMark';
import { SentimentStep } from '@/ui/sheets/SentimentStep';
import { Entry, Sheet, useCloseSheet } from '@/ui/sheets/Sheet';
import { useFirstTime } from '@/ui/sheets/useFirstTime';
import { capitalise, ordinal, questionsLeft, sentimentWords } from '@/ui/sheets/words';
import { InkButton, TextButton } from '@/ui/sketch/buttons';
import { useWordSize } from '@/ui/sketch/useWordSize';
import { colors, minTouch, space } from '@/ui/tokens';
import { BucketScreen } from '@/ui/brand/BucketLoad';

export default function RateSheet() {
  const { id, itemId } = useLocalSearchParams<{ id: string; itemId: string }>();
  const hydrated = useStore((state) => state.hydrated);
  const found = useItem(id, itemId);
  const close = useCloseSheet(getCollection(id) ? id : undefined);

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
  if (found.item.status !== 'done') {
    const { done } = found.list.collection.wording;
    return (
      <MissingCard
        eyebrow={found.list.collection.title}
        title={found.item.title}
        text={`Not ${done} yet, so there is nothing to rate. Tick it off first and this card will come to you.`}
        onClose={close}
      />
    );
  }
  return <RatingCard key={found.item.id} list={found.list} item={found.item} onClose={close} />;
}

type Stage = 'ask' | 'compare' | 'score';

function RatingCard({ list, item, onClose }: { list: ListState; item: ItemView; onClose: () => void }) {
  const { collection, tracker } = list;
  const { wording } = collection;
  // On the narrowest phones the hint can wrap; keep the cards still regardless.
  const { width, large } = useWordSize();
  const narrow = width < 360 && !large;
  const [stage, setStage] = useState<Stage>('ask');
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [asked, setAsked] = useState(0);
  const [dating, setDating] = useState(false);

  // The placement so far is stored after every answer (an unfinished one is
  // valid), so the sheet can be swiped away at any moment and nothing is lost.
  const place = (next: Comparison) => {
    useStore.getState().rate(collection.id, next);
    setComparison(next);
    setStage(isSettled(next) ? 'score' : 'compare');
  };

  const onChoose = (sentiment: Sentiment) => {
    setAsked(0);
    place(beginRating(tracker.ratings, item.id, sentiment));
  };

  const onAnswer = (verdict: Verdict) => {
    if (!comparison) return;
    setAsked((count) => count + 1);
    place(answer(comparison, verdict));
  };

  const rivalId = comparison ? opponent(comparison) : null;
  const rival = rivalId ? list.items.find((candidate) => candidate.id === rivalId) : undefined;
  const doneAt = item.doneAt ? new Date(item.doneAt) : new Date();
  const when = whenPhrase(doneAt, new Date());
  const sentiment = item.sentiment;

  return (
    <Sheet
      eyebrow={collection.title}
      title={item.title}
      closeLabel="Done"
      onClose={onClose}
      under={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${capitalise(wording.done)} ${when}. Change the date`}
          aria-expanded={dating}
          onPress={() => {
            haptic.tap();
            setDating((open) => !open);
          }}
          style={({ pressed }) => [styles.date, { opacity: pressed ? 0.55 : 1 }]}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.dateText}>
            {capitalise(wording.done)} <Text style={styles.dateLink}>{when}</Text>
          </Text>
          <IconPencil size={15} color={colors.pencil} strokeWidth={1.8} />
        </Pressable>
      }>
      <RewardStrip collectionId={collection.id} itemId={item.id} />
      {dating ? (
        <Entry label="When was it?">
          <DateControl
            value={doneAt}
            onChange={(date) => useStore.getState().setDoneAt(collection.id, item.id, date)}
          />
          <TextButton label="That’s the date" onPress={() => setDating(false)} />
        </Entry>
      ) : null}

      {stage === 'ask' ? (
        <Entry mark={sentiment ? 'done' : 'open'} label="How was it?">
          <SentimentStep wording={wording} current={sentiment} onChoose={onChoose} />
        </Entry>
      ) : (
        <Entry mark="done">
          <View style={[styles.answered, large && styles.wrap]}>
            <Text maxFontSizeMultiplier={PLAIN} style={styles.answeredText}>
              {sentiment ? sentimentWords(wording)[sentiment].label : ''}
            </Text>
            <TextButton
              label="Change"
              accessibilityLabel="Change how it was"
              onPress={() => setStage('ask')}
            />
          </View>
        </Entry>
      )}

      {stage === 'compare' && comparison && rival ? (
        <Entry mark="open">
          {/* Always two lines, so the cards stay put from one question to the next. */}
          <View
            accessible
            accessibilityRole="header"
            accessibilityLabel={`Better or worse than ${rival.title}?`}>
            <Text maxFontSizeMultiplier={PLAIN} style={styles.question}>Better or worse than</Text>
            <Text maxFontSizeMultiplier={PLAIN} style={styles.question} numberOfLines={large ? undefined : 1}>
              {rival.title}?
            </Text>
          </View>
          <Text maxFontSizeMultiplier={PLAIN} style={[styles.hint, narrow && styles.hintNarrow]}>
            Tap the better one. {questionsLeft(maxComparisons(comparison.hi - comparison.lo), asked)}.
          </Text>
          <HeadToHead
            subject={item}
            opponent={rival}
            doneWord={wording.done}
            onAnswer={onAnswer}
            onEnough={() => setStage('score')}
          />
        </Entry>
      ) : null}

      {stage === 'score' && item.score !== undefined && sentiment ? (
        <ScoreReveal
          value={item.score}
          place={tracker.ratings[sentiment].indexOf(item.id) + 1}
          outOf={tracker.ratings[sentiment].length}
          band={sentimentWords(wording)[sentiment].label}
        />
      ) : null}

      <Entry mark={item.note ? 'done' : 'open'} label="Anything to remember?">
        <NoteField listId={collection.id} item={item} toRate />
      </Entry>
      <PictureOffer list={list} item={item} />

      {stage === 'score' ? (
        <Entry>
          <InkButton label="Done" onPress={onClose} />
        </Entry>
      ) : null}
    </Sheet>
  );
}

function ScoreReveal(props: { value: number; place: number; outOf: number; band: string }) {
  const { value, place, outOf, band } = props;
  const explain = useFirstTime('scores');
  const { large } = useWordSize();
  return (
    <Entry mark="done">
      <View style={[styles.reveal, large && styles.under]}>
        <ScoreMark value={value} ceremony />
        <View style={large ? styles.underText : styles.revealText}>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.outOf}>out of 10</Text>
          <Text maxFontSizeMultiplier={PLAIN} style={styles.place}>
            {outOf === 1 ? `The first under “${band}”` : `${ordinal(place)} of ${outOf} under “${band}”`}
          </Text>
        </View>
      </View>
      {explain ? (
        <Text maxFontSizeMultiplier={PLAIN} style={styles.explain}>Scores come from your comparisons, not a number you type.</Text>
      ) : null}
    </Entry>
  );
}

const styles = StyleSheet.create({
  date: { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start' },
  dateText: { fontFamily: font.inter.regular, fontSize: 15, color: colors.pencil },
  dateLink: {
    fontFamily: font.inter.medium,
    color: colors.ink,
    textDecorationLine: 'underline',
    textDecorationColor: colors.faint,
  },
  answered: {
    flexDirection: 'row',
    columnGap: space.md,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: -10,
  },
  answeredText: { fontFamily: font.inter.semibold, fontSize: 18, color: colors.ink },
  question: { fontFamily: font.inter.semibold, fontSize: 18, lineHeight: 24, color: colors.ink },
  hint: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil, marginTop: 4 },
  hintNarrow: { minHeight: 40 },
  reveal: { flexDirection: 'row', alignItems: 'center', gap: space.lg, marginLeft: -6 },
  // For words much bigger than usual.
  wrap: { flexWrap: 'wrap' },
  under: { flexDirection: 'column', alignItems: 'flex-start', gap: space.sm },
  underText: { gap: 4, marginLeft: 6 },
  revealText: { flex: 1, gap: 4 },
  outOf: { fontFamily: font.mono.medium, fontSize: 14, color: colors.ink },
  place: { fontFamily: font.inter.regular, fontSize: 14, lineHeight: 20, color: colors.pencil },
  explain: {
    fontFamily: font.inter.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.pencil,
    marginTop: space.md,
  },
});
