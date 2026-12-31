import { Pressable, StyleSheet, Text, View } from 'react-native';

import { flags } from '@/config/flags';
import { hasShortlist, type Collection, type ItemView } from '@/core';
import { font } from '@/theme/fonts';
import { PAINTED } from '@/ui/a11y/textScale';
import { Print } from '@/ui/pictures/Print';

import type { ListFormActions } from '../contract';
import { dayMonth, dayMonthYear, score } from '../shared/dates';
import { useGrown } from '../engines/useGrown';
import { haptic } from '../shared/haptics';
import type { PullOutFront } from '../shared/PullOut';
import { SheetImage } from '../shared/SheetImage';
import type { Sheet } from '../shared/sheets';
import { dayOf, howLong, wantedBy } from './days';
import { pathOf } from './draw/brush';
import { gumSheet, lidSheet, postmarkSheet, stampSheet, wrapSheet } from './draw/parcel';
import { wrappedLidSheet } from './draw/present';
import { fitHand } from './hand';
import { C } from './palette';
import { Stamp } from './Parcel';
import { NOBODY, groupOf, priceOf } from './rows';
import { Written } from './Written';
import type { PileWords } from './wording';

const FRONT = { width: 344, height: 484 };
/** Taller, where the screen has the room, when its words are bigger. */
export const frontSize = (grown: number) => ({ width: FRONT.width, height: Math.round(FRONT.height * grown) });
const POSTAGE = { w: 64, h: 76 };
const PLACE = { top: 106, side: 15 };
/** Under the label: the big button, the slips below it, and the room they take between them. */
const footOf = (grown: number) => ({ main: Math.round(52 * grown), slips: Math.round(48 * grown), foot: Math.round(116 * grown) });

/** The label on a front this large. */
export const labelSheet = (width: number, height: number, grown: number) =>
  gumSheet(Math.round(width - PLACE.side * 2), Math.round(height - PLACE.top - footOf(grown).foot), 11);
/** What of the lid is never seen: well inside its label, and inside the strip of paper that is its button. */
const coveredOn = (width: number, height: number, grown: number) => {
  const { main, slips, foot } = footOf(grown);
  const [l, r] = [PLACE.side + 8, width - PLACE.side - 8];
  return pathOf(`M${l} ${PLACE.top + 8}H${r}V${height - foot - 8}H${l}ZM${l} ${height - 5 - slips - main + 8}H${r}V${height - 5 - slips - 8}H${l}Z`);
};
const topSheet = (done: boolean, paper: number, width: number, height: number, grown: number) =>
  done ? wrappedLidSheet(paper, width, height, coveredOn(width, height, grown)) : lidSheet(width, height, coveredOn(width, height, grown));

/** All that a front is made of, to be painted before it is pulled out. */
export function frontSheets(item: ItemView, paper: number, words: PileWords, today: string, width: number, height: number, grown: number): Sheet[] {
  const { main } = footOf(grown);
  const w = Math.round(width - PLACE.side * 2);
  if (item.status === 'done') return [topSheet(true, paper, width, height, grown), labelSheet(width, height, grown), gumSheet(w, main, 8)];
  return [
    topSheet(false, paper, width, height, grown), labelSheet(width, height, grown), wrapSheet(paper, w, main),
    ...(priceOf(item) ? [stampSheet(paper, POSTAGE.w, POSTAGE.h)] : []),
    ...(wantedBy(item, today, words.home) ? [postmarkSheet(FRANK)] : []),
  ];
}
/** Across the ring of the postmark. */
export const FRANK = 60;

export interface FrontProps {
  item: ItemView;
  paper: number;
  words: PileWords;
  collection: Collection;
  today: string;
  how: PullOutFront;
  /** It is at the head of the queue. */
  isNext: boolean;
  /** It was shaken out of the pile, and not chosen. */
  picked: boolean;
  actions: ListFormActions;
  onWrap(item: ItemView): void;
  onAgain(): void;
}

/** The top of a parcel, held up: its label says everything about it. */
export function Front(props: FrontProps) {
  const { item, paper, how: { width, height } } = props;
  const grown = useGrown();
  const done = item.status === 'done';
  return (
    <View style={{ width, height }}>
      <View pointerEvents="none" style={styles.cast} />
      <SheetImage first sheet={topSheet(done, paper, width, height, grown)} />
      {done ? null : <Postage {...props} />}
      <Label {...props} />
      <Buttons {...props} />
    </View>
  );
}

/** What it might cost, on a stamp, franked with the day it is wanted by. */
function Postage({ item, paper, today, words }: FrontProps) {
  const price = priceOf(item);
  const wanted = wantedBy(item, today, words.home);
  const size = FRANK;
  return (
    <>
      {price ? <Stamp paper={paper} price={price} right={18} top={15} tilt={2.4} w={POSTAGE.w} h={POSTAGE.h} now /> : null}
      {wanted ? (
        <View pointerEvents="none" style={{ position: 'absolute', right: price ? 26 : 20, top: 20, width: size * 2.2, height: size, transform: [{ rotate: '-7deg' }] }}>
          <SheetImage first sheet={postmarkSheet(size)} />
          <View style={[styles.franked, { width: size, height: size }]}>
            <Text allowFontScaling={false} style={styles.day}>{Number(wanted.on.slice(8))}</Text>
            <Text allowFontScaling={false} style={styles.month}>{dayMonth(`${wanted.on}T12:00:00`).split(' ')[1]}</Text>
          </View>
        </View>
      ) : null}
    </>
  );
}

function Label({ item, words, today, how: { width, height } }: FrontProps) {
  const grown = useGrown();
  const done = item.status === 'done';
  const w = Math.round(width - PLACE.side * 2);
  const h = Math.round(height - PLACE.top - footOf(grown).foot);
  const inside = w - 40;
  const whom = groupOf(item) === NOBODY ? words.nobody : groupOf(item);
  const picture = item.picture;
  const wanted = done ? null : wantedBy(item, today, words.home);
  const { occasion } = item.facts ?? {};
  const facts = done
    ? [
        [`${words.done} ${dayMonthYear(item.doneAt)}`.trim(), item.score !== undefined && `scored ${score(item.score)}`].filter(Boolean).join(', '),
        [typeof occasion === 'string' && words.home ? occasion : item.subtitle, priceOf(item) && `about ${priceOf(item)}`].filter(Boolean).join(', '),
        item.visits?.length ? `and ${item.visits.length === 1 ? 'once' : `${item.visits.length} times`} since` : '',
      ]
    : [
        [typeof occasion === 'string' && words.home ? `${occasion}` : '', item.subtitle].filter(Boolean).join(', '),
        wanted ? (flags.dueDates ? `wanted by ${dayOf(wanted)}, ${howLong(wanted.days)}` : dayOf(wanted)) : '',
        priceOf(item) ? `about ${priceOf(item)}` : '',
      ];
  const lines = facts.filter(Boolean);
  const size = 92;
  const title = fitHand(item.title, { width: picture ? inside - size - 14 : inside, lines: picture ? 4 : 3, max: (width < 310 ? 27 : 34) * grown, min: 20 });
  const note = item.note?.trim();
  return (
    <View style={{ position: 'absolute', left: PLACE.side, top: PLACE.top, width: w, height: h, transform: [{ rotate: '-0.5deg' }] }}>
      <SheetImage first sheet={labelSheet(width, height, grown)} />
      <View style={styles.label}>
        <View style={styles.whom}>
          <Text maxFontSizeMultiplier={PAINTED} style={styles.before}>{words.before}</Text>
          <View style={styles.dotted}>
            <Written text={fitHand(whom, { width: inside - 40 * grown, lines: 1, max: 27 * grown, min: 18 })} colour="#23407A" seed={whom} />
          </View>
        </View>
        <View accessible accessibilityRole="header" accessibilityLabel={item.title} style={styles.title}>
          <Written text={title} colour={C.marker} seed={item.id} />
        </View>
        {lines.map((line) => <Text key={line} numberOfLines={2} maxFontSizeMultiplier={PAINTED} style={styles.fact}>{line}</Text>)}
        {note ? <Text numberOfLines={3} maxFontSizeMultiplier={PAINTED} style={styles.note}>{`“${note}”`}</Text> : null}
      </View>
      {picture ? (
        <View style={styles.picture}><Print picture={picture} size={size} tilt={3} label={`Your picture of ${item.title}`} /></View>
      ) : null}
    </View>
  );
}

function Buttons({ item, paper, words, collection, isNext, picked, actions, onWrap, onAgain, how: { width, putBack } }: FrontProps) {
  const grown = useGrown();
  const { main: mainH, slips } = footOf(grown);
  const done = item.status === 'done';
  const w = width - PLACE.side * 2;
  const flat = !done && !item.shortlisted && hasShortlist(collection);
  const main = done ? words.unwrap : words.wrap;
  /** `short` is for a front too narrow for four of them. */
  const small: { text: string; short?: string; press?: () => void }[] = [];
  if (!done) {
    if (flat) small.push({ text: words.addToPile, press: () => putBack(() => actions.shortlist(item.id)) });
    else small.push(isNext ? { text: words.isFirst, short: 'It is first' } : { text: words.makeFirst, short: 'First', press: () => putBack(() => actions.makeNext(item.id)) });
    if (picked) small.push({ text: 'Not that one', short: 'Another', press: () => putBack(onAgain) });
    if (picked && actions.together) small.push({ text: 'Put it to a vote', short: 'Vote', press: () => putBack(() => actions.together?.()) });
  }
  small.push({ text: 'Its card', press: () => actions.openItem(item.id) });
  const tight = small.length > 3 && (w < 290 || grown > 1);
  return (
    <View style={styles.buttons}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${main}: ${item.title}`}
        onPress={() => {
          haptic.tap();
          putBack(() => (done ? actions.untick(item.id) : onWrap(item)));
        }}
        style={({ pressed }) => [{ width: w, height: mainH }, pressed && { transform: [{ translateY: 1.5 }] }]}>
        <View style={styles.strip}>
          {done ? <SheetImage first sheet={gumSheet(w, mainH, 8)} /> : <SheetImage first sheet={wrapSheet(paper, Math.round(w), mainH)} />}
        </View>
        <View style={styles.main}>
          {done ? null : <View style={styles.panel} />}
          <Written text={fitHand(main, { width: w - 90, lines: 1, max: 26 * grown, min: 18 })} colour={done ? C.red : C.marker} seed="button" />
        </View>
      </Pressable>
      <View style={styles.small}>
        {small.map(({ text, short, press }) => (
          <Pressable
            key={text}
            accessibilityRole={press ? 'button' : 'text'}
            accessibilityLabel={text}
            disabled={!press}
            onPress={() => {
              haptic.tap();
              press?.();
            }}
            style={({ pressed }) => [styles.smallButton, { minHeight: slips }, pressed && { opacity: 0.6 }]}>
            <View style={[styles.slip, { height: Math.round(29 * grown) }, !press && styles.said]}>
              <Text numberOfLines={1} maxFontSizeMultiplier={PAINTED} adjustsFontSizeToFit={grown > 1} style={[styles.smallWords, small.length > 3 && { fontSize: tight ? 15 : 13 }]}>{tight ? short ?? text : text}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cast: { ...StyleSheet.absoluteFill, borderRadius: 5, boxShadow: '4px 8px 18px rgba(13,23,19,0.55)' },
  franked: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  day: { fontFamily: font.barlow.bold, fontSize: 23, lineHeight: 23, color: '#23201C', opacity: 0.86 },
  month: { fontFamily: font.barlow.bold, fontSize: 13, lineHeight: 14, letterSpacing: 1.4, textTransform: 'uppercase', color: '#23201C', opacity: 0.86, paddingLeft: 1.4 },
  label: { position: 'absolute', left: 20, right: 20, top: 16, bottom: 12, overflow: 'hidden' },
  whom: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  before: { fontFamily: font.barlow.semibold, fontSize: 13, lineHeight: 18, letterSpacing: 1.6, color: C.red },
  dotted: { flex: 1, borderBottomWidth: 1.2, borderStyle: 'dotted', borderColor: 'rgba(179,38,30,0.65)', paddingLeft: 4 },
  title: { marginTop: 13, marginBottom: 8, alignSelf: 'flex-start' },
  fact: { fontFamily: font.patrick.regular, fontSize: 18, lineHeight: 23, color: C.pencil },
  note: { fontFamily: font.patrick.regular, fontSize: 18, lineHeight: 22, color: '#23407A', marginTop: 6 },
  picture: { position: 'absolute', right: 10, top: 44 },
  buttons: { position: 'absolute', left: PLACE.side, right: PLACE.side, bottom: 5 },
  strip: { ...StyleSheet.absoluteFill, borderRadius: 2, overflow: 'hidden', boxShadow: '1px 3px 5px rgba(40,20,0,0.5)' },
  main: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  panel: { position: 'absolute', left: 30, right: 30, top: 7, bottom: 7, backgroundColor: C.gum, boxShadow: '0px 1px 2px rgba(30,15,0,0.5), inset 0px 0px 0px 2px #F8F0DC, inset 0px 0px 0px 3px rgba(179,38,30,0.55)' },
  small: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  smallButton: { flexShrink: 1, justifyContent: 'center' },
  slip: { backgroundColor: '#F1E3BF', paddingHorizontal: 9, justifyContent: 'center', boxShadow: '1px 1.5px 2px rgba(40,20,0,0.45)', transform: [{ rotate: '-0.7deg' }] },
  said: { backgroundColor: 'transparent', boxShadow: 'none' },
  smallWords: { fontFamily: font.patrick.regular, fontSize: 16, lineHeight: 21, color: C.marker },
});
