import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { announce } from '../a11y/announce';
import { castVote, countOf, hasLove, undoVote, type Ballot, type Collection, type ItemView, type Vote } from '@/core';
import { haptic } from '@/forms/shared/haptics';
import { font } from '@/theme/fonts';
import { grown, PLAIN } from '@/ui/a11y/textScale';

import { useLayout } from '../layout';
import { InkButton, PencilButton, TextButton } from '../sketch/buttons';
import { Sketch } from '../sketch/Sketch';
import { colors, minTouch, space } from '../tokens';
import { BAR, BackBar } from './BackBar';
import { ENVELOPE, EnvelopeBack, EnvelopePocket } from './Envelope';
import { GoldStar } from './GoldStar';
import { ItemObject } from './objects/ItemObject';
import { sizeIn } from './objects/shared';
import { PENCIL, tintOf } from './tints';
import { capital, inSentence, numberWord, possessive } from './words';

import { VotingCard } from './VotingCard';
import { Lined } from '../Lined';

interface Leaving {
  item: ItemView;
  vote: Vote;
}


/** One person's turn: each thing in the hand goes in their envelope or it does not. */
export function Voting({ collection, hand, name, place, ballot, onBallot, onSealed, onLeave, width }: {
  collection: Collection;
  hand: ItemView[];
  name: string;
  place: number;
  ballot: Ballot;
  onBallot: (ballot: Ballot) => void;
  onSealed: () => void;
  onLeave: () => void;
  /** The room for it, beside the rack on an iPad. */
  width: number;
}) {
  const { size, height: windowHeight } = useLayout();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const tint = tintOf(place);
  const regular = size === 'regular';
  const [height, setHeight] = useState(windowHeight);
  const [leaving, setLeaving] = useState<Leaving[]>([]);
  const [returning, setReturning] = useState<Leaving | null>(null);
  const [sealing, setSealing] = useState(false);

  const short = height < 620;
  const at = ballot.length;
  const item = hand[at] as ItemView | undefined;
  const finished = !item;
  const starLeft = hasLove(ballot);
  const kept = ballot.filter(({ vote }) => vote !== 'no').length;

  // Much bigger words scroll in the room above the envelope.
  const big = grown(useWindowDimensions().fontScale, PLAIN) > 1;
  // From the foot up: the answers, the envelope standing behind them, the card.
  const controls = short ? 66 : 84;
  const foot = insets.bottom + (regular ? 44 : short ? 10 : 24);
  const envelopeW = Math.min(width - (short ? 96 : 56), regular ? 420 : 320, height * (big ? 0.3 : 0.42));
  const envelopeH = envelopeW * ENVELOPE;
  // The bar is measured: larger words can take its title onto a second line.
  const [bar, setBar] = useState(0);
  const top = bar || insets.top + BAR + (regular ? 24 : 0);
  // The open flap stands behind the card, so the two may overlap.
  const tray = foot + controls + envelopeH;
  const space_ = Math.max(120, height - top - tray - 10);
  const room = { width: Math.min(width - 44, regular ? 440 : 340), height: Math.min(space_ - 26, regular ? 420 : 330) };
  const card = sizeIn(collection.formId, room);
  const scale = Math.min(0.88, (envelopeW * 0.86) / card.width, (envelopeH * 0.84) / card.height);
  const drop = { y: space_ / 2 + 10 + envelopeH * 0.54, scale };

  const lean = useSharedValue(0);
  const open = useSharedValue(reduced ? 1 : 0);
  const sealed = useSharedValue(0);
  const nudge = useSharedValue(0);
  const rise = useSharedValue(0);

  useEffect(() => {
    if (!reduced) open.set(withDelay(200, withTiming(1, { duration: 380, easing: Easing.out(Easing.quad) })));
  }, [open, reduced]);

  // Read out what has come up, since the picture of it cannot be.
  const spoken = item ? `${at + 1} of ${hand.length}. ${item.title}${item.subtitle ? `, ${item.subtitle}` : ''}` : null;
  useEffect(() => {
    if (spoken) announce(spoken);
  }, [spoken]);

  const latest = useRef(ballot);
  useEffect(() => {
    latest.current = ballot;
  }, [ballot]);

  const cast = useCallback(
    (vote: Vote) => {
      const next = hand[latest.current.length];
      if (!next) return;
      const after = castVote(latest.current, next.id, vote);
      if (after === latest.current) return;
      latest.current = after;
      onBallot(after);
      setReturning(null);
      setLeaving((all) => [...all.filter((one) => one.item.id !== next.id), { item: next, vote }]);
      if (vote === 'love') haptic.thud();
      if (vote !== 'no' && !reduced) {
        // The envelope takes the weight as it arrives.
        nudge.set(
          withDelay(vote === 'love' ? 790 : 360, withSequence(withTiming(7, { duration: 60 }), withSpring(0, { damping: 9, stiffness: 260 }))),
        );
      }
    },
    [hand, nudge, onBallot, reduced],
  );

  const onGone = useCallback((id: string) => {
    setLeaving((all) => all.filter((one) => one.item.id !== id));
  }, []);

  const undo = () => {
    const last = latest.current[latest.current.length - 1];
    const lastItem = last && hand.find(({ id }) => id === last.itemId);
    if (!last || !lastItem) return;
    haptic.warned();
    latest.current = undoVote(latest.current);
    onBallot(latest.current);
    // If it is still on its way out it simply turns round.
    setLeaving((all) => all.filter((one) => one.item.id !== last.itemId));
    setReturning({ item: lastItem, vote: last.vote });
  };

  const seal = () => {
    if (sealing) return;
    setSealing(true);
    if (reduced) {
      open.set(0);
      sealed.set(1);
      setTimeout(onSealed, 260);
      return;
    }
    rise.set(withTiming(-height * 0.2, { duration: 420, easing: Easing.bezier(0.3, 0, 0.2, 1) }));
    open.set(withDelay(180, withTiming(0, { duration: 360, easing: Easing.inOut(Easing.quad) })));
    sealed.set(withDelay(620, withTiming(1, { duration: 170, easing: Easing.in(Easing.cubic) })));
    setTimeout(haptic.slam, 790);
    setTimeout(onSealed, 1250);
  };

  const mouth = useAnimatedStyle(() => ({
    transform: [{ translateY: nudge.value - Math.max(0, lean.value) * 14 + rise.value }],
  }));
  const wordsYes = useAnimatedStyle(() => ({ opacity: Math.max(0, lean.value) }));
  const wordsNo = useAnimatedStyle(() => ({ opacity: Math.max(0, -lean.value) }));

  const next = hand.slice(at + 1, at + 3);
  const envelopeAt = { bottom: foot + controls - (short ? 4 : 0), left: (width - envelopeW) / 2 };
  const cards = [
    ...leaving.map((one) => ({ item: one.item, vote: one.vote as Vote | null })),
    ...(item ? [{ item, vote: null }] : []),
  ];

  return (
    <View style={[styles.fill, { width }]} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      <View onLayout={(event) => setBar(event.nativeEvent.layout.height)}>
        <BackBar label="Stop choosing" onPress={onLeave}>
          <Text style={styles.turn} accessibilityRole="header" maxFontSizeMultiplier={PLAIN}>
            {capital(possessive(name))} turn
          </Text>
          {at > 0 && !sealing ? (
            <TextButton
              label="Undo"
              accessibilityLabel={`Undo the last answer: ${hand[at - 1].title}`}
              onPress={undo}
              style={styles.undo}
            />
          ) : (
            <View style={styles.undoSpace} />
          )}
        </BackBar>
      </View>

      <Animated.View style={[styles.at, envelopeAt, mouth]}>
        <EnvelopeBack width={envelopeW} tint={tint} open={open} />
      </Animated.View>

      {/* What is still to come, showing at the edges of the one on top. */}
      <View style={[styles.table, { top, height: space_ }]}>
        {next
          .map((one, index) => (
            <View
              key={one.id}
              pointerEvents="none"
              style={[
                styles.under,
                { transform: [{ rotate: `${(index + 1) * ((at + index) % 2 ? 3 : -3)}deg` }, { translateY: 5 * (index + 1) }, { scale: 0.96 }] },
              ]}>
              <View style={{ width: card.width, height: card.height }}>
                <ItemObject collection={collection} item={one} room={room} />
              </View>
            </View>
          ))
          .reverse()}
      </View>

      <View pointerEvents="box-none" style={[styles.table, { top, height: space_ }]}>
        {cards.map((one) => (
          <VotingCard
            key={one.item.id}
            collection={collection}
            item={one.item}
            room={room}
            vote={one.vote}
            returning={returning?.item.id === one.item.id ? returning.vote : null}
            drop={drop}
            lean={lean}
            onVote={cast}
            onGone={onGone}
          />
        ))}
        {finished ? (
          <Animated.View entering={reduced ? undefined : FadeIn.delay(480).duration(220)} style={styles.finished}>
            <ScrollView style={big && styles.finishedScroll} contentContainerStyle={styles.finishedPage} scrollEnabled={big}>
            {sealing ? null : (
              <>
                <Text style={styles.finishedTitle} maxFontSizeMultiplier={PLAIN}>
                  That is all of them
                </Text>
                <Text style={styles.finishedText} maxFontSizeMultiplier={PLAIN}>
                  {kept === 0
                    ? `${capital(inSentence(name))} said no to everything. An empty envelope is an answer too.`
                    : `${capital(countOf(kept, collection.wording.noun))} in the envelope. Nobody sees which until everyone has had a turn.`}
                </Text>
              </>
            )}
            </ScrollView>
          </Animated.View>
        ) : null}
        <Animated.View pointerEvents="none" style={[styles.word, styles.wordNo, wordsNo]}>
          <Text style={styles.wordText} aria-hidden>
            Not this one
          </Text>
        </Animated.View>
      </View>

      <Animated.View pointerEvents="none" style={[styles.at, envelopeAt, mouth]}>
        <EnvelopePocket width={envelopeW} tint={tint} open={open} name={name} sealed={sealed} />
        <Animated.View style={[styles.wordYes, wordsYes]}>
          <Text style={styles.wordText} aria-hidden>
            Yes, in it goes
          </Text>
        </Animated.View>
      </Animated.View>

      <View style={[styles.controls, { height: controls, bottom: foot, width: Math.min(width - 32, 420), left: (width - Math.min(width - 32, 420)) / 2 }]}>
        {sealing ? null : finished ? (
          <InkButton label="Seal the envelope" onPress={seal} style={styles.seal} />
        ) : (
          <>
            <PencilButton label="No" accessibilityLabel={`No to ${item.title}`} onPress={() => cast('no')} style={styles.answer} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={starLeft ? `Gold star: really want ${item.title}. You have one` : 'Your gold star has been used'}
              aria-disabled={!starLeft}
              disabled={!starLeft}
              onPress={() => cast('love')}
              style={({ pressed }) => [styles.starSheet, { transform: [{ rotate: '-3deg' }, { scale: pressed ? 0.93 : 1 }] }]}>
              <GoldStar size={short ? 32 : 38} spent={!starLeft} />
              <Lined style={styles.starText} numberOfLines={1} maxFontSizeMultiplier={PLAIN}>
                {starLeft ? 'Really want' : 'Used'}
              </Lined>
            </Pressable>
            <InkButton label="Yes" accessibilityLabel={`Yes to ${item.title}`} onPress={() => cast('yes')} style={styles.answer} />
          </>
        )}
      </View>

      {finished ? null : (
        <View style={[styles.count, { bottom: foot + controls + envelopeH * 0.1, right: Math.max(10, (width - envelopeW) / 2 - 48) }]} accessible accessibilityLabel={`${capital(numberWord(at + 1))} of ${hand.length}`}>
          <Sketch mark="ring" color={PENCIL} strokeWidth={1.1} seed={at + 1} />
          <Text style={styles.countText} allowFontScaling={false}>
            {at + 1}/{hand.length}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, overflow: 'hidden' },
  turn: { flex: 1, textAlign: 'center', fontFamily: font.inter.bold, fontSize: 18, letterSpacing: -0.3, color: colors.ink },
  undo: { minWidth: 52, alignItems: 'center', alignSelf: 'center' },
  undoSpace: { width: 52 },
  at: { position: 'absolute' },
  table: { position: 'absolute', left: 0, right: 0 },
  under: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  word: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  wordNo: { bottom: 0 },
  wordYes: { position: 'absolute', left: 0, right: 0, bottom: -4, alignItems: 'center' },
  wordText: {
    fontFamily: font.inter.semibold,
    fontSize: 14,
    color: colors.ink,
    backgroundColor: colors.highlighter,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  finished: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 34 },
  finishedScroll: { alignSelf: 'stretch' },
  finishedPage: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  finishedTitle: { fontFamily: font.inter.bold, fontSize: 25, lineHeight: 31, letterSpacing: -0.7, color: colors.ink, textAlign: 'center' },
  finishedText: { maxWidth: 330, fontFamily: font.inter.medium, fontSize: 16, lineHeight: 23, color: '#3D3A33', textAlign: 'center' },
  controls: { position: 'absolute', flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: space.md },
  answer: { flex: 1, minHeight: 54 },
  seal: { flex: 1, maxWidth: 300, minHeight: 54 },
  starSheet: {
    minWidth: 84,
    minHeight: minTouch + 12,
    paddingHorizontal: 8,
    paddingTop: 5,
    paddingBottom: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 3,
    backgroundColor: '#FFFDF8',
    boxShadow: '2px 4px 8px rgba(50,38,16,0.25)',
  },
  starText: { fontFamily: font.inter.semibold, fontSize: 12, lineHeight: 16, color: colors.ink },
  count: { position: 'absolute', width: 46, height: 36, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: font.mono.medium, fontSize: 13, color: PENCIL },
});
