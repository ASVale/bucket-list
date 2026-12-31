import { memo, use, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { flags } from '@/config/flags';
import type { ItemView } from '@/core';
import { font } from '@/theme/fonts';

import { dayMonth, dayMonthYear, score } from '../shared/dates';
import { BACK_VARIANTS, backSheet, faceSheet, PRINT, shadowSheet } from './draw/mats';
import type { Sheet } from './draw/sheet';
import { fitText } from './fitText';
import { LinkedPhoto, usePhotoOf } from './LinkedPhoto';
import { C, designOf, type MatDesign } from './palette';
import { PHOTO } from './photo';
import { Printed, Words } from './Printed';
import { seededFrom } from './seed';
import { MOST, Tally } from './Tally';
import { usePhotoSheet } from './usePhotoSheet';
import { NextNote, type BarWords } from './wording';

/** Biggest lettering each layout has room for, as a fraction of the mat. */
const MAX = { ring: 0.16, band: 0.15, disc: 0.138, crest: 0.165 } as const;

/** How wide the date can be written, as a fraction of the mat. */
function dateRoom({ layout, ground, shape }: MatDesign): number {
  if (layout === 'disc') return shape === 'round' ? 0.54 : 0.62;
  if (shape === 'square') return 0.74;
  return ground === 'beads' || ground === 'checks' ? 0.57 : 0.66;
}

/** The short name if it has one, else its title. */
export function nameOf(item: ItemView): string {
  const short = item.facts?.short;
  return typeof short === 'string' && short.trim() ? short : item.title;
}

/** What was pencilled on it afterwards, of the last time there: "14 Mar · 8.7". */
export function pencilled(item: ItemView): string {
  const times = (item.visits?.length ?? 0) + 1;
  return [dayMonth(item.visits?.at(-1)?.at ?? item.doneAt), score(item.score), times > MOST ? `×${times}` : ''].filter(Boolean).join(' · ');
}

interface SideProps {
  item: ItemView;
  size: number;
  /** In somebody's hand: painted before all the mats lying about. */
  first?: boolean;
}

/** The printed side of a mat: bright, and dated if you have been. With a picture, that is what is printed. */
export const MatFace = memo(function MatFace({ item, size, first, held }: SideProps & {
  /** Held up, with its name beneath: large enough for a photograph found of it. Lying on the bar, its name comes first. */
  held?: boolean;
}) {
  const design = useMemo(() => designOf(item), [item]);
  const photo = usePhotoSheet(item, design, size);
  const found = usePhotoOf(item);
  const linked = held ? found : undefined;
  const times = (item.visits?.length ?? 0) + 1;
  return (
    <View style={{ width: size, height: size }}>
      {photo === null ? (
        <>
          <DrawnFace item={item} design={design} size={size} first={first} />
          {linked ? <LinkedPhoto key={linked} uri={linked} name={footName(nameOf(item), size)} written={pencilled(item)} design={design} size={size} /> : null}
        </>
      ) : (
        <PhotoFace item={item} design={design} size={size} first={first} sheet={photo === 'waiting' ? null : photo} />
      )}
      {times > 1 ? <Tally times={times} size={size} id={item.id} /> : null}
    </View>
  );
});

/** On the plain foot under a picture. */
function footName(name: string, size: number): { text: string; size: number } {
  const fitted = fitText(name, { width: size * 0.68, maxLines: 1, max: size * 0.112, min: size * 0.078 });
  return { text: fitted.lines[0] ?? '', size: fitted.size };
}

/** The name and the date share the plain foot, under the picture. */
function PhotoFace({ item, design, size, first, sheet }: SideProps & { design: MatDesign; sheet: Sheet | null }) {
  const name = nameOf(item);
  const fitted = useMemo(() => footName(name, size), [name, size]);
  const written = pencilled(item);
  // A round mat is narrower down there.
  const room = design.shape === 'round' ? 0.5 : 0.74;
  const pen = Math.min(size * 0.118, (size * room) / Math.max(1, written.length * 0.385));
  // Its colour alone for the moment before it is printed, never another design.
  const blank = { ...StyleSheet.absoluteFill, backgroundColor: design.colour, borderRadius: design.shape === 'round' ? size / 2 : size * 0.135 };
  return (
    <View style={{ width: size, height: size }}>
      {sheet ? <Printed sheet={sheet} first={first} /> : <View style={blank} />}
      <View style={[styles.centre, { top: size * (PHOTO.name - 0.1), height: size * 0.2 }]}>
        <Words numberOfLines={1} style={[styles.name, { fontSize: fitted.size, lineHeight: fitted.size * 1.1, letterSpacing: fitted.size * 0.03, color: design.ink }]}>
          {fitted.text}
        </Words>
      </View>
      {written ? (
        <Words numberOfLines={1} style={[styles.pen, { top: size * PHOTO.date - pen * 0.58, fontSize: pen, lineHeight: pen * 1.16, color: design.ink === C.cream ? C.chalk : C.ink, transform: [{ rotate: '-2deg' }] }]}>
          {written}
        </Words>
      ) : null}
    </View>
  );
}

function DrawnFace({ item, design, size, first }: SideProps & { design: MatDesign }) {
  const at = PRINT[design.layout];
  const name = nameOf(item);
  const band = design.layout === 'band';
  const fitted = useMemo(() => {
    const box = { width: size * at.width, max: size * MAX[design.layout] };
    if (band) {
      const one = fitText(name, { ...box, maxLines: 1, min: size * 0.115 });
      if (!one.lines[0]?.endsWith('…')) return one;
      return fitText(name, { ...box, maxLines: 2, max: size * 0.13, min: size * 0.088 });
    }
    const two = fitText(name, { ...box, maxLines: 2, min: size * 0.112 });
    // Three lines only when two would be tiny: they crowd the emblem.
    return !two.lines[1]?.endsWith('…') ? two : fitText(name, { ...box, maxLines: 3, max: size * 0.112, min: size * 0.088 });
  }, [name, size, at.width, band, design.layout]);
  const written = pencilled(item);
  const line = fitted.size * 1.02;
  const pen = Math.min(size * (design.layout === 'disc' ? 0.135 : 0.16), (size * dateRoom(design)) / Math.max(1, written.length * 0.385));
  return (
    <View style={{ width: size, height: size }}>
      <Printed sheet={faceSheet(design, size)} first={first} />
      <View style={[styles.centre, { top: size * at.name - size * 0.25, height: size * 0.5 }]}>
        {fitted.lines.map((text, index) => (
          <Words
            key={index}
            numberOfLines={1}
            style={[styles.name, { fontSize: fitted.size, lineHeight: line, letterSpacing: fitted.size * 0.03, color: design.nameInk }]}>
            {text}
          </Words>
        ))}
      </View>
      {written ? (
        <Words
          numberOfLines={1}
          style={[styles.pen, { top: size * at.date - pen * 0.58, fontSize: pen, lineHeight: pen * 1.16, color: design.penInk }]}>
          {written}
        </Words>
      ) : null}
    </View>
  );
}

/** Which of the few plain backs this mat has. */
export const backVariant = (id: string) => Math.floor(seededFrom(`${id}/back`)() * BACK_VARIANTS);

/** Whole words only, as large as they go: the top and bottom lines of a round mat have less room. */
function stamped(name: string, size: number) {
  const whole = ({ lines }: { lines: string[] }) => !lines.some((line) => line.endsWith('…'));
  for (const [maxLines, width, max, min] of [[2, 0.85, 0.215, 0.15], [3, 0.8, 0.185, 0.13]] as const) {
    const fitted = fitText(name, { width: size * width, maxLines, max: size * max, min: size * min });
    if (whole(fitted)) return fitted;
  }
  return fitText(name, { width: size * 0.77, maxLines: 4, max: size * 0.13, min: size * 0.088 });
}

/** The plain side: the name stamped in solid ink, and in pencil under it where it is. */
export const MatBack = memo(function MatBack({ item, size, isNext, first }: SideProps & { isNext: boolean }) {
  const { shape } = useMemo(() => designOf(item), [item]);
  const variant = useMemo(() => backVariant(item.id), [item.id]);
  const name = nameOf(item);
  const fitted = useMemo(() => stamped(name, size), [name, size]);
  const next = use(NextNote);
  const due = flags.dueDates && item.dueOn ? `${item.due === 'overdue' ? 'was due' : 'by'} ${dayMonth(item.dueOn)}` : '';
  const red = isNext ? next : due;
  // One line of handwriting, if the name has left room for it.
  const place = fitted.lines.length < 3 ? (item.subtitle ?? '').trim() : '';
  const note = red || place;
  const hand = Math.min(size * 0.145, (size * (shape === 'round' && fitted.lines.length > 1 ? 0.74 : 0.84)) / Math.max(1, note.length * 0.4));
  return (
    <View style={{ width: size, height: size }}>
      <Printed sheet={backSheet(shape, size, variant)} first={first} />
      <View style={[StyleSheet.absoluteFill, styles.pencilled, { transform: [{ rotate: `${variant * 4 - 2}deg` }] }]}>
        {fitted.lines.map((text, index) => (
          <Words
            key={index}
            numberOfLines={1}
            style={[styles.name, { fontSize: fitted.size, lineHeight: fitted.size, letterSpacing: fitted.size * 0.02, color: C.stamp }]}>
            {text}
          </Words>
        ))}
        {note && hand >= size * 0.105 ? (
          <Words numberOfLines={1} style={[red ? styles.red : styles.pencil, { fontSize: hand, lineHeight: size * 0.16 }]}>{note}</Words>
        ) : null}
      </View>
    </View>
  );
});

export function MatShadow({ item, size }: { item: ItemView; size: number }) {
  const { shape } = designOf(item);
  return <Printed sheet={shadowSheet(shape, size)} />;
}

/** How a mat is read out. */
export function describe(item: ItemView, isNext: boolean, words: Pick<BarWords, 'done' | 'todo' | 'nextNote'>): string {
  const parts = [item.title, item.subtitle];
  if (item.status === 'done') {
    parts.push(`${words.done}${item.doneAt ? ` ${dayMonthYear(item.doneAt)}` : ''}`);
    if (item.visits?.length) parts.push(`${item.visits.length + 1} times`);
    if (item.score !== undefined) parts.push(`${score(item.score)} out of 10`);
  } else {
    parts.push(isNext ? words.nextNote : words.todo);
    if (flags.dueDates && item.dueOn) parts.push(`due ${dayMonthYear(item.dueOn)}`);
  }
  return parts.filter(Boolean).join(', ');
}

const styles = StyleSheet.create({
  centre: { position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.barlow.bold, textTransform: 'uppercase', textAlign: 'center' },
  pen: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    fontFamily: font.caveat.bold,
    transform: [{ rotate: '-5deg' }],
  },
  pencilled: { alignItems: 'center', justifyContent: 'center' },
  // Room at each side for a last letter that leans out.
  pencil: { paddingHorizontal: 5, fontFamily: font.caveat.bold, color: C.pencil, textAlign: 'center' },
  red: { paddingHorizontal: 5, fontFamily: font.caveat.bold, color: C.redPen, textAlign: 'center' },
});
