import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { flags } from '@/config/flags';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';

import { useStageDimensions } from '@/ui/shell/stage';

import { useGrown } from '../engines/useGrown';
import { SheetImage } from '../shared/SheetImage';
import { dayOf, howLong } from './days';
import { gumSheet } from './draw/parcel';
import { plankSheet, rollSheet, tagSheet, TIE } from './draw/cupboard';
import { fitHand, widthOf } from './hand';
import { C } from './palette';
import { HEAD_H, NOBODY, type Person } from './rows';
import { Stretched } from './Stretched';
import { Written } from './Written';
import type { PileWords } from './wording';

/** Within a fortnight, it is written in red. */
const SOON = 14;

/** "birthday, 9 March", or only the day; then how far off, which is not counted down while due dates are off. */
export function wantedWords({ soonest }: Person): [string, string] | null {
  if (!soonest) return null;
  return [[soonest.occasion, dayOf(soonest)].filter(Boolean).join(', '), flags.dueDates ? howLong(soonest.days) : ''];
}

/** Whose pile it is: their roll of paper on top of it, and a tag tied to that. */
export const PileHead = memo(function PileHead({ person, width, words }: { person: Person; width: number; words: PileWords }) {
  const { id, paper, left, wrapped } = person;
  const name = id === NOBODY ? words.nobody : id;
  const grown = useGrown();
  const [headH, tagH] = [Math.round(HEAD_H * grown), Math.round(64 * grown)];
  const tagW = Math.min(Math.round(318 * grown), Math.round(width * (grown > 1 ? 0.93 : width < 310 ? 0.88 : 0.8)));
  const when = wantedWords(person);
  const written = fitHand(name, { width: tagW * (grown > 1 ? 0.32 : 0.36), lines: 1, max: 32 * grown, min: 18 });
  const counts = [words.left(left), wrapped > 0 && words.wrapped(wrapped)].filter(Boolean).join(', ');
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={[words.home || id ? words.forWhom(name) : name, when?.filter(Boolean).join(', '), counts].filter(Boolean).join('. ')}
      style={{ height: headH }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 6, top: headH - 38 }}>
        <SheetImage sheet={rollSheet(paper, width - 14, 38, tagW)} />
      </View>
      <View style={[styles.tag, { width: tagW, height: tagH, left: 6 + TIE - 17 }]}>
        <SheetImage sheet={tagSheet(tagW, tagH, { tone: 'cream' })} />
        <View style={styles.name}><Written text={written} colour={C.marker} seed={id} /></View>
        <View style={[styles.facts, { left: 36 + Math.max(widthOf(written.lines[0] ?? '', written.size), 52) + 22 }]}>
          {when ? (
            <>
              <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} adjustsFontSizeToFit={grown > 1} style={styles.line}>{when[0]}</Text>
              {when[1] ? <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} adjustsFontSizeToFit={grown > 1} style={[styles.line, person.soonest!.days <= SOON && { color: C.red }]}>{when[1]}</Text> : null}
            </>
          ) : null}
          <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} adjustsFontSizeToFit={grown > 1} style={[styles.line, styles.count]}>{counts}</Text>
        </View>
      </View>
    </View>
  );
});

/** A shelf, from one side of the cupboard to the other. */
export const Plank = memo(function Plank({ width, left }: { width: number; left: number }) {
  return <View pointerEvents="none" style={{ position: 'absolute', left, top: 0 }}><Stretched sheet={plankSheet(width)} w={width} h={17} /></View>;
});

/** Printed on gummed paper and stuck to the back of the cupboard. */
export const ShelfLabel = memo(function ShelfLabel({ title, under }: { title: string; under: string }) {
  const grown = useGrown();
  const { width } = useStageDimensions();
  const [w, h] = [Math.max(268, Math.min(Math.round(268 * grown), Math.min(width, 520) - 28)), Math.round(50 * grown)];
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={`${title}: ${under}`} style={{ width: w, height: h, justifyContent: 'center', alignItems: 'center', transform: [{ rotate: '-0.8deg' }] }}>
      <SheetImage sheet={gumSheet(w, h)} />
      <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} adjustsFontSizeToFit={grown > 1} style={styles.printed}>{title}</Text>
      <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} adjustsFontSizeToFit={grown > 1} style={[styles.under, { maxWidth: w - 16 }]}>{under}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  tag: { position: 'absolute', top: 5, transformOrigin: '17px center', transform: [{ rotate: '-1.1deg' }] },
  name: { position: 'absolute', left: 36, top: 0, bottom: 2, justifyContent: 'center' },
  facts: { position: 'absolute', right: 8, top: 0, bottom: 0, justifyContent: 'center' },
  line: { fontFamily: font.patrick.regular, fontSize: 15, lineHeight: 17.5, color: C.pencil },
  count: { color: C.marker },
  printed: { fontFamily: font.barlow.bold, fontSize: 15, lineHeight: 18, letterSpacing: 1.3, textTransform: 'uppercase', color: C.red },
  under: { fontFamily: font.patrick.regular, fontSize: 13.5, lineHeight: 16, color: C.pencil },
});
