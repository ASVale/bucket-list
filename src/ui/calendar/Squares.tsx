/** Squares of days: what is printed on them, and what was done lying on them. For a month, and for the few weeks on Me. */
import { StyleSheet, Text, View } from 'react-native';

import type { CalendarDate } from '@/core';
import { heapsOf, type Happening } from '@/core/calendar';
import { font } from '@/theme/fonts';

import { Drawing } from './art/Drawing';
import { lyingOn, saysHowMany, type Box } from './layout';
import { PAGE } from './look';
import { dayNumber, SHORT_WEEKDAYS } from './words';

/** The names of the days, the rules and the numbers, as one drawing. */
export function printed({ squares, boxOf, width, week, edge, wide, k, today, picked }: {
  /** In weeks from a Monday. Null where a square is another month's. */
  squares: readonly (CalendarDate | null)[];
  boxOf: (index: number) => Box;
  width: number;
  /** The height of the row of names over them. */
  week: number;
  edge: number;
  wide: boolean;
  k: number;
  today: CalendarDate;
  picked?: CalendarDate;
}): string {
  const cell = (width - edge * 2) / 7;
  let out = '';
  SHORT_WEEKDAYS.forEach((name, i) => {
    out += `<text x="${edge + (i + 0.5) * cell}" y="${week - 7 * k}" text-anchor="middle" font-family="${font.jost.semibold}" font-size="${12.5 * k}" fill="${i > 4 ? PAGE.red : PAGE.ink}">${name}</text>`;
  });
  let rules = '';
  squares.forEach((day, i) => {
    const { x, y, w, h } = boxOf(i);
    if (day && day === picked) out += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${PAGE.picked}"/>`;
    rules += `M${x} ${y + h - 0.5}H${x + w}`;
    if (i % 7 < 6) rules += `M${x + w - 0.5} ${y}V${y + h}`;
  });
  out += `<path d="${rules}" stroke="${PAGE.rule}" fill="none"/><path d="M${edge} ${week - 0.8}H${width - edge}" stroke="${PAGE.ink}" stroke-width="1.6"/>`;
  squares.forEach((day, i) => {
    if (!day) return;
    const box = boxOf(i);
    const [x, y] = [box.x + (wide ? 7 : 4), box.y + (wide ? 17 : 14) * k];
    const ahead = day > today;
    out += `<text x="${x}" y="${y}" font-family="${ahead ? font.jost.medium : font.jost.semibold}" font-size="${(wide ? 15 : 13) * k}" fill="${ahead ? PAGE.ahead : i % 7 > 4 ? PAGE.red : PAGE.ink}">${dayNumber(day)}</text>`;
    if (day === today) out += `<path d="M${x + 18 * k} ${y - 12 * k}Q${x + 4 * k} ${y - 16 * k} ${x - 3 * k} ${y - 9 * k}Q${x - 7 * k} ${y - 1 * k} ${x + 1 * k} ${y + 4 * k}Q${x + 13 * k} ${y + 6.5 * k} ${x + 20 * k} ${y}Q${x + 23 * k} ${y - 8 * k} ${x + 12 * k} ${y - 14 * k}" fill="none" stroke="${PAGE.ring}" stroke-width="1.8" stroke-linecap="round"/>`;
  });
  return out;
}

/** What was done on one day, in its square, with how many where the drawings do not say. */
export function OnSquare({ there, w, h, k, wide }: { there: readonly Happening[]; w: number; h: number; k: number; wide: boolean }) {
  const lying = lyingOn(heapsOf(there), w, h, k);
  return (
    <>
      {lying.map(({ heap, x, y, size }) => (
        <View key={heap.collection.id} pointerEvents="none" style={[styles.lying, { left: x, top: y }]}>
          <Drawing collection={heap.top.collection} item={heap.top.item} size={size} big={false} />
        </View>
      ))}
      {saysHowMany(there.length, lying.length) ? (
        <View pointerEvents="none" style={[styles.many, { minWidth: 24 * k, height: 22 * k, borderRadius: 12 * k }]}>
          <Text allowFontScaling={false} style={[styles.figure, { fontSize: (wide ? 20 : 19) * k, lineHeight: 21 * k }]}>{there.length}</Text>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  lying: { position: 'absolute' },
  many: {
    position: 'absolute', right: 1, bottom: 1, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center',
    backgroundColor: PAGE.paper, borderWidth: 1.6, borderColor: PAGE.ring,
  },
  figure: { fontFamily: font.caveat.bold, color: PAGE.red },
});
