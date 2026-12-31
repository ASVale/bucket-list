import type { ItemView } from '@/core';

import { seededFrom } from './seed';

/** The pub: bar-top wood, pulp board, brass, a green bar towel, pencil and pen. */
export const C = {
  wood: '#5A3A22',
  woodDeep: '#2A170B',
  cream: '#F6E9C9',
  chalk: '#FFE9A8',
  board: '#EBDDBB',
  boardDark: '#B9A47A',
  boardPrint: '#8A7550',
  pencil: '#4A3C26',
  /** The name of one still to go to, stamped on pulp board. */
  stamp: '#21130A',
  /** The landlord's red pen: 5:1 against pulp board. */
  redPen: '#8E1424',
  brassLight: '#F4DC93',
  brass: '#E7C873',
  brassDark: '#B8902F',
  brassEdge: '#7A5C17',
  engraved: '#3A2A0B',
  towel: '#1F5F4A',
  towelDeep: '#12402F',
  beer: '#F7C24A',
  beerDark: '#B96F0C',
  ink: '#2A1A10',
} as const;

const MAT_COLOURS = ['#A3162A', '#0B4F3C', '#1D3A6E', '#B57A00'];

export type MatShape = 'round' | 'square';
/** Where the printing goes. */
export type MatLayout = 'ring' | 'band' | 'disc' | 'crest';
/** What fills the ground of the mat. */
export type MatGround = 'rays' | 'beads' | 'checks' | 'pinstripe' | 'plain';

export interface MatDesign {
  shape: MatShape;
  /** The printed ground colour. */
  colour: string;
  /** Ink that reads on `colour`: cream on dark mats, brown on amber. */
  ink: string;
  /** Ink for the name, wherever this layout puts it. */
  nameInk: string;
  /** The date written on afterwards. */
  penInk: string;
  layout: MatLayout;
  ground: MatGround;
  /** Index into the emblems. */
  emblem: number;
  seed: number;
}

/** Relative luminance, 0–1. */
function luminance(hex: string): number {
  const part = (at: number) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * part(1) + 0.7152 * part(3) + 0.0722 * part(5);
}

const LAYOUTS: MatLayout[] = ['ring', 'band', 'disc', 'crest'];
const GROUNDS: MatGround[] = ['rays', 'beads', 'checks', 'pinstripe', 'plain'];
export const EMBLEM_COUNT = 12;
/** Some names ask for a particular shape. All of them are plain geometry. */
const BY_NAME: [RegExp, number][] = [
  [/star/i, 0],
  [/crown|king|queen|royal|prince|george|lion/i, 1],
  [/anchor|ship|sea|flower|whitby|ramsgate/i, 2],
  [/hop|grape|bush|oak/i, 3],
  [/castle|tower/i, 10],
];

/** Everything about how a pub's mat is printed. The same pub, the same mat. */
export function designOf(item: Pick<ItemView, 'id' | 'title' | 'facts'>): MatDesign {
  const random = seededFrom(item.id);
  const roll = () => Math.floor(random() * 9973);
  const [a, b, c, d, seed] = [roll(), roll(), roll(), roll(), roll()];

  const given = String(item.facts?.colour ?? '');
  const colour = /^#[0-9a-f]{6}$/i.test(given) ? given : MAT_COLOURS[a % MAT_COLOURS.length];
  const asked = item.facts?.shape;
  const shape: MatShape =
    asked === 'round' || asked === 'square' ? asked : b % 5 < 3 ? 'round' : 'square';

  const pale = luminance(colour) > 0.18;
  const ink = pale ? C.ink : C.cream;
  const layout = LAYOUTS[c % LAYOUTS.length];
  const onCream = layout === 'band' || layout === 'disc';
  const named = BY_NAME.find(([pattern]) => pattern.test(item.title));
  return {
    shape,
    colour,
    ink,
    layout,
    ground: GROUNDS[d % GROUNDS.length],
    emblem: named ? named[1] : seed % EMBLEM_COUNT,
    nameInk: onCream && !pale ? colour : ink,
    penInk: layout === 'disc' ? C.pencil : pale ? C.ink : C.chalk,
    seed,
  };
}

/** How a mat has been dropped on the bar: a nudge (−1…1 each way) and a turn. */
export function layOf(id: string): { dx: number; dy: number; tilt: number } {
  const random = seededFrom(`${id}/lay`);
  const dx = random() * 2 - 1;
  const dy = random() * 2 - 1;
  // Never quite straight.
  const turn = random() * 2 - 1;
  return { dx, dy, tilt: Math.sign(turn || 1) * (1.5 + Math.abs(turn) * 6.5) };
}
