import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';

import { font } from '@/theme/fonts';

import { capital } from './words';
import type { MapDress } from './types';

/**
 * Pubs: the old map on the wall of the saloon bar. Cream card gone a little
 * brown, the river in the green of a pump clip, a brass plate for a title and
 * a beer mat wherever there is a pub.
 */
export const beerMats: MapDress = {
  id: 'beer-mats',
  statusBar: 'light',
  backdrop: '#5A3A22',
  sheet: {
    sea: '#DCCB9F',
    seaDeep: '#B9A473',
    land: '#F6E9C9',
    landOther: '#EBDDB9',
    coast: '#5A3A22',
    coastWidth: 1,
    border: '#B59B6A',
    borderDash: [4, 3],
    graticule: '#CDBB8C',
    waterlines: [
      { width: 13, color: '#D2C092' },
      { width: 11.6, color: '#DCCB9F' },
      { width: 7.5, color: '#C7B383' },
      { width: 6.1, color: '#DCCB9F' },
      { width: 3, color: '#B9A473' },
    ],
    done: '#A3162A',
    todo: '#D9C7A3',
    next: '#E0A21A',
    nextStripe: '#5A3A22',
    selected: '#0B4F3C',
    pattern: 'wood',
    patternInk: 'rgba(0,0,0,0.16)',
    neatline: '#5A3A22',
  },
  globe: { rim: '#E7C873', glow: '#F7C24A', glowStrength: 0.3, shade: 0.5, gloss: 0.22 },
  town: {
    ground: '#F3E5C2',
    grid: '#E6D5AC',
    gridBold: '#D6C294',
    river: '#1F5F4A',
    riverEdge: '#0B4F3C',
    riverLabel: '#F6E9C9',
    district: '#7A6238',
  },
  pin: 'mat',
  cluster: { fill: '#F6E9C9', ink: '#3A2A0B', edge: '#5A3A22', shape: 'round' },
  chrome: {
    ink: '#2A1A10',
    soft: '#6E5632',
    card: '#F6E9C9',
    edge: '#B59B6A',
    accent: '#1F5F4A',
    accentInk: '#F6E9C9',
    done: '#A3162A',
    todo: '#7A6238',
    next: '#8A5A00',
    onBackdrop: '#F6E9C9',
    radius: 10,
  },
  type: {
    title: font.barlow.bold,
    titleSize: 23,
    titleUpper: true,
    titleSpacing: 1.2,
    label: font.barlow.semibold,
    strong: font.barlow.bold,
    mono: font.mono.regular,
    hand: font.caveat.bold,
    lettering: BarlowCondensed_600SemiBold,
    count: BarlowCondensed_700Bold,
  },
  cartouche: 'plate',
  card: 'mat',
  words: (wording) => ({
    subtitle: () => 'As found on foot',
    progress: (done, total) => `${done} of ${total} ${wording.done}`,
    done: capital(wording.done),
    todo: capital(wording.todo),
    next: 'Next round',
    all: 'All',
    pick: 'Whose round? Pick for me',
    picked: 'Next round is at',
    again: 'Another round',
    makeNext: 'Make it the next round',
    nothingLeft: `Every ${wording.noun} ${wording.done}. Same again?`,
    loading: 'Wiping down the bar',
  }),
};
