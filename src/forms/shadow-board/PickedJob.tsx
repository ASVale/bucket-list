import { use, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, useReducedMotion } from 'react-native-reanimated';

import { font } from '@/theme/fonts';
import { useLive } from '@/ui/a11y/Live';
import { useModal } from '@/ui/a11y/useModal';

import type { Board, BoardSlot } from '../engines/board';
import { dayMonthYear } from '../shared/dates';
import { haptic } from '../shared/haptics';
import { paintAhead } from '../shared/sheets';
import { Drawn, Words } from './Drawn';
import { buttonSheet, docketSheet } from './draw/board';
import { dueTag } from './dueTag';
import { evenWidth, fitLines, LABEL_LEADING, LABEL_TAIL } from './lettering';
import type { Metrics } from './metrics';
import { C } from './palette';
import { workOf } from './TapeLabel';
import { BoardWordsContext } from './wording';

export const docketHeight = (m: Metrics) => Math.round((m.compact ? 208 : 234) * (1 + (m.text - 1) * 0.8));

/** The sizes everything on the label is painted at. */
function plan(m: Metrics) {
  // On a wide board it stands to one side, so it must leave half of it clear.
  const w = m.width >= 600 ? Math.min(372, m.width - 20) : Math.min(m.width - 20, 440);
  const wide = Math.floor((w - 40) * 0.56);
  const tall = Math.round((m.compact ? 42 : 46) * (1 + (m.text - 1) * 0.6));
  return { w, h: docketHeight(m), wide, narrow: w - 40 - wide - 10, tall };
}

/** Paint the label and its buttons ahead of time. */
export function warmDocket(m: Metrics) {
  const { w, h, wide, narrow, tall } = plan(m);
  return paintAhead([docketSheet(w, h), buttonSheet('yellow', wide, tall), buttonSheet('steel', narrow, tall)]);
}

export interface PickedJobProps {
  board: Board;
  metrics: Metrics;
  /** Where the lamp points, across the board: a wide one hangs the label on the other side. */
  at?: number;
  onAccept(): void;
  onOpen(slot: BoardSlot): void;
  onAgain(): void;
  onClose(): void;
  onTogether?(): void;
}

/** What the lamp came to rest on, written out on a luggage label. */
export function PickedJob({ board, metrics: m, at, onAccept, onOpen, onAgain, onClose, onTogether }: PickedJobProps) {
  const words = use(BoardWordsContext);
  const reduced = useReducedMotion();
  const [now] = useState(() => new Date());
  const { pick } = board;
  const { slot } = pick;
  const revealed = pick.phase === 'revealed' && slot !== null;
  const { w, h, wide, narrow, tall } = plan(m);
  const modal = useModal(onClose);
  useLive(revealed ? slot.item.title : '');
  if (!slot) return null;

  const { item, got, isNext } = slot;
  const tag = dueTag(item, now);
  const alone = board.slots.filter((each) => each.got === (pick.pool === 'done')).length < 2;
  const title = fitLines(item.title, { width: w - 44, size: (m.compact ? 25 : 28) * m.text, height: (m.compact ? 52 : 62) * m.text });
  const facts = [item.group ?? '', got ? `${words.done} ${dayMonthYear(item.doneAt)}`.trim() : workOf(item)].filter(Boolean).join(' · ');
  return (
    <View {...modal} aria-label={revealed ? item.title : 'The lamp is choosing'} style={StyleSheet.absoluteFill}>
      <Pressable accessibilityRole="button" accessibilityLabel="Lights back on" onPress={onClose} style={StyleSheet.absoluteFill} />
      {revealed ? (
        <Animated.View
          key={pick.roll}
          entering={reduced ? FadeIn.duration(160) : FadeInDown.delay(180).duration(300)}
          exiting={FadeOut.duration(140)}
          style={{ position: 'absolute', left: m.width >= 600 && at !== undefined ? (at > m.width / 2 ? 10 : m.width - w - 10) : (m.width - w) / 2, bottom: m.bench.bottom + 4, width: w, height: h }}>
          <Drawn sheet={docketSheet(w, h)} />
          <View style={styles.words}>
            <Words numberOfLines={title.lines} accessibilityRole="header" style={[styles.title, { maxWidth: evenWidth(item.title, title.size, w - 46, title.lines) + 10, fontSize: title.size, lineHeight: title.size * LABEL_LEADING }]}>
              {item.title}
            </Words>
            <Words numberOfLines={1} style={[styles.facts, { fontSize: 16 * m.text, lineHeight: 19 * m.text }]}>
              {facts}
              {tag ? <Words style={tag.tone === 'late' ? styles.late : styles.due}>{facts ? ` · ${tag.says}` : tag.says}</Words> : null}
            </Words>
          </View>
          <View style={styles.row}>
            <Button
              tone="yellow"
              label={got ? words.open : isNext ? 'Already next' : words.accept}
              w={wide}
              h={tall}
              text={m.text}
              onPress={got ? () => onOpen(slot) : isNext ? onClose : onAccept}
            />
            <Button tone="steel" label={alone ? 'Lights on' : 'Swing again'} w={narrow} h={tall} text={m.text} onPress={alone ? onClose : onAgain} />
          </View>
          <View style={styles.foot} />
          {onTogether ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose it together instead"
              onPress={() => {
                haptic.tap();
                onTogether();
              }}
              style={({ pressed }) => [styles.together, { opacity: pressed ? 0.6 : 1 }]}>
              <Words style={[styles.poolText, styles.togetherText, { fontSize: 16 * m.text }]}>Choose it together instead</Words>
            </Pressable>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
}

export function Button({ tone, label, w, h, text, onPress }: { tone: 'yellow' | 'steel' | 'green'; label: string; w: number; h: number; text: number; onPress(): void }) {
  const size = Math.min(19 * text, (w - 16) / (label.length * 0.5));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => ({ width: w, height: h, alignItems: 'center', justifyContent: 'center', transform: [{ translateY: pressed ? 1.5 : 0 }] })}>
      <Drawn sheet={buttonSheet(tone, w, h)} />
      <Words style={[styles.button, { fontSize: size }, tone === 'green' && { color: C.cream }]}>{label}</Words>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  words: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 28, paddingHorizontal: 18, gap: 3 },
  title: { ...LABEL_TAIL, paddingHorizontal: 5, fontFamily: font.barlow.semibold, color: C.ink, textAlign: 'center' },
  facts: { fontFamily: font.barlow.semibold, color: C.inkSoft, textAlign: 'center', letterSpacing: 0.2 },
  due: { fontFamily: font.barlow.bold, color: C.ink },
  late: { fontFamily: font.barlow.bold, color: '#A81F15' },
  row: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  foot: { height: 14 },
  together: { height: 44, marginTop: -10, alignSelf: 'center', paddingHorizontal: 12 },
  togetherText: { textDecorationLine: 'underline' },
  poolText: { fontFamily: font.barlow.semibold, color: C.ink, letterSpacing: 0.2 },
  button: { fontFamily: font.barlow.bold, textTransform: 'uppercase', letterSpacing: 0.8, color: C.black },
});
