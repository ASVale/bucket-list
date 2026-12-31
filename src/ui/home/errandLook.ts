import type { Collection } from '@/core';
import { font, type FontName } from '@/theme/fonts';

import { cardLook, type Doodle } from '../launcher/cardLook';
import { isLight } from '../launcher/format';
import { colors } from '../tokens';
import { spineLook } from './spineLook';

export interface Lettering {
  family: FontName;
  size: number;
  colour: string;
  caps?: boolean;
  track?: number;
}

/** What a list of errands is written on: a pad, a pegboard, a parcel label, a tag, a sheet of paper, or what its style is made of. */
export interface ErrandLook {
  cut: 'pad' | 'board' | 'parcel' | 'tag' | 'sheet' | 'strip';
  stock: string;
  title: Lettering;
  count: Lettering;
  row: Lettering;
  note: Lettering;
  /** The tick itself. */
  tick: string;
  /** Between one thing and the next. Null where each has a piece of its own. */
  rule: string | null;
  doodle?: Doodle;
  /** The band along the top of a pad or a strip, the sign on a pegboard, or the line round a label. */
  band?: string;
}

const PAD: ErrandLook = {
  cut: 'pad',
  stock: '#FFFDF6',
  band: '#C93F2C',
  title: { family: font.yeseva.regular, size: 23, colour: '#BE3A28' },
  count: { family: font.caveat.bold, size: 21, colour: '#2D49B8' },
  row: { family: font.caveat.bold, size: 23, colour: '#1E2A4A' },
  note: { family: font.caveat.bold, size: 19, colour: '#56607C' },
  tick: '#2D49B8',
  rule: '#C6D5E8',
};
const BOARD: ErrandLook = {
  cut: 'board',
  stock: '#C69D66',
  band: '#1F5140',
  title: { family: font.stencil.bold, size: 16.5, colour: '#F2E7CC', caps: true, track: 0.3 },
  count: { family: font.barlow.semibold, size: 16, colour: '#EFC55B', track: 0.2 },
  row: { family: font.barlow.semibold, size: 19.5, colour: '#2A1F18' },
  note: { family: font.barlow.semibold, size: 15.5, colour: '#2A1F18' },
  tick: '#2F7D5B',
  rule: null,
};
const PARCEL: ErrandLook = {
  cut: 'parcel',
  stock: '#F9F1DC',
  band: '#B3292E',
  title: { family: font.gochi.regular, size: 23, colour: '#2A1807' },
  count: { family: font.gochi.regular, size: 17, colour: '#9E2A2D' },
  row: { family: font.gochi.regular, size: 20, colour: '#2A1807' },
  note: { family: font.gochi.regular, size: 17, colour: '#9E2A2D' },
  tick: '#A4262C',
  rule: '#E3D3AC',
};

/** A group's: in the second of its colours, as its drawing is. */
const OUR_PAD: ErrandLook = { ...PAD, band: '#2743B8', title: { ...PAD.title, colour: '#2743B8' } };
const OUR_BOARD: ErrandLook = { ...BOARD, band: '#2C6E9E', count: { ...BOARD.count, colour: '#FBF3DF' } };
const OUR_PARCEL: ErrandLook = { ...PARCEL, stock: '#EFDDAF', band: '#2B4039' };

/** Paper with nothing printed on it: the words are the app's own. */
function onPaper(collection: Collection, ours: boolean): ErrandLook {
  const { cut, stock, doodle } = cardLook(collection, ours);
  const tag = cut === 'tag';
  const ink = tag ? '#2B2111' : colors.ink;
  const quiet = tag ? '#5C4A26' : '#5E594F';
  return {
    cut: tag ? 'tag' : 'sheet',
    stock,
    title: { family: font.inter.bold, size: 20, colour: ink, track: -0.5 },
    count: { family: font.mono.medium, size: 12.5, colour: quiet },
    row: { family: font.inter.medium, size: 16.5, colour: ink },
    note: { family: font.mono.medium, size: 12.5, colour: quiet },
    tick: colors.tickGreen,
    rule: tag ? 'rgba(110,80,30,0.28)' : 'rgba(90,80,60,0.18)',
    doodle,
  };
}

/** Any other style: its own colours and lettering, as on the edge of it (`Spine`). */
function ofItsStyle(collection: Collection, ours: boolean): ErrandLook {
  const { body, ink, band, family, scale, caps } = spineLook(collection, ours);
  const light = isLight(body);
  return {
    cut: 'strip',
    stock: body,
    band,
    title: { family: family as FontName, size: 19 * scale, colour: ink, caps },
    count: { family: font.mono.medium, size: 12.5, colour: ink },
    row: { family: font.inter.medium, size: 16.5, colour: ink },
    note: { family: font.mono.medium, size: 12.5, colour: ink },
    tick: light ? colors.tickGreen : colors.highlighter,
    rule: light ? 'rgba(40,30,10,0.18)' : 'rgba(255,250,235,0.22)',
  };
}

export function errandLook(collection: Collection, ours = false): ErrandLook {
  switch (collection.formId) {
    case 'fridge-pad': return ours ? OUR_PAD : PAD;
    case 'shadow-board': return ours ? OUR_BOARD : BOARD;
    case 'parcel-pile': return ours ? OUR_PARCEL : PARCEL;
    case 'plain': return onPaper(collection, ours);
    default: return ofItsStyle(collection, ours);
  }
}

/** Every typeface a look is written in, in a list that is the same one each time it is asked for. */
const sets = new Map<string, readonly FontName[]>();
export function lettersOf({ title, count, row, note }: ErrandLook): readonly FontName[] {
  const names = [...new Set([title.family, count.family, row.family, note.family])];
  const key = names.join();
  const known = sets.get(key);
  if (known) return known;
  sets.set(key, names);
  return names;
}
