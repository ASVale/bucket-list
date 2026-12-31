import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, useAnimatedReaction, useReducedMotion } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect as Block, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { LiveView } from '@/ui/a11y/Live';
import { useModal } from '@/ui/a11y/useModal';

import type { Board, BoardSlot } from '../engines/board';
import { capital } from '../words';
import { dayMonthYear, score } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { PlateButton } from './Brass';
import { brassSheet } from './draw/fittings';
import { backSheet, faceSheet, shadowSheet } from './draw/mats';
import type { Sheet } from './draw/sheet';
import { fitText } from './fitText';
import { backVariant } from './MatSides';
import type { Metrics, Rect } from './metrics';
import { RIFFLE_AT, useBarMotion } from './motion';
import { C, designOf } from './palette';
import { PickedMat } from './PickedMat';
import { Words } from './Printed';
import type { BarWords } from './wording';

const click = () => haptic.step();

const pickedSize = (m: Metrics) => Math.round(Math.min(m.width * 0.6, m.height * 0.33, 320));
const buttonWidth = (m: Metrics) => Math.round(Math.min(m.width - 56, 300 * m.grown));

/** Everything the reveal needs, to be painted ahead of it. */
export function pickedSheets(item: ItemView, m: Metrics): Sheet[] {
  const design = designOf(item);
  const size = pickedSize(m);
  return [
    faceSheet(design, size),
    backSheet(design.shape, size, backVariant(item.id)),
    shadowSheet(design.shape, size),
    brassSheet(buttonWidth(m), Math.round(48 * m.grown), 'polished', false),
    brassSheet(buttonWidth(m), Math.round(42 * m.grown), 'tarnished', false),
  ];
}

export interface RoundProps {
  board: Board;
  metrics: Metrics;
  wording: BarWords;
  /** Where the picked mat lies, on the stretch of bar now showing. */
  home: Rect | null;
  onAccept(): void;
  onOpen(slot: BoardSlot): void;
  onAgain(): void;
  onClose(): void;
  onTogether?(): void;
}

/**
 * "Whose round?" The light runs over the mats on the bar, slows and stops; the
 * one it stops on is spun up off the bar and held out to you.
 */
export function Round({ board, metrics: m, wording, home, onAccept, onOpen, onAgain, onClose, onTogether }: RoundProps) {
  const reduced = useReducedMotion();
  const { riffle, riffleIds } = useBarMotion();
  const { pick } = board;
  const { slot } = pick;
  const revealed = pick.phase === 'revealed' && slot !== null;
  /** What to do once the mat is back on the bar. */
  const [then, setThen] = useState<'accept' | 'close' | 'open' | null>(null);

  useAnimatedReaction(
    () => {
      const along = riffle.get();
      if (along <= 0 || along >= 1) return -1;
      let step = 0;
      while (step < riffleIds.get().length - 1 && along >= RIFFLE_AT[step + 1]) step += 1;
      return step;
    },
    (step, before) => {
      if (step >= 0 && step !== before) scheduleOnRN(click);
    },
  );

  const size = pickedSize(m);
  const usual = Math.max(m.top + 26, m.height * 0.36 - size * 0.62);
  // Held a little higher if what is said below it is bigger and would run off the foot.
  const top = m.grown > 1 ? Math.max(m.top + 8, Math.min(usual, m.height - size - 390)) : usual;
  const held = { x: (m.width - size) / 2, y: top, size };
  const leave = () => {
    if (revealed) setThen((current) => current ?? 'close');
    else onClose();
  };
  const modal = useModal(leave);

  if (!slot) return null;
  const finish = () => {
    if (then === 'accept') onAccept();
    else if (then === 'open') onOpen(slot);
    else onClose();
  };
  return (
    <View {...modal} aria-label={revealed ? slot.item.title : (slot.got ? wording.pick.again : wording.pick.full)} style={styles.fill}>
      {/* Takes touches while the light is running, so nothing else can. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Put it back on the bar"
        style={StyleSheet.absoluteFill}
        onPress={leave}
      />
      {revealed && !then ? (
        <Animated.View pointerEvents="none" entering={FadeIn.duration(reduced ? 120 : 380)} exiting={FadeOut.duration(260)} style={StyleSheet.absoluteFill}>
          <Lamp metrics={m} y={top + size / 2} />
        </Animated.View>
      ) : null}
      {revealed ? (
        <PickedMat key={pick.roll} slot={slot} home={home ?? held} held={held} returning={then !== null} onReturned={finish} />
      ) : null}
      {revealed && !then ? (
        <Animated.View
          key={`words-${pick.roll}`}
          entering={reduced ? FadeIn.duration(160) : FadeInDown.delay(520).duration(260)}
          exiting={FadeOut.duration(140)}
          pointerEvents="box-none"
          style={[styles.under, { top: top + size + (m.compact ? 12 : 22) }]}>
          <Told slot={slot} metrics={m} total={board.slots.length} wording={wording} />
          <PlateButton
            label={slot.got ? 'Open its mat' : slot.isNext ? wording.isNext : wording.makeNext}
            width={buttonWidth(m)}
            onPress={() => setThen(slot.got ? 'open' : 'accept')}
          />
          <PlateButton label="Spin again" width={buttonWidth(m)} height={42} max={18} tone="tarnished" onPress={onAgain} />
          <View style={styles.leave}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${capital(wording.notNow)}, put it back`} onPress={() => setThen('close')} style={[styles.later, { paddingHorizontal: 20 / m.grown }]}>
              <Words style={[styles.laterText, { fontSize: 20 * m.grown }]}>{wording.notNow}</Words>
            </Pressable>
            {onTogether ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Choose it together instead"
                onPress={() => {
                  haptic.tap();
                  onTogether();
                }}
                style={[styles.later, { paddingHorizontal: 20 / m.grown }]}>
                <Words style={[styles.laterText, { fontSize: 20 * m.grown }]}>choose together</Words>
              </Pressable>
            ) : null}
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** The bar goes dark except for one lamp over the mat. */
function Lamp({ metrics: m, y }: { metrics: Metrics; y: number }) {
  return (
    <Svg width={m.width} height={m.height}>
      <Defs>
        <RadialGradient id="mats-lamp" gradientUnits="userSpaceOnUse" cx={m.width / 2} cy={y} rx={m.width * 0.85} ry={m.width * 0.85} fx={m.width / 2} fy={y}>
          <Stop offset="0" stopColor="#6B3A12" stopOpacity={0.72} />
          <Stop offset="0.42" stopColor="#2A1206" stopOpacity={0.86} />
          <Stop offset="1" stopColor="#0C0401" stopOpacity={0.93} />
        </RadialGradient>
      </Defs>
      <Block x={0} y={0} width={m.width} height={m.height} fill="url(#mats-lamp)" />
    </Svg>
  );
}

const ORDINAL = (n: number) => {
  const tens = n % 100;
  const ending = tens > 10 && tens < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${ending}`;
};

/** Only things that are true: its name, where it is, and your history. */
function Told({ slot, metrics: m, total, wording }: { slot: BoardSlot; metrics: Metrics; total: number; wording: BarWords }) {
  const { item } = slot;
  const name = fitText(item.title, { width: m.width - 48, maxLines: 2, max: (m.compact ? 27 : 33) * m.grown, min: 17 });
  const where = [item.subtitle, item.group].filter((part, i, all) => part && all.indexOf(part) === i).join(' · ');
  const history = slot.got
    ? wording.again(item.doneAt ? dayMonthYear(item.doneAt) : '')
    : slot.isNext
      ? 'Already top of your queue'
      : item.rank
        ? `New to you · ${ORDINAL(item.rank)} in your queue`
        : 'New to you';
  const more = slot.got
    ? [item.score !== undefined ? `you gave it ${score(item.score)}` : '', item.note ? `“${item.note}”` : ''].filter(Boolean).join(' · ')
    : `mat ${slot.position} of ${total} · ${wording.todo}`;
  const typing = (size: number, line: number) => ({ fontSize: size * m.grown, lineHeight: line * m.grown });
  return (
    <LiveView says={[item.title, where, history].filter(Boolean).join('. ')} style={styles.told}>
      {name.lines.map((line, index) => (
        <Words key={index} style={[styles.name, { fontSize: name.size, lineHeight: name.size * 1.04, letterSpacing: name.size * 0.035 }]}>
          {line}
        </Words>
      ))}
      {where ? <Words style={[styles.where, typing(12, 18)]}>{where}</Words> : null}
      <Words style={[styles.history, m.compact ? typing(19, 21) : typing(23, 27)]}>{history}</Words>
      {more ? (
        <Words numberOfLines={m.compact ? 1 : 2} style={[styles.more, typing(11, 15), { maxWidth: 320 * m.grown }]}>
          {more}
        </Words>
      ) : null}
    </LiveView>
  );
}

const styles = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill, zIndex: 50 },
  under: { position: 'absolute', left: 0, right: 0, alignItems: 'center', gap: 9 },
  told: { alignItems: 'center', paddingHorizontal: 24, marginBottom: 3 },
  name: { fontFamily: font.barlow.bold, textTransform: 'uppercase', color: C.cream, textAlign: 'center' },
  where: { fontFamily: font.mono.medium, color: '#E0CFA6', textAlign: 'center' },
  history: { fontFamily: font.caveat.bold, color: C.chalk, textAlign: 'center' },
  more: { fontFamily: font.mono.medium, color: '#CDBB92', textAlign: 'center' },
  leave: { flexDirection: 'row', gap: 4 },
  later: { minHeight: 44, marginVertical: -7, justifyContent: 'center' },
  laterText: { fontFamily: font.caveat.bold, color: '#E8D6A6', textDecorationLine: 'underline' },
});
