import { SpaceMono_700Bold } from '@expo-google-fonts/space-mono/700Bold';

import { font } from '@/theme/fonts';

import type { MapDress } from './types';

/**
 * Countries: the route map above the departure board. Black board, grey flap
 * land, the yellow of airport signage, and landed green wherever you have been.
 */
export const departureBoard: MapDress = {
  id: 'departure-board',
  statusBar: 'light',
  backdrop: '#0B0B0C',
  sheet: {
    sea: '#101013',
    seaDeep: '#040405',
    land: '#2B2B31',
    landOther: '#1E1E22',
    coast: '#4B4B55',
    coastWidth: 0.7,
    border: '#0B0B0C',
    graticule: '#232328',
    waterlines: [],
    done: '#6EE7A0',
    todo: '#FFB84D',
    next: '#FFCC00',
    nextStripe: '#0B0B0C',
    selected: '#F2F2F2',
    pattern: 'dots',
    patternInk: '#1A1A1E',
    neatline: '#FFCC00',
  },
  globe: { rim: '#6EE7A0', glow: '#6EE7A0', glowStrength: 0.55, shade: 0.72, gloss: 0.06 },
  town: {
    ground: '#101013',
    grid: '#1A1A1E',
    gridBold: '#26262C',
    river: '#1E2A33',
    riverEdge: '#7FD6FF',
    riverLabel: '#7FD6FF',
    district: '#8E8E93',
  },
  pin: 'tile',
  cluster: { fill: '#FFCC00', ink: '#0B0B0C', edge: '#0B0B0C', shape: 'square' },
  chrome: {
    ink: '#F2F2F2',
    soft: '#A3A3A8',
    card: '#17171A',
    edge: '#34343B',
    accent: '#FFCC00',
    accentInk: '#0B0B0C',
    done: '#6EE7A0',
    todo: '#FFB84D',
    next: '#FFCC00',
    onBackdrop: '#F2F2F2',
    radius: 6,
  },
  type: {
    title: font.inter.semibold,
    titleSize: 19,
    label: font.inter.medium,
    strong: font.spaceMono.bold,
    mono: font.mono.regular,
    lettering: SpaceMono_700Bold,
    count: SpaceMono_700Bold,
  },
  cartouche: 'sign',
  card: 'flap',
  words: (wording, kind) => ({
    subtitle: (title) => (kind === 'regions' ? `${title} · the world` : `${title} · route map`),
    progress: (done, total) => `${done} of ${total} landed`,
    done: 'Landed',
    todo: 'Someday',
    next: 'Next up',
    all: 'All',
    pick: kind === 'regions' ? 'Spin the globe' : 'Spin the board',
    picked: 'Now boarding',
    again: 'Spin again',
    makeNext: 'Make it next up',
    nothingLeft: `Every ${wording.noun} landed. Nowhere left to send you.`,
    loading: 'Unfolding the route map',
  }),
};
