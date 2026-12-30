import IconCheck from '@tabler/icons-react-native/IconCheck';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { dayMonth, score } from '../shared/dates';
import { Words } from './Drawn';
import { evenWidth, fitLines, LABEL_LEADING, LABEL_TAIL, labelWidth } from './lettering';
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

/** The job, lettered on a strip of masking tape. Done ones get a tick and the day. */
export const TapeLabel = memo(function TapeLabel({ item, w, h, size, longest }: { item: ItemView; w: number; h: number; size: number; longest: number }) {
  const done = item.status === 'done';
  const foot = done
    ? [dayMonth(last(item)) || 'done', item.visits?.length ? `${item.visits.length + 1} times` : score(item.score)].filter(Boolean).join(' · ')
    : workOf(item) || item.subtitle || '';
  // On a narrow strip the small print shrinks a little before it is cut short.
  const small = Math.max(size * 0.74, Math.min(size * 0.84, (w - 14 - (done ? 18 : 0)) / (labelWidth(foot) || 1)));
  // A long strip has room for bigger letters.
  const fit = fitLines(item.title, { width: w - 15, size: w > size * 9 ? size * 1.14 : size, height: h - 7 - (foot ? small : 0) });
  // Four points of padding each side, for overhanging letters.
  const across = evenWidth(item.title, fit.size, w - 15, fit.lines) + 8;
  return (
    <View style={{ width: w, height: h }}>
      <Tape id={item.id} w={w} h={h} longest={longest} />
      <View style={styles.words}>
        <Words numberOfLines={fit.lines} style={[styles.title, { maxWidth: across, fontSize: fit.size, lineHeight: fit.size * LABEL_LEADING }]}>
          {item.title}
        </Words>
        {foot ? (
          <View style={styles.foot}>
            {done ? <IconCheck size={small * 0.95} color={C.tick} strokeWidth={3.4} /> : null}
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
  words: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1, paddingBottom: 1 },
  title: { ...LABEL_TAIL, fontFamily: font.barlow.semibold, color: C.ink, textAlign: 'center', paddingHorizontal: 4 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  small: { ...LABEL_TAIL, fontFamily: font.barlow.semibold, color: C.inkSoft, textAlign: 'center', paddingHorizontal: 4 },
});
