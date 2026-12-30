import { Fraunces_600SemiBold_Italic } from '@expo-google-fonts/fraunces/600SemiBold_Italic';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';

import { font } from '@/theme/fonts';

import type { MapDress } from './types';

/**
 * Wild swims: a depth chart on pale lab paper. The sea is banded like
 * soundings, the land is left as blank paper, and each water is a drop of its
 * own colour.
 */
export const waterVials: MapDress = {
  id: 'water-vials',
  statusBar: 'dark',
  backdrop: '#E9F2EF',
  sheet: {
    sea: '#C4DCDB',
    seaDeep: '#9FC2C4',
    land: '#F8FBF8',
    landOther: '#EEF5F2',
    coast: '#476A71',
    coastWidth: 0.9,
    border: '#A9C2BF',
    borderDash: [2, 3],
    graticule: '#B3CFCE',
    // Shallow water is pale, as on a chart.
    waterlines: [
      { width: 22, color: '#CDE2E0' },
      { width: 13, color: '#D7E9E6' },
      { width: 6, color: '#E3F0ED' },
    ],
    done: '#177E89',
    todo: '#B7CDCB',
    next: '#D9A441',
    nextStripe: '#F8FBF8',
    selected: '#173B44',
    pattern: 'graph',
    patternInk: 'rgba(92,140,140,0.2)',
    neatline: '#476A71',
  },
  globe: { rim: '#8FD3D6', glow: '#5CC8D2', glowStrength: 0.3, shade: 0.42, gloss: 0.3 },
  town: {
    ground: '#F1F7F4',
    grid: '#DCE9E5',
    gridBold: '#C6DAD6',
    river: '#A9D3D8',
    riverEdge: '#4F97A2',
    riverLabel: '#1F6470',
    district: '#476A71',
  },
  pin: 'droplet',
  cluster: { fill: '#F8FBF8', ink: '#173B44', edge: '#476A71', shape: 'round' },
  chrome: {
    ink: '#173B44',
    soft: '#476A71',
    card: '#FCFBF5',
    edge: '#C3D6D2',
    accent: '#177E89',
    accentInk: '#FFFFFF',
    done: '#177E89',
    todo: '#476A71',
    next: '#8A6420',
    onBackdrop: '#173B44',
    radius: 14,
  },
  type: {
    title: font.fraunces.semiboldItalic,
    titleSize: 25,
    label: font.inter.medium,
    strong: font.inter.semibold,
    mono: font.mono.regular,
    lettering: Fraunces_600SemiBold_Italic,
    count: JetBrainsMono_700Bold,
  },
  cartouche: 'label',
  card: 'tag',
  words: (wording) => ({
    subtitle: () => 'Chart of waters, with soundings',
    progress: (done, total) => `${done} of ${total} ${wording.done}`,
    done: 'Swum',
    todo: 'Still dry',
    next: 'Next dip',
    all: 'All',
    pick: 'Pick my next swim',
    picked: 'Your next dip',
    again: 'Dip again',
    makeNext: 'Make it my next dip',
    nothingLeft: `Every ${wording.noun} ${wording.done}. Towel off.`,
    loading: 'Unrolling the chart',
  }),
};
