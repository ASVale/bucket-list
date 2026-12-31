import type { ItemView } from '@/core';

import type { NameFace } from './type';

/** Four inks to a card: the paper, the paper cut from it, the lettering, and one hot touch at the edge. */
export interface Paint { ground: string; shade: string; ink: string; accent: string }

/**
 * Each as it is usually printed, and reversed out for when the card above it is
 * the same colour. Lettering is at least 4.5:1 on the ground and on the shade.
 */
export const COLOURWAYS = {
  tomato: [{ ground: '#F0603C', shade: '#E2532F', ink: '#1D0A07', accent: '#FFE9C9' }, { ground: '#FBE6C6', shade: '#F2D4AB', ink: '#8E2412', accent: '#EE5B36' }],
  crimson: [{ ground: '#A81B20', shade: '#8F1419', ink: '#FFEFD6', accent: '#F4B13C' }, { ground: '#F7D9BE', shade: '#EEC7A6', ink: '#7E1016', accent: '#C2272B' }],
  petrol: [{ ground: '#0F4C57', shade: '#0A3D47', ink: '#FBE9C8', accent: '#F0853A' }, { ground: '#E9DCBC', shade: '#DBCBA3', ink: '#0C3E48', accent: '#D9652A' }],
  mustard: [{ ground: '#E8B02F', shade: '#D99C1C', ink: '#271504', accent: '#A5271B' }, { ground: '#3B2409', shade: '#4C3010', ink: '#F5C445', accent: '#E0592F' }],
  oxblood: [{ ground: '#641320', shade: '#4F0D18', ink: '#FAD3BD', accent: '#E9A43C' }, { ground: '#F0C3AC', shade: '#E5B097', ink: '#560E1A', accent: '#A32231' }],
  bottle: [{ ground: '#11482F', shade: '#0C3A25', ink: '#F4E6B8', accent: '#EDB93A' }, { ground: '#DDE0B0', shade: '#CBCF97', ink: '#0E3D27', accent: '#B9791B' }],
  cobalt: [{ ground: '#1B3FA6', shade: '#163488', ink: '#FFEFCF', accent: '#FF7A4A' }, { ground: '#BCD5EA', shade: '#A5C4DF', ink: '#142C70', accent: '#E2502B' }],
  plum: [{ ground: '#4E1D55', shade: '#3E1545', ink: '#FFCDC4', accent: '#EE5E41' }, { ground: '#EDBFD0', shade: '#E0A9BF', ink: '#48184F', accent: '#C23A3A' }],
  bone: [{ ground: '#EFE3C8', shade: '#E0D1AE', ink: '#1C1712', accent: '#D43F29' }, { ground: '#2C261E', shade: '#3A3227', ink: '#F3E8CF', accent: '#E2563A' }],
  blush: [{ ground: '#F3AE9C', shade: '#E89985', ink: '#47101C', accent: '#B7272C' }, { ground: '#5B1526', shade: '#48101D', ink: '#F9BDAC', accent: '#EE6A4C' }],
  night: [{ ground: '#221C16', shade: '#30271E', ink: '#FF7247', accent: '#FF7247' }, { ground: '#FF7247', shade: '#EB6138', ink: '#1A0D08', accent: '#FFE9C9' }],
  jade: [{ ground: '#3FB59B', shade: '#30A288', ink: '#07211C', accent: '#F8E7B4' }, { ground: '#0B3A32', shade: '#0F4A40', ink: '#74D9C0', accent: '#F2C95A' }],
} as const satisfies Record<string, readonly [Paint, Paint]>;
export type Colourway = keyof typeof COLOURWAYS;

/** The one thing cut or ruled on a card besides its name. */
export type Touch = 'moon' | 'bars' | 'rays' | 'foot' | 'edge' | 'slant' | 'frame' | 'rings' | 'hills';

/** What goes with the cut of each face. */
const TOUCHES: Record<NameFace, readonly Touch[]> = {
  poster: ['bars', 'slant', 'edge'],
  fat: ['moon', 'rays', 'foot'],
  italic: ['foot', 'moon', 'frame'],
  geometric: ['moon', 'slant', 'rings'],
  curvy: ['rings', 'hills', 'moon'],
  typed: ['edge', 'foot', 'bars'],
  round: ['hills', 'moon', 'rays'],
  stone: ['frame', 'rays', 'foot'],
};
const FACES = Object.keys(TOUCHES) as NameFace[];
const COLOURS = Object.keys(COLOURWAYS) as Colourway[];

/**
 * What a tag leans towards. The first of these that any tag answers to has it, so
 * a horror that is also a drama is a horror; "drama" by itself says nothing.
 */
const MOODS: readonly { tag: RegExp; faces: readonly NameFace[]; colours: readonly Colourway[] }[] = [
  { tag: /horror|ghost|slasher/, faces: ['poster', 'stone', 'typed'], colours: ['night', 'crimson', 'oxblood', 'bone'] },
  { tag: /animat|famil|child|kids|cartoon/, faces: ['round', 'curvy', 'fat'], colours: ['jade', 'tomato', 'mustard', 'cobalt', 'blush'] },
  { tag: /document|biograph|biopic|histor|\bwar\b/, faces: ['typed', 'geometric', 'stone'], colours: ['bone', 'bottle', 'petrol', 'mustard'] },
  { tag: /\bsci|space|\bsf\b/, faces: ['geometric', 'poster', 'stone'], colours: ['cobalt', 'petrol', 'night', 'jade', 'tomato'] },
  { tag: /thrill|crime|myster|noir|heist|\bspy|\baction|western/, faces: ['poster', 'typed', 'geometric'], colours: ['tomato', 'petrol', 'bone', 'crimson', 'night'] },
  { tag: /roman|\blove/, faces: ['italic', 'curvy', 'fat'], colours: ['blush', 'plum', 'crimson', 'oxblood', 'cobalt'] },
  { tag: /comed|funny|music/, faces: ['fat', 'round', 'curvy'], colours: ['mustard', 'jade', 'tomato', 'blush', 'bottle'] },
];

/** How a card is lettered and coloured. */
export interface Look extends Paint {
  face: NameFace;
  touch: Touch;
  colourway: Colourway;
  /** For whatever is cut by hand, so that no two are cut the same. */
  seed: number;
  /** The lighter of its two main colours: what its name is in when there is no card behind it. */
  glow: string;
}

/** A small number of its own for anything drawn more than once, always the same for the same text. */
export function seedOf(text: string): number {
  let hash = 2166136261;
  for (let at = 0; at < text.length; at += 1) hash = Math.imul(hash ^ text.charCodeAt(at), 16777619);
  return (hash >>> 0) / 4294967296;
}

const rgb = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const mix = (from: string, to: string, share: number) => {
  const other = rgb(to);
  return `#${rgb(from).map((one, at) => Math.round(one + (other[at] - one) * share).toString(16).padStart(2, '0')).join('')}`;
};
/** WCAG lightness, 0 to 1. */
export function lightness(hex: string): number {
  const [r, g, b] = rgb(hex).map((one) => (one / 255 <= 0.04045 ? one / 3294.6 : ((one / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** How far apart two papers look; under `NEAR` they would be taken for one card. */
const apart = (a: string, b: string) => Math.hypot(...rgb(a).map((one, at) => one - rgb(b)[at]));
const NEAR = 40;

/** With the lights down on it: its darker colour nearly out (how much of it is `left`), and the lighter one left on the lettering. */
function unlit({ ground, ink, accent }: Paint, left: number): Paint {
  const [dark, light] = lightness(ground) < lightness(ink) ? [ground, ink] : [ink, ground];
  const paper = mix(mix(dark, '#000000', 0.42), light, left);
  return { ground: paper, shade: mix(paper, light, 0.06), ink: mix(light, dark, 0.05), accent: mix(accent, paper, 0.45) };
}

/**
 * How one thing is presented: the same every time, on either tab and wherever it
 * stands, because it comes from the thing alone. Only when the card above is
 * already that colour is it printed in reverse.
 */
export function lookOf(item: Pick<ItemView, 'id' | 'tags'>, above?: Look, lit = true): Look {
  const tags = (item.tags ?? []).join(' , ').toLowerCase();
  const mood = MOODS.find(({ tag }) => tag.test(tags));
  const one = <T,>(of: readonly T[], what: string) => of[Math.floor(seedOf(`${item.id} ${what}`) * of.length)];
  const face = one(mood?.faces ?? FACES, 'slate');
  const colourway = one(mood?.colours ?? COLOURS, 'pigment');
  const [usual, reversed] = COLOURWAYS[colourway];
  const [first, second] = lit ? [usual, reversed] : [unlit(usual, 0.06), unlit(usual, 0.125)];
  const paint = above && apart(first.ground, above.ground) < NEAR && apart(second.ground, above.ground) > apart(first.ground, above.ground) ? second : first;
  const glow = lightness(paint.ground) > lightness(paint.ink) ? paint.ground : paint.ink;
  return { ...paint, face, colourway, touch: one(TOUCHES[face], 'touch'), seed: seedOf(item.id), glow };
}
