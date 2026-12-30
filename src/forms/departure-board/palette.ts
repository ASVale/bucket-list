/** The board's colours (see .ai/design-system.md, "Departure board"). */
export const colour = {
  board: '#0B0B0C',
  /** The recess the flaps sit in. */
  slot: '#040405',
  rail: '#17171A',
  flapTop: '#2B2B31',
  flapTopLow: '#232328',
  flapBottom: '#1E1E22',
  flapBottomLow: '#17171A',
  white: '#F2F2F2',
  grey: '#8E8E93',
  yellow: '#FFCC00',
  yellowLight: '#FFD83D',
  yellowDeep: '#F0B800',
  landed: '#6EE7A0',
  someday: '#FFB84D',
  ink: '#0B0B0C',
} as const;

interface TonePaint {
  ink: string;
  /** Top flap gradient, then bottom flap gradient. */
  tile: [string, string, string, string];
  /** The split and the hinge pins. */
  line: string;
}

const dark: TonePaint['tile'] = [
  colour.flapTop,
  colour.flapTopLow,
  colour.flapBottom,
  colour.flapBottomLow,
];

/** How a strip of flaps is printed. Order matters: the index is the tone's row in the flap atlas. */
export const TONES = ['white', 'someday', 'landed', 'next'] as const;
export type Tone = (typeof TONES)[number];

export const tonePaint: Record<Tone, TonePaint> = {
  white: { ink: colour.white, tile: dark, line: colour.slot },
  someday: { ink: colour.someday, tile: dark, line: colour.slot },
  landed: { ink: colour.landed, tile: dark, line: colour.slot },
  next: {
    ink: colour.ink,
    line: '#9A7700',
    tile: [colour.yellowLight, colour.yellow, colour.yellow, colour.yellowDeep],
  },
};
