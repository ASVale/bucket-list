/**
 * The print shop's shelf. Every avatar is printed from these tins and nothing
 * else, which is what makes thirty-two drawings one set. A drawing never
 * writes a hex value: it asks for `c.rust`, so that a locked avatar can be
 * handed the same tin for every colour and come out as a bare, uninked block.
 */
export const inks = {
  /** The key plate: a warm black. Eyes, noses, outlines of small things. */
  ink: '#26211C',
  /** Bare label paper showing through: whites, bibs, highlights. */
  cut: '#FBF4E2',
  rust: '#C9552B',
  red: '#D6402F',
  coral: '#EF7F64',
  pink: '#F3B3AE',
  plum: '#7E3557',
  mustard: '#E3A72B',
  yellow: '#FFD94A',
  sand: '#DDBB8C',
  brown: '#7B4F2F',
  umber: '#4E3323',
  olive: '#7B8B3E',
  green: '#2F7D5B',
  teal: '#2B8A8A',
  sky: '#9CCBE0',
  blue: '#2F5D9B',
  navy: '#1F3157',
  grey: '#8D949B',
  slate: '#4C5661',
} as const;

export type InkName = keyof typeof inks;

/** What a drawing is given: the tins, plus the colour of its own roundel. */
export type Inks = Record<InkName | 'paper', string>;

/** Coloured sugar paper the roundels are punched from. */
export const papers = {
  butter: '#F4D37C',
  cream: '#F3E7CB',
  blush: '#F4C6BC',
  rose: '#E8A9A4',
  peach: '#F5B78A',
  sage: '#BCD3AE',
  duckEgg: '#BADBD3',
  ice: '#CFE5EC',
  sky: '#A6CDE3',
  lilac: '#CEC2E2',
  mustard: '#E9B84A',
  brick: '#B9352F',
  claret: '#75243A',
  moss: '#3F6B4A',
  pitch: '#69A56B',
  pool: '#7CCBC4',
  sea: '#3C8E96',
  night: '#1E2A44',
  dusk: '#33294A',
  earth: '#4B3628',
} as const;

export function inked(paper: string): Inks {
  return { ...inks, paper };
}

/** An uninked block: lino grey, the raised shape a shade darker. */
export const block = {
  ground: '#DED8CA',
  raised: '#C6BEAB',
  light: '#F2EEE4',
  shade: '#A69D88',
} as const;

const names = [...Object.keys(inks), 'paper'] as (InkName | 'paper')[];

/** Every tin holding the same colour: whatever is drawn comes out as one shape. */
export function uninked(tone: string): Inks {
  return Object.fromEntries(names.map((name) => [name, tone])) as Inks;
}
