import { ArchivoNarrow_500Medium } from '@expo-google-fonts/archivo-narrow/500Medium';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { BodoniModa_600SemiBold_Italic } from '@expo-google-fonts/bodoni-moda/600SemiBold_Italic';
import { Cinzel_700Bold } from '@expo-google-fonts/cinzel/700Bold';
import { CormorantGaramond_600SemiBold_Italic } from '@expo-google-fonts/cormorant-garamond/600SemiBold_Italic';
import { DMMono_500Medium } from '@expo-google-fonts/dm-mono/500Medium';
import { Fraunces_600SemiBold_Italic } from '@expo-google-fonts/fraunces/600SemiBold_Italic';
import { IMFellEnglish_400Regular_Italic } from '@expo-google-fonts/im-fell-english/400Regular_Italic';
import { IMFellEnglishSC_400Regular } from '@expo-google-fonts/im-fell-english-sc/400Regular';
import { Jost_700Bold } from '@expo-google-fonts/jost/700Bold';
import { LibreBaskerville_400Regular_Italic } from '@expo-google-fonts/libre-baskerville/400Regular_Italic';
import { LibreFranklin_500Medium_Italic } from '@expo-google-fonts/libre-franklin/500Medium_Italic';
import { ShareTechMono_400Regular } from '@expo-google-fonts/share-tech-mono/400Regular';
import { SofiaSansCondensed_700Bold } from '@expo-google-fonts/sofia-sans-condensed/700Bold';

import type { FontName } from '@/theme/fonts';

import { capital, plural } from './words';
import type { MapDress } from './types';

/**
 * The Map view of the lists whose own form is not a map: each is cut from the
 * same cloth as its form, the colours taken from that form's palette and the
 * lettering from its typefaces, so that going from the shelf of tapes to the
 * map of where they were watched does not feel like leaving the room.
 *
 * A dress here is given as a short bill of colours and faces; `tailor` works
 * out the rest (the waterlines round the coast, the pencil of the borders, the
 * town ground) from those, the same way for all of them.
 */
interface Cloth {
  id: MapDress['id'];
  /** Whether the surface round the sheet is dark. */
  dark: boolean;
  backdrop: string;
  sea: string;
  land: string;
  /** The pen: coast, lettering on the sheet. */
  pen: string;
  done: string;
  next: string;
  selected: string;
  /** Cards and controls laid over the map. */
  card: string;
  cardInk: string;
  cardSoft: string;
  accent: string;
  accentInk: string;
  /** Words set straight on the backdrop. */
  onBackdrop: string;
  pattern?: MapDress['sheet']['pattern'];
  patternInk?: string;
  /** Rivers on a town-scale map; the sea's colour where none is given. */
  water?: string;
  pin: MapDress['pin'];
  cluster: 'round' | 'square';
  cartouche: MapDress['cartouche'];
  cardKind: MapDress['card'];
  radius: number;
  type: {
    title: FontName;
    titleSize: number;
    titleUpper?: boolean;
    titleSpacing?: number;
    label: FontName;
    strong: FontName;
    mono: FontName;
    hand: FontName;
    lettering: number | string;
    count: number | string;
  };
  say: { world: string; pick: string; picked: string; again: string; loading: string };
}

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
/** One colour with some of another stirred in: 0 is all of the first, 1 all of the second. */
export function mix(first: string, second: string, share: number): string {
  const [a, b] = [channels(first), channels(second)];
  return `#${a.map((value, index) => Math.round(value + (b[index] - value) * share).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

function tailor(cloth: Cloth): MapDress {
  const { sea, land, pen } = cloth;
  // On a dark sea a dark pen would not show: what is drawn on the water is then
  // drawn in whichever is the lighter of the pen and the land.
  const light = (colour: string) => {
    const [r, g, b] = channels(colour);
    return (r * 0.299 + g * 0.587 + b * 0.114) / 255;
  };
  const darkSea = light(sea) < 0.42;
  const onWater = darkSea && light(land) > light(pen) ? land : pen;
  // Water lines drawn round the coast: thinned into the sea, three times, fainter each time out.
  const line = (share: number) => mix(sea, onWater, share);
  return {
    id: cloth.id,
    statusBar: cloth.dark ? 'light' : 'dark',
    backdrop: cloth.backdrop,
    sheet: {
      sea,
      seaDeep: mix(sea, cloth.dark ? '#000000' : pen, cloth.dark ? 0.35 : 0.14),
      land,
      landOther: mix(land, sea, 0.45),
      coast: pen,
      coastWidth: 1.1,
      border: mix(land, pen, 0.42),
      borderDash: [3, 2.5],
      graticule: line(0.13),
      waterlines: [
        { width: 14, color: line(0.1) },
        { width: 13, color: sea },
        { width: 8.5, color: line(0.18) },
        { width: 7.4, color: sea },
        { width: 4, color: line(0.3) },
        { width: 2.8, color: sea },
      ],
      landShadow: cloth.dark ? mix(sea, '#000000', 0.5) : undefined,
      done: cloth.done,
      todo: mix(land, pen, 0.14),
      next: cloth.next,
      nextStripe: pen,
      selected: cloth.selected,
      pattern: cloth.pattern ?? 'none',
      patternInk: cloth.patternInk ?? line(0.12),
      neatline: pen,
      seaInk: line(darkSea ? 0.78 : 0.5),
    },
    globe: {
      rim: mix(sea, '#FFFFFF', cloth.dark ? 0.28 : 0.5),
      glow: cloth.done,
      glowStrength: cloth.dark ? 0.4 : 0.22,
      shade: cloth.dark ? 0.5 : 0.38,
      gloss: cloth.dark ? 0.26 : 0.2,
    },
    town: {
      ground: land,
      grid: mix(land, pen, 0.07),
      gridBold: mix(land, pen, 0.16),
      river: cloth.water ?? sea,
      riverEdge: mix(cloth.water ?? sea, pen, 0.45),
      riverLabel: mix(cloth.water ?? sea, pen, 0.7),
      district: mix(land, pen, 0.55),
    },
    pin: cloth.pin,
    cluster: { fill: cloth.card, ink: cloth.cardInk, edge: cloth.cardInk, shape: cloth.cluster },
    chrome: {
      ink: cloth.cardInk,
      soft: cloth.cardSoft,
      card: cloth.card,
      edge: mix(cloth.card, cloth.cardInk, 0.2),
      accent: cloth.accent,
      accentInk: cloth.accentInk,
      done: cloth.done,
      todo: cloth.cardSoft,
      next: mix(cloth.next, cloth.cardInk, 0.55),
      onBackdrop: cloth.onBackdrop,
      radius: cloth.radius,
    },
    type: cloth.type,
    cartouche: cloth.cartouche,
    card: cloth.cardKind,
    words: (wording, kind) => ({
      subtitle: () => (kind === 'regions' ? cloth.say.world : `Where the ${plural(wording.noun)} are`),
      progress: (done, total) => `${done} of ${total} ${wording.done}`,
      done: capital(wording.done),
      todo: capital(wording.todo),
      next: 'Next',
      all: 'All',
      pick: cloth.say.pick,
      picked: cloth.say.picked,
      again: cloth.say.again,
      makeNext: 'Make it next',
      nothingLeft: `Every ${wording.noun} ${wording.done}. Nothing left to pick.`,
      loading: cloth.say.loading,
    }),
  };
}

/** Films: the map as a title card, gold on the black of the auditorium. */
export const endCredits = tailor({
  id: 'end-credits',
  dark: true,
  backdrop: '#0C0B09',
  sea: '#14110B',
  land: '#2B261B',
  pen: '#D9BF7A',
  done: '#F2C96B',
  next: '#F6F1E2',
  selected: '#F6F1E2',
  card: '#14110B',
  cardInk: '#F6F1E2',
  cardSoft: '#A39B86',
  accent: '#D9BF7A',
  accentInk: '#14110B',
  onBackdrop: '#F6F1E2',
  pin: 'stud',
  cluster: 'round',
  cartouche: 'plate',
  cardKind: 'flap',
  radius: 2,
  type: { title: 'Cinzel_700Bold', titleSize: 19, titleUpper: true, titleSpacing: 3, label: 'Cinzel_500Medium', strong: 'Cinzel_700Bold', mono: 'Cinzel_500Medium', hand: 'PinyonScript_400Regular', lettering: BodoniModa_600SemiBold_Italic, count: Cinzel_700Bold },
  say: { world: 'Filmed on location', pick: 'Tonight’s feature', picked: 'Now showing', again: 'Another reel', loading: 'Lowering the house lights' },
});

/** Recipes: the tiled wall behind the hob, with the map on an enamel plate. */
export const theHob = tailor({
  id: 'the-hob',
  dark: false,
  backdrop: '#DDE6D8',
  sea: '#DDE6D8',
  land: '#FBF8EE',
  pen: '#22302A',
  done: '#1F4D3C',
  next: '#FFE14D',
  selected: '#B3202A',
  card: '#FBF8EE',
  cardInk: '#22302A',
  cardSoft: '#46574D',
  accent: '#17191C',
  accentInk: '#F6F0E2',
  onBackdrop: '#22302A',
  pattern: 'graph',
  patternInk: '#B9C5B4',
  pin: 'badge',
  cluster: 'round',
  cartouche: 'label',
  cardKind: 'index',
  radius: 6,
  type: { title: 'Anton_400Regular', titleSize: 22, titleUpper: true, titleSpacing: 1, label: 'Jost_600SemiBold', strong: 'SofiaSansCondensed_700Bold', mono: 'SofiaSansCondensed_600SemiBold', hand: 'PatrickHand_400Regular', lettering: Fraunces_600SemiBold_Italic, count: SofiaSansCondensed_700Bold },
  say: { world: 'Where supper came from', pick: 'What’s for tea?', picked: 'Tonight', again: 'Something else', loading: 'Lighting the ring' },
});

/** Football grounds: the claret wall of the clubhouse, the country in cream and gold. */
export const scarfRail = tailor({
  id: 'scarf-rail',
  dark: true,
  backdrop: '#5E1020',
  sea: '#6F1425',
  land: '#F4ECD6',
  pen: '#211C17',
  done: '#164A34',
  next: '#F1D96E',
  selected: '#C9A441',
  card: '#F3EDDC',
  cardInk: '#211C17',
  cardSoft: '#5F564A',
  accent: '#C9A441',
  accentInk: '#211C17',
  onBackdrop: '#F4ECD6',
  pin: 'shield',
  cluster: 'round',
  cartouche: 'plate',
  cardKind: 'tag',
  radius: 4,
  type: { title: 'Anton_400Regular', titleSize: 22, titleUpper: true, titleSpacing: 1.2, label: 'BarlowCondensed_500Medium', strong: 'BarlowCondensed_700Bold', mono: 'JetBrainsMono_500Medium', hand: 'Caveat_700Bold', lettering: BarlowCondensed_600SemiBold, count: BarlowCondensed_700Bold },
  say: { world: 'Away days, the lot of them', pick: 'Next away day', picked: 'Get the coach to', again: 'Draw again', loading: 'Marking out the pitch' },
});

/** Books: the bedroom wall at lights-out, the map a page under the lamp. */
export const bedsideBooks = tailor({
  id: 'bedside-books',
  dark: true,
  backdrop: '#131F25',
  sea: '#1B2C34',
  land: '#F3E9D2',
  pen: '#2A2017',
  done: '#B3261E',
  next: '#FFD98C',
  selected: '#C99F47',
  card: '#F3E9D2',
  cardInk: '#2A2017',
  cardSoft: '#6A5A43',
  accent: '#C99F47',
  accentInk: '#2A2017',
  onBackdrop: '#F6EAD0',
  pin: 'badge',
  cluster: 'round',
  cartouche: 'card',
  cardKind: 'index',
  radius: 3,
  type: { title: 'PlayfairDisplay_700Bold', titleSize: 21, label: 'Jost_500Medium', strong: 'Jost_700Bold', mono: 'Jost_600SemiBold', hand: 'Caveat_700Bold', lettering: LibreBaskerville_400Regular_Italic, count: Jost_700Bold },
  say: { world: 'Where the stories are set', pick: 'Lucky dip', picked: 'Tonight’s chapter', again: 'Dip again', loading: 'Finding the page' },
});

/** Series: the dark cabinet under the telly, the map a hand-labelled tape. */
export const tapeShelf = tailor({
  id: 'tape-shelf',
  dark: true,
  backdrop: '#2A190E',
  sea: '#17181A',
  land: '#F3EDDB',
  pen: '#1C1E2A',
  done: '#1F6A45',
  next: '#F5EE4A',
  selected: '#FF7F1F',
  card: '#F3EDDB',
  cardInk: '#1C1E2A',
  cardSoft: '#6B675E',
  accent: '#FF7F1F',
  accentInk: '#17181A',
  onBackdrop: '#F3EDDB',
  pin: 'badge',
  cluster: 'square',
  cartouche: 'label',
  cardKind: 'sticker',
  radius: 3,
  type: { title: 'PermanentMarker_400Regular', titleSize: 20, label: 'ArchivoNarrow_500Medium', strong: 'ArchivoNarrow_700Bold', mono: 'ShareTechMono_400Regular', hand: 'Caveat_700Bold', lettering: ArchivoNarrow_500Medium, count: ShareTechMono_400Regular },
  say: { world: 'Recorded all over', pick: 'What’s on?', picked: 'Press play on', again: 'Fast forward', loading: 'Tracking' },
});

/** Gifts: brown paper and string against the green wall. */
export const parcelPile = tailor({
  id: 'parcel-pile',
  dark: true,
  backdrop: '#3F5B52',
  sea: '#46635A',
  land: '#DDB982',
  pen: '#2A1807',
  done: '#B3261E',
  next: '#EFDDAF',
  selected: '#F6EEDB',
  card: '#EFDDAF',
  cardInk: '#2A1807',
  cardSoft: '#4E331A',
  accent: '#B3261E',
  accentInk: '#F8F0DC',
  onBackdrop: '#F6EEDB',
  pin: 'badge',
  cluster: 'round',
  cartouche: 'label',
  cardKind: 'tag',
  radius: 3,
  type: { title: 'Fraunces_700Bold', titleSize: 21, label: 'BarlowCondensed_600SemiBold', strong: 'BarlowCondensed_700Bold', mono: 'BarlowCondensed_600SemiBold', hand: 'PatrickHand_400Regular', lettering: Fraunces_600SemiBold_Italic, count: BarlowCondensed_700Bold },
  say: { world: 'Where it all gets posted', pick: 'Whose turn?', picked: 'Wrap one for', again: 'Someone else', loading: 'Finding the end of the tape' },
});

/** National parks: the survey sheet itself, in its browns, with the red pencil for what is next. */
export const contourMap = tailor({
  id: 'contour-map',
  dark: false,
  backdrop: '#F4EBD6',
  sea: '#DDE8E1',
  land: '#F3E9CF',
  pen: '#3A2E1D',
  done: '#7B4F2A',
  next: '#BE3427',
  selected: '#27418C',
  card: '#F7F0DE',
  cardInk: '#3A2E1D',
  cardSoft: '#6E5F47',
  accent: '#3A2E1D',
  accentInk: '#F7F0DE',
  onBackdrop: '#3A2E1D',
  water: '#8DB9C4',
  pin: 'badge',
  cluster: 'round',
  cartouche: 'card',
  cardKind: 'index',
  radius: 2,
  type: { title: 'IMFellEnglishSC_400Regular', titleSize: 21, titleSpacing: 1.5, label: 'IMFellEnglish_400Regular', strong: 'IMFellEnglishSC_400Regular', mono: 'IMFellEnglish_400Regular', hand: 'ReenieBeanie_400Regular', lettering: IMFellEnglish_400Regular_Italic, count: IMFellEnglishSC_400Regular },
  say: { world: 'Surveyed on foot', pick: 'Where next?', picked: 'Pack a flask for', again: 'Unfold again', loading: 'Unfolding the sheet' },
});

/** The Lake District fells: the guidebook page under a clearing sky. */
export const fellSkyline = tailor({
  id: 'fell-skyline',
  dark: false,
  backdrop: '#86A9B5',
  sea: '#B9CBC6',
  land: '#F3ECDA',
  pen: '#1C2526',
  done: '#C98A1E',
  next: '#F3CE7A',
  selected: '#B93A22',
  card: '#F3ECDA',
  cardInk: '#1C2526',
  cardSoft: '#5E5F55',
  accent: '#27413F',
  accentInk: '#EFE3C2',
  onBackdrop: '#101C1D',
  water: '#9FBAC0',
  pin: 'badge',
  cluster: 'round',
  cartouche: 'card',
  cardKind: 'index',
  radius: 4,
  type: { title: 'DMSerifDisplay_400Regular', titleSize: 22, label: 'LibreFranklin_500Medium', strong: 'SofiaSansCondensed_700Bold', mono: 'DMMono_500Medium', hand: 'Caveat_700Bold', lettering: LibreFranklin_500Medium_Italic, count: DMMono_500Medium },
  say: { world: 'Tops, from above', pick: 'Which one tomorrow?', picked: 'Boots on for', again: 'Another top', loading: 'Waiting for the cloud to lift' },
});

/** Restaurants: the paper place mat on the dark table, sepia ink and a tomato-red pin. */
export const tableMap = tailor({
  id: 'table-map',
  dark: true,
  backdrop: '#4E372A',
  sea: '#AFD0D6',
  land: '#F4EAD3',
  pen: '#2E221B',
  done: '#2F5D4A',
  next: '#F3DF9E',
  selected: '#B5402B',
  card: '#FBF5E6',
  cardInk: '#2E221B',
  cardSoft: '#6B5A4B',
  accent: '#B5402B',
  accentInk: '#FFFDF7',
  onBackdrop: '#D9C3A5',
  water: '#AFD0D6',
  pin: 'badge',
  cluster: 'round',
  cartouche: 'card',
  cardKind: 'index',
  radius: 4,
  type: { title: 'DMSerifDisplay_400Regular', titleSize: 22, label: 'SofiaSansCondensed_500Medium', strong: 'SofiaSansCondensed_700Bold', mono: 'SofiaSansCondensed_600SemiBold', hand: 'ReenieBeanie_400Regular', lettering: CormorantGaramond_600SemiBold_Italic, count: SofiaSansCondensed_700Bold },
  say: { world: 'Tables near and far', pick: 'Where shall we eat?', picked: 'A table at', again: 'Somewhere else', loading: 'Laying the table' },
});

/**
 * The waters of the world: the stone chart of the form itself. Pale plaster
 * for land, grey stone for the floor of water nobody has been in, the deep
 * teal of the water under the chart for what is done, and a lifebuoy's red
 * for the next.
 */
export const waterMap = tailor({
  id: 'water-map',
  dark: false,
  backdrop: '#D8D5D2',
  sea: '#D4D0C5',
  land: '#EEEAE2',
  pen: '#4E5866',
  done: '#17727A',
  next: '#D8352A',
  selected: '#2B333F',
  card: '#F1EDE5',
  cardInk: '#2B333F',
  cardSoft: '#6B7482',
  accent: '#123A40',
  accentInk: '#FBEBD0',
  onBackdrop: '#2B333F',
  water: '#2E6E73',
  pin: 'droplet',
  cluster: 'round',
  cartouche: 'label',
  cardKind: 'tag',
  radius: 10,
  type: { title: 'BarlowCondensed_700Bold', titleSize: 19, titleUpper: true, titleSpacing: 3, label: 'BarlowCondensed_500Medium', strong: 'BarlowCondensed_600SemiBold', mono: 'BarlowCondensed_600SemiBold', hand: 'Caveat_600SemiBold', lettering: CormorantGaramond_600SemiBold_Italic, count: BarlowCondensed_700Bold },
  say: { world: 'Dry until you have been in', pick: 'Come up elsewhere', picked: 'You surface at', again: 'Somewhere else', loading: 'Filling the chart' },
});

export const tailored: readonly MapDress[] = [endCredits, theHob, scarfRail, bedsideBooks, tapeShelf, parcelPile, contourMap, fellSkyline, tableMap, waterMap];
