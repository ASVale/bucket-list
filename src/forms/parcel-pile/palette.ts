/** The cupboard, brown paper, and the eight rolls of wrapping paper kept in it. */
export const C = {
  wall: '#46635A',
  wallDeep: '#2B4039',
  groove: '#22352F',
  chalk: '#F6EEDB',
  chalkSoft: '#C9D6CB',
  oak: '#B98650',
  oakLight: '#E3B981',
  oakDark: '#6E4724',
  kraft: '#C69A62',
  kraftLight: '#DDB982',
  kraftDark: '#8D6635',
  /** Felt-tip and pencil on brown paper. */
  marker: '#2A1807',
  pencil: '#4E331A',
  manila: '#EFDDAF',
  manilaDark: '#D2B777',
  gum: '#F8F0DC',
  red: '#B3261E',
  string: '#EFE3C4',
  stringDark: '#8A744A',
  shadow: '#13201B',
} as const;

export type Pattern = 'dots' | 'stars' | 'tartan' | 'stripes' | 'sprigs' | 'gingham' | 'scallops' | 'robins';

export interface WrappingPaper {
  pattern: Pattern;
  /** The colour it is printed on, and that colour in the shade. */
  ground: string;
  deep: string;
  /** Printed on it, one plate each. */
  inks: readonly [string, string, string];
  /** Satin: lit, itself, in the fold. */
  ribbon: readonly [string, string, string];
}

/** The first four are the ones Alex saw drawn: dots, tartan, stars and stripes. */
export const PAPERS: readonly WrappingPaper[] = [
  { pattern: 'dots', ground: '#86A98D', deep: '#4F6F58', inks: ['#FBF5E4', '#F2AF97', '#FBF5E4'], ribbon: ['#FFFFFF', '#F1E8D2', '#B9AA88'] },
  { pattern: 'tartan', ground: '#A4262C', deep: '#5E1115', inks: ['#1E2C2A', '#F6E3B4', '#E8B84A'], ribbon: ['#FFF8E6', '#EFDFBC', '#B39C6C'] },
  { pattern: 'stars', ground: '#22315C', deep: '#111A38', inks: ['#EFC765', '#F8F0DC', '#6E83BC'], ribbon: ['#FBE3A0', '#E2B44F', '#987020'] },
  { pattern: 'stripes', ground: '#E3A730', deep: '#9A6A10', inks: ['#FFF4DB', '#C4581F', '#FFF4DB'], ribbon: ['#5E78B8', '#2C3F78', '#152149'] },
  { pattern: 'sprigs', ground: '#F3E8D0', deep: '#B9A67E', inks: ['#3F6A4C', '#B4312B', '#87A57F'], ribbon: ['#DE5A4E', '#B22F28', '#6E1512'] },
  { pattern: 'scallops', ground: '#D9775F', deep: '#94422F', inks: ['#F9E4CF', '#B4513B', '#F2B8A2'], ribbon: ['#A9D0C8', '#5F9C92', '#2F625A'] },
  { pattern: 'gingham', ground: '#F5EEDF', deep: '#A9B7C6', inks: ['#5C86B4', '#5C86B4', '#2F5683'], ribbon: ['#F07F6C', '#D2503E', '#8A2A1D'] },
  { pattern: 'robins', ground: '#7A4B72', deep: '#472642', inks: ['#F3D9C8', '#E8A33C', '#F3D9C8'], ribbon: ['#FBE3A0', '#E2B44F', '#987020'] },
];
