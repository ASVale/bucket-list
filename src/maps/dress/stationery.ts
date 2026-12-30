import { Fraunces_600SemiBold_Italic } from '@expo-google-fonts/fraunces/600SemiBold_Italic';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';

import { font } from '@/theme/fonts';
import { colors } from '@/ui/tokens';

import { capital, plural } from './words';
import type { MapDress } from './types';

/**
 * Every other list: a map inked by hand on index-card paper. Pen coastline
 * with water lines drawn round it, pencil borders, a highlighter for what is
 * next, and a green tick-coloured wash where you have been.
 */
export const stationery: MapDress = {
  id: 'stationery',
  statusBar: 'dark',
  backdrop: colors.paper,
  sheet: {
    sea: colors.paper,
    seaDeep: '#DAD5C8',
    land: colors.card,
    landOther: '#FAF7F0',
    coast: colors.ink,
    coastWidth: 1.1,
    border: colors.faint,
    borderDash: [3, 2.5],
    graticule: colors.rule,
    // Pen-drawn water lines: ink, then paper over most of it, three times.
    waterlines: [
      { width: 14, color: '#C9CED0' },
      { width: 13, color: colors.paper },
      { width: 8.5, color: '#B5BCBF' },
      { width: 7.4, color: colors.paper },
      { width: 4, color: '#9AA3A7' },
      { width: 2.8, color: colors.paper },
    ],
    done: colors.tickGreen,
    todo: '#D9D4C7',
    next: colors.highlighter,
    nextStripe: colors.ink,
    selected: colors.margin,
    pattern: 'none',
    patternInk: colors.rule,
    neatline: colors.ink,
  },
  globe: { rim: '#C9CED0', glow: '#8FD1B0', glowStrength: 0.22, shade: 0.38, gloss: 0.2 },
  town: {
    ground: colors.paper,
    grid: '#E9E5DB',
    gridBold: colors.rule,
    river: '#CFDDE8',
    riverEdge: '#6F8FAE',
    riverLabel: '#3F5F80',
    district: colors.pencil,
  },
  pin: 'badge',
  cluster: { fill: colors.card, ink: colors.ink, edge: colors.ink, shape: 'round' },
  chrome: {
    ink: colors.ink,
    soft: colors.pencil,
    card: colors.card,
    edge: colors.rule,
    accent: colors.ink,
    accentInk: colors.card,
    done: colors.tickGreen,
    todo: colors.pencil,
    next: '#8A6D00',
    onBackdrop: colors.ink,
    radius: 12,
  },
  type: {
    title: font.inter.bold,
    titleSize: 21,
    label: font.inter.medium,
    strong: font.inter.semibold,
    mono: font.mono.regular,
    hand: font.caveat.bold,
    lettering: Fraunces_600SemiBold_Italic,
    count: JetBrainsMono_700Bold,
  },
  cartouche: 'card',
  card: 'index',
  words: (wording, kind) => ({
    subtitle: () => (kind === 'regions' ? 'The world, coloured in' : `Where the ${plural(wording.noun)} are`),
    progress: (done, total) => `${done} of ${total} ${wording.done}`,
    done: capital(wording.done),
    todo: capital(wording.todo),
    next: 'Next',
    all: 'All',
    pick: 'Pick for me',
    picked: 'How about',
    again: 'Pick again',
    makeNext: 'Make it next',
    nothingLeft: `Every ${wording.noun} ${wording.done}. Nothing left to pick.`,
    loading: 'Inking the map',
  }),
};
