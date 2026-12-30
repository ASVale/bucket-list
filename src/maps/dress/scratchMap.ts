import { DMMono_500Medium } from '@expo-google-fonts/dm-mono/500Medium';
import { SofiaSansCondensed_600SemiBold } from '@expo-google-fonts/sofia-sans-condensed/600SemiBold';

import { font } from '@/theme/fonts';

import { capital, plural } from './words';
import type { MapDress } from './types';

/**
 * The scratch-off poster of the world that hangs in the hall. Navy card, the
 * land under gold leaf until you have been; then a coin takes the leaf off and
 * the country is the colour it was printed underneath. Holiday prints are
 * stuck on round the edge of wherever they were taken.
 */
export const GOLD = {
  /** The leaf, flat. */
  leaf: '#CDA94A',
  /** Leaf that has been breathed on and polished: the shortlist. */
  bright: '#F3E2A6',
  dark: '#8E6B1E',
  /** Lettering printed on the card in gold ink. */
  ink: '#E8CF86',
} as const;

export const scratchMap: MapDress = {
  id: 'scratch-map',
  statusBar: 'light',
  backdrop: '#141F3B',
  sheet: {
    sea: '#1B2B4F',
    seaDeep: '#0D1529',
    land: GOLD.leaf,
    // Printed, never leafed: there is nothing there to scratch for.
    landOther: '#55627F',
    coast: '#0E1730',
    coastWidth: 0.9,
    border: '#14213D',
    graticule: 'rgba(232,207,134,0.13)',
    // Shallow water printed a shade lighter round every coast.
    waterlines: [
      { width: 7, color: '#213359' },
      { width: 3.2, color: '#2A3F6B' },
    ],
    done: '#F0643C',
    todo: GOLD.bright,
    next: '#FFF6D6',
    nextStripe: '#E23E7B',
    selected: '#FFFFFF',
    pattern: 'none',
    patternInk: '#1B2B4F',
    neatline: 'rgba(232,207,134,0.75)',
    foil: {
      colors: ['#B8902F', '#F6E3A1', '#C9A341', '#FFF3C4', '#C39A35', '#F1D98A', '#A9822A', '#E9CF83', '#B8902F'],
      band: 300,
    },
    // The inks under the leaf. None of them is gold, or anything like it.
    donePalette: ['#F0643C', '#3B8FE0', '#E23E7B', '#2FB5A0', '#9A78E8', '#7CC65A', '#F28FB5'],
    shortlist: { fill: GOLD.bright, edge: '#FFFFFF' },
    flecks: '#E9CF83',
    names: { ink: '#4A3608', done: '#10182E' },
    seaInk: '#8FA3D1',
    pinName: { ink: '#F6EBC4', halo: '#101A33', drop: 19, upper: true },
  },
  globe: { rim: '#E8CF86', glow: '#F6E3A1', glowStrength: 0.4, shade: 0.6, gloss: 0.28 },
  town: {
    ground: '#1B2B4F',
    grid: '#22355F',
    gridBold: '#2C4273',
    river: '#2A3F6B',
    riverEdge: '#7FA2DE',
    riverLabel: '#B9C3D9',
    district: '#B9C3D9',
  },
  pin: 'stud',
  cluster: { fill: '#16223F', ink: '#F3E2A6', edge: '#CDA94A', shape: 'round', small: true },
  chrome: {
    ink: '#F4ECD2',
    soft: '#A9B4CE',
    card: '#14213D',
    edge: 'rgba(232,207,134,0.45)',
    accent: '#E8CF86',
    accentInk: '#14213D',
    done: '#F0643C',
    todo: '#E8CF86',
    next: '#FFE14D',
    onBackdrop: '#F1DC9A',
    radius: 4,
  },
  type: {
    title: font.jost.bold,
    titleSize: 17,
    titleUpper: true,
    titleSpacing: 3.4,
    label: font.jost.medium,
    strong: font.jost.semibold,
    mono: font.dmMono.medium,
    hand: font.caveat.bold,
    lettering: SofiaSansCondensed_600SemiBold,
    count: DMMono_500Medium,
  },
  cartouche: 'plate',
  card: 'flap',
  words: (wording, kind) => ({
    subtitle: () => (kind === 'regions' ? 'Leaf on, not yet. Leaf off, been.' : `Where the ${plural(wording.noun)} are`),
    progress: (done, total) => `${done} of ${total} ${wording.done}`,
    done: capital(wording.done),
    todo: capital(wording.todo),
    next: 'Next',
    all: 'All',
    pick: 'Toss the coin',
    picked: 'The coin says',
    again: 'Toss again',
    makeNext: 'Make it next',
    nothingLeft: `Every ${wording.noun} ${wording.done}. The coin can retire.`,
    loading: 'Unrolling the poster',
  }),
};
