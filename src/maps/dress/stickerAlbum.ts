import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { Outfit_800ExtraBold } from '@expo-google-fonts/outfit/800ExtraBold';

import { font } from '@/theme/fonts';

import type { MapDress } from './types';

/**
 * Football grounds: the map page of the sticker album. Cream paper with its
 * printed dot grid, the country die-cut and stuck on, a sticker for every ground.
 */
export const stickerAlbum: MapDress = {
  id: 'sticker-album',
  statusBar: 'dark',
  backdrop: '#EFEBDD',
  sheet: {
    sea: '#EFEBDD',
    seaDeep: '#DDD6C1',
    land: '#FFFFFF',
    landOther: '#F7F4EA',
    coast: '#1B1B1B',
    coastWidth: 1.1,
    border: '#B5AE9A',
    borderDash: [3, 3],
    graticule: '#E0DAC6',
    waterlines: [{ width: 7, color: '#E6E0CD' }],
    landShadow: 'rgba(40,30,10,0.22)',
    done: '#1D4ED8',
    todo: '#C9C2AE',
    next: '#FFD25E',
    nextStripe: '#1D2B53',
    selected: '#1D2B53',
    pattern: 'dots',
    patternInk: 'rgba(0,0,0,0.075)',
    neatline: '#1D2B53',
  },
  globe: { rim: '#22B8CF', glow: '#22B8CF', glowStrength: 0.25, shade: 0.35, gloss: 0.18 },
  town: {
    ground: '#EFEBDD',
    grid: '#E3DDC9',
    gridBold: '#D3CCB6',
    river: '#BFE6EE',
    riverEdge: '#22A4BA',
    riverLabel: '#157A8C',
    district: '#68614D',
  },
  pin: 'shield',
  cluster: { fill: '#1D2B53', ink: '#F3F0E6', edge: '#FFFFFF', shape: 'square' },
  chrome: {
    ink: '#1B1B1B',
    soft: '#68614D',
    card: '#FFFFFF',
    edge: '#C9C2AE',
    accent: '#1D4ED8',
    accentInk: '#FFFFFF',
    done: '#1D4ED8',
    todo: '#857D66',
    next: '#B8860B',
    onBackdrop: '#1B1B1B',
    radius: 6,
  },
  type: {
    title: font.outfit.extrabold,
    titleSize: 24,
    titleSpacing: -0.4,
    label: font.outfit.medium,
    strong: font.barlow.bold,
    mono: font.mono.medium,
    lettering: Outfit_800ExtraBold,
    count: BarlowCondensed_700Bold,
  },
  cartouche: 'sticker',
  card: 'sticker',
  words: (wording, kind) => ({
    subtitle: (title) => (kind === 'pins' ? `${title} · the map page` : `${title} · the world page`),
    progress: (done, total) => `${done} of ${total} got`,
    done: 'Got',
    todo: 'Need',
    next: 'Next',
    all: 'All',
    pick: 'Open a packet',
    picked: 'Fresh from the packet',
    again: 'Another packet',
    makeNext: 'Make it my next away day',
    nothingLeft: `Album complete. Every ${wording.noun} got.`,
    loading: 'Turning to the map page',
  }),
};
