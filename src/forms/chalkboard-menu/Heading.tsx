import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import type { Collection, Stats } from '@/core';

import { Chalk, lineTop, Mark, Swept } from './Drawn';
import { ems, fitLettering } from './hand';
import type { BoardLayout } from './layout';
import { flourishSheet, GATE_SIZE, gateSheet } from './marks';
import { colour } from './palette';

/** More than this many and the gates are left out: the words still count them. */
const MOST_GATES = 22;

/** How tall the heading is, worked out rather than measured. */
export function headingOf(layout: BoardLayout, title: string, stats: Stats, word: string) {
  const { inner, scale, short } = layout;
  const cap = (short ? 46 : 56) * scale;
  const text = fitLettering(title, inner - 12, [cap, cap * 0.72]);
  const titleH = Math.round(text.lines.length * text.size * 0.94 + 10);
  const count = `${stats.done} of ${stats.total} ${word}`;
  const countSize = 23 * scale;
  const gates = Math.ceil(stats.done / 5);
  const tallied = gates > 0 && gates <= MOST_GATES;
  const gateW = GATE_SIZE.w + 7;
  const perRow = Math.max(1, Math.floor((inner + 7) / gateW));
  const oneRow = tallied && gates * gateW + ems(count) * countSize + 12 <= inner;
  const tallyH = tallied && !oneRow ? Math.ceil(gates / perRow) * 29 : 0;
  const flourishY = 8 + titleH;
  const tallyY = flourishY + 21;
  return {
    text, titleH, count, countSize, gates: tallied ? gates : 0, oneRow, perRow, flourishY, tallyY,
    h: tallyY + tallyH + 34 + (short ? 2 : 10),
  };
}

/** The latest stroke of the tally. Keyed by the count, so each one is drawn once. */
function LastStroke({ count, drawn }: { count: number; drawn: boolean }) {
  const still = useReducedMotion();
  const by = useSharedValue(drawn || still ? 1 : 0);
  useEffect(() => {
    // Waits for the eraser to come up from the special.
    if (!drawn) by.value = withDelay(430, withTiming(1, { duration: 210 }));
  }, [by, drawn]);
  return (
    <Swept by={by} sweep={count === 5 ? 'write' : 'draw-down'} w={GATE_SIZE.w} h={GATE_SIZE.h} bleed={4} style={{ position: 'absolute' }}>
      <Mark sheet={gateSheet(count, true)} />
    </Swept>
  );
}

export function Heading({ layout, collection, stats, doneAtOpening, onCooked }: {
  layout: BoardLayout;
  collection: Collection;
  stats: Stats;
  /** How many were cooked when the board was opened: those strokes are already dry. */
  doneAtOpening: number;
  onCooked: () => void;
}) {
  const { inner, pad } = layout;
  const at = headingOf(layout, collection.title, stats, collection.wording.done);
  const flourish = flourishSheet(Math.min(inner, 196 * layout.scale));
  return (
    <View style={{ height: at.h, marginHorizontal: pad }}>
      <View accessible accessibilityRole="header" accessibilityLabel={collection.title} style={{ marginTop: 8, height: at.titleH }}>
        {at.text.lines.map((line, index) => (
          <Chalk
            key={index}
            size={at.text.size}
            style={{
              position: 'absolute', left: -8, right: -8, top: lineTop(at.text, at.titleH, index),
              textAlign: 'center', transform: [{ rotate: '-1.2deg' }],
            }}>
            {line}
          </Chalk>
        ))}
      </View>
      <Mark sheet={flourish} x={(inner - flourish.w) / 2} y={at.flourishY} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={at.count}
        accessibilityHint={`Goes down the board to what has been ${collection.wording.done}`}
        disabled={stats.total === 0}
        onPress={onCooked}
        style={({ pressed }) => ({
          position: 'absolute', left: 0, right: 0, top: at.tallyY - 8, paddingVertical: 8,
          flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center',
          columnGap: 7, rowGap: 4, opacity: pressed ? 0.6 : 1,
        })}>
        {Array.from({ length: at.gates }, (_, gate) => {
          const strokes = Math.min(5, stats.done - gate * 5);
          const last = gate === at.gates - 1;
          return (
            <View key={gate} style={{ width: GATE_SIZE.w, height: GATE_SIZE.h, transform: [{ rotate: `${(gate % 3) - 1}deg` }] }}>
              {!last ? <Mark sheet={gateSheet(5)} /> : (
                <>
                  {strokes > 1 ? <Mark sheet={gateSheet(strokes - 1)} x={0} y={0} /> : null}
                  <LastStroke key={stats.done} count={strokes} drawn={stats.done <= doneAtOpening} />
                </>
              )}
            </View>
          );
        })}
        {stats.total > 0 ? <View style={{ width: at.oneRow || !at.gates ? undefined : '100%', marginLeft: at.oneRow ? 4 : 0 }}>
          <Chalk size={at.countSize} tone={colour.dusty} style={{ textAlign: 'center' }}>{at.count}</Chalk>
        </View> : null}
      </Pressable>
    </View>
  );
}
