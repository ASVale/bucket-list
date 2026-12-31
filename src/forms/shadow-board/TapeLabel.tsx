import IconCheck from '@tabler/icons-react-native/IconCheck';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { dayMonth, score } from '../shared/dates';
import { Words } from './Drawn';
import { evenWidth, fitLines, LABEL_LEADING, LABEL_TAIL, labelWidth, linesFor } from './lettering';
import { C } from './palette';
import { Tape } from './Tape';

/** "an hour · £10", from whatever is known. */
export function workOf(item: ItemView): string {
  const { effort, cost } = item.facts ?? {};
  return [
    typeof effort === 'string' ? effort : '',
    typeof cost === 'number' ? `£${cost}` : typeof cost === 'string' ? cost : '',
  ].filter(Boolean).join(' · ');
}

/** The day it was last done: a job can be done again. */
const last = (item: ItemView) => item.visits?.at(-1)?.at ?? item.doneAt;

/** Bold is this much wider than the semibold the widths were taken from. */
const BOLD = 1.05;

/** The job, lettered large on a strip of masking tape, and under it how long and how much. Done ones get a tick and the day. */
export const TapeLabel = memo(function TapeLabel({ item, w, h, size, longest, crown = 0 }: { item: ItemView; w: number; h: number; size: number; longest: number; /** Taken from the top of the strip by something stuck over it. */ crown?: number }) {
  const done = item.status === 'done';
  const foot = done
    ? [dayMonth(last(item)) || 'done', item.visits?.length ? `${item.visits.length + 1} times` : score(item.score)].filter(Boolean).join(' · ')
    : workOf(item) || item.subtitle || '';
  // On a narrow strip the small print shrinks a little before it is cut short.
  const small = Math.max(Math.min(size * 0.7, 14), Math.min(size * 0.8, (w - 20 - (done ? 18 : 0)) / (labelWidth(foot) || 1)));
  const room = (w - 16) / BOLD;
  const fit = fitLines(item.title, { width: room, size, height: h - 6 - crown - (foot ? small * 1.1 : 0), least: 0.8 });
  // Four points of padding each side, for overhanging letters.
  const across = evenWidth(item.title, fit.size, room, fit.lines) * BOLD + 8;
  // Cut short, the tops of the line after it would show in the room left for tails.
  const cut = linesFor(item.title, (room - 2) / fit.size) > fit.lines;
  return (
    <View style={{ width: w, height: h }}>
      <Tape id={item.id} w={w} h={h} longest={longest} />
      <View style={[styles.words, { paddingTop: crown }]}>
        <Words numberOfLines={fit.lines} style={[styles.title, { maxWidth: across, fontSize: fit.size, lineHeight: fit.size * LABEL_LEADING }, cut && styles.cut]}>
          {item.title}
        </Words>
        {foot ? (
          <View style={styles.foot}>
            {done ? <IconCheck size={small * 0.95} color={C.tick} strokeWidth={3.4} style={styles.tick} /> : null}
            <Words numberOfLines={1} style={[styles.small, { fontSize: small, lineHeight: small * 1.1 }, done && { color: C.tick }]}>
              {foot}
            </Words>
          </View>
        ) : null}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  words: { flex: 1, alignItems: 'flex-start', justifyContent: 'center', paddingHorizontal: 4, paddingBottom: 1 },
  cut: { paddingBottom: 1, marginBottom: -1 },
  title: { ...LABEL_TAIL, fontFamily: font.barlow.bold, color: C.ink, paddingHorizontal: 4 },
  tick: { marginLeft: 3, marginRight: -2 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 0 },
  small: { ...LABEL_TAIL, fontFamily: font.barlow.semibold, color: C.inkSoft, paddingHorizontal: 4 },
});
