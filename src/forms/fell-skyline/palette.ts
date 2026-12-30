/** One light for everything: an evening sun low on the left, and the day's haze lying in the valleys. */
export const sky = {
  top: '#86A9B5',
  high: '#B9CBC6',
  low: '#E9DDBF',
  horizon: '#F6E3B8',
  sun: '#FFF4D6',
  glow: '#FFE2A0',
  cloud: '#FBF1DA',
  cloudShade: '#C9C9BC',
} as const;

export const land = {
  /** The haze that lies at the foot of every ridge, and over the plain. */
  mist: '#E3E6DA',
  mistClear: '#E3E6DA00',
  ink: '#101C1D',
  /** Sun on a top that has been reached: bright along the ridge, warmer as it fades down the flank. */
  light: '#FFE2A0',
  lightDeep: '#F3C469',
  stone: '#2A2622',
  stoneLit: '#EBD9B4',
  pole: '#161D1E',
  /** The flag on a top that is on the list: the red of a mountain-rescue jacket. */
  pennant: '#D4472B',
  pennantShade: '#A42F1B',
  beam: '#FFE9AE',
  beamClear: '#FFE9AE00',
  ring: '#101C1D',
} as const;

/** The log book and the card: laid paper, a soft pencil, and the publisher's two inks. */
export const paper = {
  sheet: '#F3ECDA',
  sheetDeep: '#E9DFC6',
  edge: '#CFC3A4',
  rule: '#D9CEB1',
  ink: '#1C2526',
  soft: '#5E5F55',
  faint: '#8D8A78',
  pencil: '#4A4A46',
  red: '#B93A22',
  redSoft: '#B93A2222',
  gold: '#C98A1E',
  goldWash: '#F3CE7A',
  slate: '#3D5560',
  slateSoft: '#3D556018',
  cloth: '#27413F',
  clothDeep: '#1B2F2E',
  clothInk: '#EFE3C2',
  shadow: 'rgba(12,22,24,0.28)',
} as const;
