import type { ItemView } from '@/core';
import { font, type FontName } from '@/theme/fonts';

import { CLOTHS, contrast, hexOr, INKS, light, mix, readable } from './palette';
import { oneFrom, runOf, seedOf } from './seed';
import type { Face } from './typeset';

/**
 * How a book is made: worked out from its title, its author and the colour its
 * list gives it, and from nothing else. The spine and the cover are both drawn
 * from this, so that what is pulled out of the pile is what was in it.
 */
export type Design =
  /** Shapes cut from coloured paper, after a word in the title. */
  | 'cutout'
  /** Nothing but the title, as large as it goes. */
  | 'poster'
  /** Patterned paper boards with a label pasted on. */
  | 'boards'
  /** A jobbing printer's rules, corners and vignette. */
  | 'press'
  /** One enormous letter. */
  | 'initial'
  /** Dots that swell and shrink. */
  | 'field'
  /** Quarter circles in a grid. */
  | 'blocks';

export type MotifId =
  | 'halfsun' | 'sun' | 'night' | 'stars' | 'waves' | 'birds' | 'hills' | 'arches' | 'sprig' | 'clock' | 'pair' | 'count'
  | 'heart' | 'flame' | 'road' | 'crown' | 'hand';

export interface Binding {
  seed: number;
  design: Design;
  /** Boards and a sewn headband, or a paperback. */
  hard: boolean;
  motif: MotifId | null;
  face: Face;
  /** Title in capitals. */
  caps: boolean;
  track: number;
  /** The spine, and most covers. */
  cloth: string;
  /** Read on the cloth. */
  ink: string;
  accent: string;
  second: string;
  deep: string;
  pale: string;
  /** Printed on pale paper, in the cloth's colour, and not the other way about. */
  onPaper: boolean;
}

export const FACES: Record<Face, FontName> = {
  jostMedium: font.jost.medium,
  jostSemi: font.jost.semibold,
  jostBold: font.jost.bold,
  playfair: font.playfair.bold,
  baskerville: font.baskerville.italic,
  dmSerif: font.dmSerif.regular,
  oswald: font.oswald.semibold,
  bodoni: font.bodoni.semiboldItalic,
  cinzel: font.cinzel.bold,
  fellCaps: font.fell.smallCaps,
  caveat: font.caveat.bold,
};

/** Looked for in this order: "Half of a Yellow Sun" is about a half before it is about a sun. */
const MOTIFS: readonly [MotifId, RegExp][] = [
  ['halfsun', /\bhalf\b.*\bsun\b/],
  ['stars', /\b(gala(xy|xies)|stars?|space|planets?|universe|cosmos|comet|orbit|mars|satellites?)\b/],
  ['clock', /\b(time|times|hours?|clocks?|o'?clock|minutes?|centur(y|ies)|tomorrow|yesterday)\b/],
  ['night', /\b(night|nights|dark|darkness|midnight|moon|moonlight|shadows?|dreams?|sleep)\b/],
  ['sun', /\b(sun|suns|sunrise|sunset|day|days|summer|morning|dawn|light)\b/],
  ['waves', /\b(seas?|oceans?|whales?|moby|water|rivers?|ships?|islands?|lighthouse|shore|tides?|waves|lagoon|boat)\b/],
  ['birds', /\b(birds?|hawks?|swans?|mockingbirds?|crows?|ravens?|eagles?|doves?|larks?|sparrows?|geese|heron|owls?|kestrel|feathers?|wings?)\b/],
  ['hills', /\b(hills?|heights|mountains?|moors?|marsh|middlemarch|dunes?|deserts?|valleys?|fells?|earth|country|land|peaks?|hobbit)\b/],
  ['arches', /\b(halls?|houses?|rooms?|piranesi|castles?|palaces?|doors?|mansions?|hotels?|library|towers?|abbey|city|cities|walls?|prison)\b/],
  ['sprig', /\b(spring|gardens?|trees?|woods?|forests?|leaf|leaves|grass|flowers?|roses?|orchards?|wild|seeds?|botany|garden)\b/],
  ['heart', /\b(love|loved|beloved|lovers?|hearts?|darling|valentine|marriage)\b/],
  ['flame', /\b(fires?|burning|burn|candles?|flames?|lamps?|heat|ash|ashes|smoke)\b/],
  ['crown', /\b(kings?|queens?|princes?|princess|crowns?|emperors?|lords?|thrones?|empire)\b/],
  ['road', /\b(roads?|journeys?|way|ways|guide|travels?|streets?|lane|path|walk|miles|expectations)\b/],
  ['hand', /\b(hands?|fingers?|touch|never let|kill|finger)\b/],
  ['count', /\b(none|nothing|nineteen|eighty|hundred|thousand|two|three|four|five|seven|nine|ten|catch-22|fahrenheit|\d+)\b/],
  ['pair', /\S.*(\band\b|&).*\S/],
];

/** What the title makes a jacket artist think of, or null when it is only a name. */
export function motifOf(title: string): MotifId | null {
  const plain = title.toLowerCase().replaceAll('’', "'");
  return MOTIFS.find(([, words]) => words.test(plain))?.[0] ?? null;
}

const FACES_FOR: Record<Design, readonly [Face, caps: boolean, track: number][]> = {
  cutout: [['dmSerif', false, 0], ['jostBold', false, -0.01], ['bodoni', false, 0]],
  poster: [['oswald', true, 0.02], ['jostBold', true, -0.01]],
  boards: [['fellCaps', false, 0.04], ['playfair', true, 0.07]],
  press: [['baskerville', false, 0], ['cinzel', true, 0.05], ['bodoni', false, 0]],
  initial: [['bodoni', false, 0], ['playfair', false, 0], ['dmSerif', false, 0]],
  field: [['jostSemi', false, 0.005]],
  blocks: [['jostBold', false, -0.01], ['jostSemi', true, 0.08]],
};

/** What each shelf of the shop tends to look like. */
const HOUSES: readonly [RegExp, readonly Design[]][] = [
  [/classic/i, ['press', 'boards', 'initial', 'boards', 'press', 'poster']],
  [/science fiction|fantasy/i, ['blocks', 'field', 'cutout', 'field', 'blocks']],
  [/non-?fiction|history|science/i, ['field', 'poster', 'blocks', 'initial', 'poster']],
];
const ANY: readonly Design[] = ['poster', 'blocks', 'initial', 'field', 'press', 'boards', 'cutout'];

function make({ title, group = '', facts }: Pick<ItemView, 'title' | 'group' | 'facts'>): Binding {
  const seed = seedOf(`${title}|${group}`);
  const run = runOf(seed);
  const motif = motifOf(title);
  const house = HOUSES.find(([name]) => name.test(group))?.[1] ?? ANY;
  let design = motif && (run() < 0.78 || motif === 'halfsun') ? 'cutout' : oneFrom(run, house);
  // Cut paper needs something to be cut into.
  if (design === 'cutout' && !motif) design = 'blocks';
  const [face, caps, track] = oneFrom(run, FACES_FOR[design]);

  const given = hexOr(facts?.spine ?? facts?.colour ?? facts?.color, oneFrom(run, CLOTHS));
  // Straight off a screen a colour is too clean for ink on cloth.
  const cloth = mix(given, '#4A3A28', 0.06);
  const inks = INKS.filter((one) => contrast(one, cloth) > 1.9);
  const accent = oneFrom(run, inks);
  const rest = inks.filter((one) => one !== accent && contrast(one, accent) > 1.25);
  const second = rest.length > 0 ? oneFrom(run, rest) : mix(accent, '#FFFFFF', 0.4);
  const pale = mix('#F3E8CF', cloth, 0.04 + run() * 0.05);
  const dark = light(cloth) < 0.3;
  const gilt = run() < 0.55 && contrast('#E8C67A', cloth) > 4.6;
  return {
    seed, design, motif, face, caps, track, cloth, accent, second, pale,
    hard: design === 'boards' || design === 'press' || (design === 'initial' && run() < 0.5),
    ink: gilt ? '#E8C67A' : readable(dark ? '#F4E9D0' : '#241A12', cloth),
    deep: mix(cloth, '#0E0B0A', dark ? 0.5 : 0.62),
    onPaper: run() < 0.4,
  };
}

const made = new Map<string, Binding>();

export function bindingOf(item: Pick<ItemView, 'title' | 'group' | 'facts'>): Binding {
  const key = `${item.title}|${item.group ?? ''}|${item.facts?.spine ?? item.facts?.colour ?? ''}`;
  let one = made.get(key);
  if (!one) {
    if (made.size > 800) made.clear();
    made.set(key, (one = make(item)));
  }
  return one;
}

/** Pages, when the list knows. */
export const pagesOf = ({ facts }: Pick<ItemView, 'facts'>): number | null => {
  const pages = Number(facts?.pages);
  return Number.isFinite(pages) && pages > 0 ? pages : null;
};
export const yearOf = ({ facts }: Pick<ItemView, 'facts'>): string | null => (facts?.year === undefined ? null : String(facts.year));
