import { use } from 'react';
import { StyleSheet, View } from 'react-native';

import { font } from '@/theme/fonts';

import { oneOf } from '../words';
import { Hardboard } from './BoardRow';
import { Drawn, Words } from './Drawn';
import { tapeSheet } from './draw/board';
import { outlineSheet, pegSheet } from './draw/tools';
import { HungTool, Pegs } from './HungTool';
import type { Metrics } from './metrics';
import { C } from './palette';
import { Button } from './PickedJob';
import { Plaque } from './Plaque';
import { toolHeight } from './size';
import { BoardWordsContext } from './wording';

export interface BareBoardProps {
  metrics: Metrics;
  /** No jobs at all; none done yet; or none left to do. */
  why: 'empty' | 'none-done' | 'all-done';
  /** The day the last tool went up. */
  lastDone: string;
  onAdd(): void;
  /** The other tab. */
  onOther(): void;
}

/** Nothing to hang here: empty hooks, and one outline waiting (or one tool back on it). */
export function BareBoard({ metrics: m, why, lastDone, onAdd, onOther }: BareBoardProps) {
  const { noun, todo, noneDone, finished, toOther } = use(BoardWordsContext);
  const room = m.height - m.boardTop;
  const lead = why === 'all-done' ? Math.round(84 * m.text) : 0;
  const tool = Math.round(Math.min(m.width * 0.42, room * 0.28, 190));
  const high = toolHeight(tool);
  const top = m.boardTop + lead + Math.max(18, (room - lead - high - 170) * 0.4);
  const tape = { w: Math.min(m.width - 60, 276 * m.text), h: 58 * m.text };
  const button = { w: Math.min(m.width - 60, 290 * m.text), h: Math.round(50 * m.text), text: m.text };
  const peg = pegSheet(6);
  const lonely: [number, number][] = [[0.14, 0.2], [0.23, 0.2], [0.83, 0.26], [0.13, 0.5], [0.86, 0.46], [0.77, 0.46], [0.2, 0.86], [0.82, 0.88]];
  const [first, second] = {
    empty: [`your first ${noun} hangs here`, 'every one gets its own hook'],
    'none-done': noneDone,
    'all-done': [`nothing left ${todo}`, 'every hook is full'],
  }[why];
  return (
    <View style={StyleSheet.absoluteFill}>
      <Hardboard metrics={m} from={0} height={m.height} />
      {lonely.map(([x, y]) => (
        <Drawn key={`${x}-${y}`} sheet={peg} x={x * m.width} y={m.boardTop + y * room} />
      ))}
      {lead > 0 ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: m.boardTop, height: lead }}>
          <Plaque metrics={m} height={lead} lastDone={lastDone} />
        </View>
      ) : null}
      <View pointerEvents="none" style={{ position: 'absolute', left: (m.width - tool) / 2, top, width: tool, height: high }}>
        <Drawn sheet={outlineSheet('hammer', tool)} opacity={0.93} />
        {why === 'all-done' ? <HungTool tool="hammer" id={finished} width={tool} /> : null}
        <Pegs tool="hammer" width={tool} />
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: top + high + 16, alignItems: 'center', gap: 20 }}>
        <View style={{ width: tape.w, height: tape.h, transform: [{ rotate: '-1.4deg' }], alignItems: 'center', justifyContent: 'center' }}>
          <Drawn sheet={tapeSheet(tape.w, tape.h, 1)} />
          <Words style={[styles.words, { fontSize: 20 * m.text, lineHeight: 23 * m.text }]}>{first}</Words>
          <Words style={[styles.small, { fontSize: 16 * m.text, lineHeight: 18 * m.text }]}>{second}</Words>
        </View>
        {why === 'empty' ? (
          <Button tone="yellow" label={`Add ${oneOf(noun)}`} {...button} onPress={onAdd} />
        ) : (
          <Button tone="yellow" label={why === 'none-done' ? toOther.todo : toOther.done} {...button} onPress={onOther} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  words: { paddingHorizontal: 4, fontFamily: font.barlow.semibold, color: C.ink },
  small: { paddingHorizontal: 4, fontFamily: font.barlow.semibold, color: C.inkSoft },
});
