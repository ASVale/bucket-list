/** The workshop's colours: hardboard, enamel, brass, masking tape. */
export const C = {
  board: '#C39A63',
  boardLight: '#D2AC76',
  boardDark: '#A47B48',
  hole: '#3B2815',
  /** What the outlines were painted with. */
  shadow: '#2A2019',
  /** The line round each outline, and the stencilled room names. */
  line: '#FBF3DF',

  enamel: '#21513F',
  enamelLight: '#2F6A54',
  enamelDark: '#153A2D',
  cream: '#F6EDD5',
  amberInk: '#F2C869',

  tape: '#F1E6C4',
  tapeDark: '#E3D3A4',
  ink: '#2B2118',
  inkSoft: '#4A3A1C',
  tick: '#11503A',

  red: '#C93226',
  redLight: '#DE5142',
  redDark: '#7E1810',
  amber: '#F3A72E',
  manila: '#EAD8A6',
  hazard: '#F6C915',
  black: '#1B1B1B',

  brass: '#D9AF45',
  brassInk: '#35260A',
  bench: '#6B4526',
} as const;

/** The colours tool handles come in. Which one a job gets never changes. */
export const ACCENTS = ['#CB3528', '#E3A31E', '#2C6E9E', '#2F7F5C'] as const;
