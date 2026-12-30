/**
 * THE FACES, to choose from: `font.<name>.<weight>`. "For" is the form whose
 * drawing asked for it; "any" is a face added for whoever wants it. To use one
 * in a form, add its file name to the `fonts` list in the form's `info.ts`.
 *
 * Serif
 *   fraunces     semibold, semiboldItalic, bold   soft field-guide headings          any
 *   fell         regular, italic, smallCaps       letterpress; old maps and charts   contour-map, bedside-books
 *   oldStandard  regular, italic, bold            engraved sea-chart roman           any (water-map, maps)
 *   cormorant    semiboldItalic, bold, boldItalic fine serif; water names, spines    bedside-books, water-map
 *   bodoni       semiboldItalic                   high-contrast film small print     end-credits
 *   playfair     bold, boldItalic                 book titles                        bedside-books
 *   dmSerif      regular                          fat display serif                  bedside-books, fell-skyline
 *   baskerville  italic                           sturdy bookish italic              bedside-books
 *   yeseva       regular                          curvy printed head                 fridge-pad
 * Capitals and display
 *   cinzel       medium, bold                     cut-stone capitals                 end-credits
 *   pinyon       regular                          copperplate script                 end-credits
 *   anton        regular                          heavy poster capitals              scarf-rail
 *   oswald       semibold                         tall condensed gothic              bedside-books
 *   stencil      bold                             cut-card stencil                   shadow-board
 * Sans
 *   inter        regular, medium, semibold, bold  neutral UI (not inside a form)     sheets
 *   barlow       medium, semibold, bold           condensed poster sans              many
 *   sofia        medium, semibold, bold           narrow signpost sans, map labels   fell-skyline
 *   franklin     medium, mediumItalic, bold       walker's-guide grotesque           any (fell-skyline)
 *   archivo      medium, bold                     narrow tape-sleeve print           tape-shelf
 *   jost         medium, semibold, bold           geometric; paperback spines        bedside-books
 *   outfit       medium, semibold, extrabold      rounded geometric                  scarf-rail, albums
 * Typewriter, mono and screens
 *   courier      regular, italic, bold            clean typewriter                   any; bold: date stamps
 *   elite        regular                          worn typewriter                    bedside-books
 *   mono         regular, medium, bold            small technical print              many
 *   dmMono       medium                           spot heights and figures           fell-skyline
 *   spaceMono    regular, bold                    split-flap                         departure boards
 *   shareTech    regular                          video deck read-out                tape-shelf
 *   vcr          regular                          VCR on-screen display (not a true seven-segment)   any (tape-shelf)
 * Hands and pens
 *   caveat       medium, semibold, bold           quick pen and chalk                many
 *   patrick      regular                          neat, legible hand                 any
 *   gochi        regular                          felt-tip label                     parcel-pile
 *   grace        regular                          hurried marker on tape             tape-shelf
 *   marker       regular                          thick permanent marker             tape-shelf
 *   reenie       regular                          thin biro                          fridge-pad, table-map
 */
/**
 * Every typeface the app uses. Nothing here is loaded just by being listed:
 * loading is done in groups, when something needs it (see `loading.ts`):
 *
 *  - `startFonts` before the first paint;
 *  - an object on the home screen loads the lettering it wears (`objectFonts`);
 *  - a form loads its own with its code (`formFonts`);
 *  - `stationeryFonts` follow quietly once the first screen is up, for the
 *    sheets and the other screens.
 *
 * Weights are imported one at a time (`@expo-google-fonts/inter/500Medium`)
 * because importing a package root would bundle all of its font files.
 *
 * To add a weight: import it here, add it to `fontAssets`, and add its name to
 * `font`; then add it to `formFonts` for the forms that use it (a test checks
 * that). Use `font.<family>.<weight>` as a `fontFamily`; never set
 * `fontWeight` alongside it (the weight is baked into the file).
 */
import type { FormId } from '@/core';
import { fonts as bedsideBooks } from '@/forms/bedside-books/info';
import { fonts as contourMap } from '@/forms/contour-map/info';
import { fonts as endCredits } from '@/forms/end-credits/info';
import { fonts as fellSkyline } from '@/forms/fell-skyline/info';
import { fonts as parcelPile } from '@/forms/parcel-pile/info';
import { fonts as scarfRail } from '@/forms/scarf-rail/info';
import { fonts as tableMap } from '@/forms/table-map/info';
import { fonts as tapeShelf } from '@/forms/tape-shelf/info';
import { fonts as theHob } from '@/forms/the-hob/info';
import { fonts as waterMap } from '@/forms/water-map/info';
import { fonts as worldMap } from '@/forms/world-map/info';

import { Anton_400Regular } from '@expo-google-fonts/anton/400Regular';
import { ArchivoNarrow_500Medium } from '@expo-google-fonts/archivo-narrow/500Medium';
import { ArchivoNarrow_700Bold } from '@expo-google-fonts/archivo-narrow/700Bold';
import { BarlowCondensed_500Medium } from '@expo-google-fonts/barlow-condensed/500Medium';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { BodoniModa_600SemiBold_Italic } from '@expo-google-fonts/bodoni-moda/600SemiBold_Italic';
import { Caveat_500Medium } from '@expo-google-fonts/caveat/500Medium';
import { Caveat_600SemiBold } from '@expo-google-fonts/caveat/600SemiBold';
import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
import { Cinzel_500Medium } from '@expo-google-fonts/cinzel/500Medium';
import { Cinzel_700Bold } from '@expo-google-fonts/cinzel/700Bold';
import { CormorantGaramond_600SemiBold_Italic } from '@expo-google-fonts/cormorant-garamond/600SemiBold_Italic';
import { CormorantGaramond_700Bold } from '@expo-google-fonts/cormorant-garamond/700Bold';
import { CormorantGaramond_700Bold_Italic } from '@expo-google-fonts/cormorant-garamond/700Bold_Italic';
import { CourierPrime_400Regular } from '@expo-google-fonts/courier-prime/400Regular';
import { CourierPrime_400Regular_Italic } from '@expo-google-fonts/courier-prime/400Regular_Italic';
import { CourierPrime_700Bold } from '@expo-google-fonts/courier-prime/700Bold';
import { CoveredByYourGrace_400Regular } from '@expo-google-fonts/covered-by-your-grace/400Regular';
import { DMMono_500Medium } from '@expo-google-fonts/dm-mono/500Medium';
import { DMSerifDisplay_400Regular } from '@expo-google-fonts/dm-serif-display/400Regular';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Fraunces_600SemiBold_Italic } from '@expo-google-fonts/fraunces/600SemiBold_Italic';
import { Fraunces_700Bold } from '@expo-google-fonts/fraunces/700Bold';
import { GochiHand_400Regular } from '@expo-google-fonts/gochi-hand/400Regular';
import { IMFellEnglish_400Regular } from '@expo-google-fonts/im-fell-english/400Regular';
import { IMFellEnglish_400Regular_Italic } from '@expo-google-fonts/im-fell-english/400Regular_Italic';
import { IMFellEnglishSC_400Regular } from '@expo-google-fonts/im-fell-english-sc/400Regular';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';
import { Jost_500Medium } from '@expo-google-fonts/jost/500Medium';
import { Jost_600SemiBold } from '@expo-google-fonts/jost/600SemiBold';
import { Jost_700Bold } from '@expo-google-fonts/jost/700Bold';
import { LibreBaskerville_400Regular_Italic } from '@expo-google-fonts/libre-baskerville/400Regular_Italic';
import { LibreFranklin_500Medium } from '@expo-google-fonts/libre-franklin/500Medium';
import { LibreFranklin_500Medium_Italic } from '@expo-google-fonts/libre-franklin/500Medium_Italic';
import { LibreFranklin_700Bold } from '@expo-google-fonts/libre-franklin/700Bold';
import { OldStandardTT_400Regular } from '@expo-google-fonts/old-standard-tt/400Regular';
import { OldStandardTT_400Regular_Italic } from '@expo-google-fonts/old-standard-tt/400Regular_Italic';
import { OldStandardTT_700Bold } from '@expo-google-fonts/old-standard-tt/700Bold';
import { Oswald_600SemiBold } from '@expo-google-fonts/oswald/600SemiBold';
import { Outfit_500Medium } from '@expo-google-fonts/outfit/500Medium';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit/600SemiBold';
import { Outfit_800ExtraBold } from '@expo-google-fonts/outfit/800ExtraBold';
import { PatrickHand_400Regular } from '@expo-google-fonts/patrick-hand/400Regular';
import { PermanentMarker_400Regular } from '@expo-google-fonts/permanent-marker/400Regular';
import { PinyonScript_400Regular } from '@expo-google-fonts/pinyon-script/400Regular';
import { PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display/700Bold';
import { PlayfairDisplay_700Bold_Italic } from '@expo-google-fonts/playfair-display/700Bold_Italic';
import { ReenieBeanie_400Regular } from '@expo-google-fonts/reenie-beanie/400Regular';
import { ShareTechMono_400Regular } from '@expo-google-fonts/share-tech-mono/400Regular';
import { SofiaSansCondensed_500Medium } from '@expo-google-fonts/sofia-sans-condensed/500Medium';
import { SofiaSansCondensed_600SemiBold } from '@expo-google-fonts/sofia-sans-condensed/600SemiBold';
import { SofiaSansCondensed_700Bold } from '@expo-google-fonts/sofia-sans-condensed/700Bold';
import { SpaceMono_400Regular } from '@expo-google-fonts/space-mono/400Regular';
import { SpaceMono_700Bold } from '@expo-google-fonts/space-mono/700Bold';
import { SpecialElite_400Regular } from '@expo-google-fonts/special-elite/400Regular';
import { StardosStencil_700Bold } from '@expo-google-fonts/stardos-stencil/700Bold';
import { VT323_400Regular } from '@expo-google-fonts/vt323/400Regular';
import { YesevaOne_400Regular } from '@expo-google-fonts/yeseva-one/400Regular';

export const fontAssets = {
  BarlowCondensed_500Medium,
  BarlowCondensed_600SemiBold,
  BarlowCondensed_700Bold,
  Caveat_500Medium,
  Caveat_600SemiBold,
  Caveat_700Bold,
  CoveredByYourGrace_400Regular,
  CourierPrime_700Bold,
  Fraunces_600SemiBold,
  Fraunces_600SemiBold_Italic,
  Fraunces_700Bold,
  IMFellEnglish_400Regular_Italic,
  IMFellEnglishSC_400Regular,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_800ExtraBold,
  ReenieBeanie_400Regular,
  SpaceMono_400Regular,
  SpaceMono_700Bold,
  SpecialElite_400Regular,
  YesevaOne_400Regular,
  StardosStencil_700Bold,
  Anton_400Regular,
  ArchivoNarrow_500Medium,
  ArchivoNarrow_700Bold,
  BodoniModa_600SemiBold_Italic,
  Cinzel_500Medium,
  Cinzel_700Bold,
  CormorantGaramond_600SemiBold_Italic,
  CormorantGaramond_700Bold,
  CormorantGaramond_700Bold_Italic,
  CourierPrime_400Regular,
  CourierPrime_400Regular_Italic,
  DMMono_500Medium,
  DMSerifDisplay_400Regular,
  GochiHand_400Regular,
  IMFellEnglish_400Regular,
  Jost_500Medium,
  Jost_600SemiBold,
  Jost_700Bold,
  LibreBaskerville_400Regular_Italic,
  LibreFranklin_500Medium,
  LibreFranklin_500Medium_Italic,
  LibreFranklin_700Bold,
  OldStandardTT_400Regular,
  OldStandardTT_400Regular_Italic,
  OldStandardTT_700Bold,
  Oswald_600SemiBold,
  PatrickHand_400Regular,
  PermanentMarker_400Regular,
  PinyonScript_400Regular,
  PlayfairDisplay_700Bold,
  PlayfairDisplay_700Bold_Italic,
  ShareTechMono_400Regular,
  SofiaSansCondensed_500Medium,
  SofiaSansCondensed_600SemiBold,
  SofiaSansCondensed_700Bold,
  VT323_400Regular,
};

export const font = {
  /** Condensed poster sans: tickets, pub signs, stickers. */
  barlow: {
    medium: 'BarlowCondensed_500Medium',
    semibold: 'BarlowCondensed_600SemiBold',
    bold: 'BarlowCondensed_700Bold',
  },
  /** Handwriting: chalk, pen notes on mats and labels. */
  caveat: {
    medium: 'Caveat_500Medium',
    semibold: 'Caveat_600SemiBold',
    bold: 'Caveat_700Bold',
  },
  /** Slab typewriter face: rubber date stamps. */
  courier: {
    regular: 'CourierPrime_400Regular',
    italic: 'CourierPrime_400Regular_Italic',
    bold: 'CourierPrime_700Bold',
  },
  /** Old letterpress: printed library slips. */
  fell: {
    regular: 'IMFellEnglish_400Regular',
    italic: 'IMFellEnglish_400Regular_Italic',
    smallCaps: 'IMFellEnglishSC_400Regular',
  },
  /** Soft serif: field-guide headings. */
  fraunces: {
    semibold: 'Fraunces_600SemiBold',
    semiboldItalic: 'Fraunces_600SemiBold_Italic',
    bold: 'Fraunces_700Bold',
  },
  /** Marker pen in a hurry: masking tape. */
  grace: {
    regular: 'CoveredByYourGrace_400Regular',
  },
  /** Neutral UI sans: sheets, the plain list, small labels. */
  inter: {
    regular: 'Inter_400Regular',
    medium: 'Inter_500Medium',
    semibold: 'Inter_600SemiBold',
    bold: 'Inter_700Bold',
  },
  /** Small technical print: serial numbers, dates, counts. */
  mono: {
    regular: 'JetBrainsMono_400Regular',
    medium: 'JetBrainsMono_500Medium',
    bold: 'JetBrainsMono_700Bold',
  },
  /** Rounded geometric sans: album headings. */
  outfit: {
    medium: 'Outfit_500Medium',
    semibold: 'Outfit_600SemiBold',
    extrabold: 'Outfit_800ExtraBold',
  },
  /** Someone else's handwriting, in thin biro. */
  reenie: { regular: 'ReenieBeanie_400Regular' },
  /** Fixed-width display: split-flap boards. */
  spaceMono: {
    regular: 'SpaceMono_400Regular',
    bold: 'SpaceMono_700Bold',
  },
  /** Cut-card capitals: painted signs. */
  stencil: {
    bold: 'StardosStencil_700Bold',
  },
  /** A worn typewriter: anything typed on a card. */
  elite: {
    regular: 'SpecialElite_400Regular',
  },
  /** Curvy printed display serif: the head of the fridge pad. */
  yeseva: { regular: 'YesevaOne_400Regular' },
  /** Heavy poster capitals: club names, big counts. */
  anton: { regular: 'Anton_400Regular' },
  /** Narrow label grotesque: the print on a tape's sleeve. */
  archivo: { medium: 'ArchivoNarrow_500Medium', bold: 'ArchivoNarrow_700Bold' },
  /** High-contrast italic: a film's smaller print. */
  bodoni: { semiboldItalic: 'BodoniModa_600SemiBold_Italic' },
  /** Cut-stone capitals: film titles in the credits. */
  cinzel: { medium: 'Cinzel_500Medium', bold: 'Cinzel_700Bold' },
  /** Fine old-style serif: book spines, names of lakes and seas. */
  cormorant: {
    semiboldItalic: 'CormorantGaramond_600SemiBold_Italic',
    bold: 'CormorantGaramond_700Bold',
    boldItalic: 'CormorantGaramond_700Bold_Italic',
  },
  /** Plain fixed-width figures: spot heights. */
  dmMono: { medium: 'DMMono_500Medium' },
  /** Fat, sharp display serif: a heading or one spine. */
  dmSerif: { regular: 'DMSerifDisplay_400Regular' },
  /** Felt-tip on a parcel label. */
  gochi: { regular: 'GochiHand_400Regular' },
  /** Clean geometric sans: paperback spines and authors. */
  jost: { medium: 'Jost_500Medium', semibold: 'Jost_600SemiBold', bold: 'Jost_700Bold' },
  /** Sturdy bookish italic: one spine among many. */
  baskerville: { italic: 'LibreBaskerville_400Regular_Italic' },
  /** Sturdy grotesque: a walker's guide, route notes. */
  franklin: {
    medium: 'LibreFranklin_500Medium',
    mediumItalic: 'LibreFranklin_500Medium_Italic',
    bold: 'LibreFranklin_700Bold',
  },
  /** Engraved nineteenth-century roman: sea charts and survey maps. */
  oldStandard: {
    regular: 'OldStandardTT_400Regular',
    italic: 'OldStandardTT_400Regular_Italic',
    bold: 'OldStandardTT_700Bold',
  },
  /** Tall condensed gothic: a spine title. */
  oswald: { semibold: 'Oswald_600SemiBold' },
  /** A neat, legible hand: notes that have to be read. */
  patrick: { regular: 'PatrickHand_400Regular' },
  /** Thick marker pen: tape labels, box lids. */
  marker: { regular: 'PermanentMarker_400Regular' },
  /** Copperplate script: "The End". */
  pinyon: { regular: 'PinyonScript_400Regular' },
  /** Editorial display serif: book titles. */
  playfair: { bold: 'PlayfairDisplay_700Bold', boldItalic: 'PlayfairDisplay_700Bold_Italic' },
  /** Thin technical mono: a video deck's read-out. */
  shareTech: { regular: 'ShareTechMono_400Regular' },
  /** Narrow signpost sans: map and hill labels in quantity. */
  sofia: {
    medium: 'SofiaSansCondensed_500Medium',
    semibold: 'SofiaSansCondensed_600SemiBold',
    bold: 'SofiaSansCondensed_700Bold',
  },
  /** Video-recorder on-screen lettering: PLAY, tape counters. */
  vcr: { regular: 'VT323_400Regular' },
} as const;

export type FontName = keyof typeof fontAssets;

/** The shell and the bones of the home screen: loaded before the first paint. */
export const startFonts: readonly FontName[] = [
  font.inter.medium,
  font.inter.semibold,
  font.inter.bold,
  font.mono.medium,
];

/** Everything else the neutral screens and sheets use. */
export const stationeryFonts: readonly FontName[] = [
  font.inter.regular,
  font.mono.regular,
  font.mono.bold,
  font.caveat.semibold,
  font.caveat.bold,
];

const { barlow, caveat, fraunces, grace, inter, mono, outfit, reenie, spaceMono, stencil, yeseva } = font;
/** What the pieces shared by every form use (`src/forms/shared`). */
const shared: readonly FontName[] = [inter.medium, inter.semibold, mono.regular];

/** What each form is set in. The plain list on the back is stationery. */
export const formFonts: Record<FormId, readonly FontName[]> = {
  'cinema-tickets': [...shared, barlow.medium, barlow.semibold, barlow.bold, mono.medium, mono.bold],
  'chalkboard-menu': [...shared, caveat.medium, caveat.semibold, caveat.bold, mono.medium, mono.bold],
  'departure-board': [...shared, spaceMono.regular, spaceMono.bold, inter.bold, mono.medium, mono.bold],
  'sticker-album': [
    ...shared, outfit.medium, outfit.semibold, outfit.extrabold,
    barlow.semibold, barlow.bold, mono.medium, mono.bold,
  ],
  'beer-mats': [...shared, barlow.medium, barlow.semibold, barlow.bold, caveat.semibold, caveat.bold, mono.medium, mono.bold],
  'date-due-slip': [
    ...shared, font.fell.italic, font.fell.smallCaps, font.elite.regular, font.courier.bold,
    caveat.semibold, caveat.bold,
  ],
  'water-vials': [
    ...shared, fraunces.semibold, fraunces.semiboldItalic, caveat.semibold, caveat.bold,
    inter.regular, mono.medium,
  ],
  'shadow-board': [...shared, barlow.semibold, barlow.bold, stencil.bold, grace.regular, caveat.bold],
  'fridge-pad': [...shared, yeseva.regular, reenie.regular, caveat.medium, caveat.semibold, caveat.bold],
  // These say what they need in their own folders.
  'tape-shelf': [...shared, ...tapeShelf],
  'end-credits': [...shared, ...endCredits],
  'the-hob': [...shared, ...theHob],
  'world-map': [...shared, ...worldMap],
  'scarf-rail': [...shared, ...scarfRail],
  'fell-skyline': [...shared, ...fellSkyline],
  'water-map': [...shared, ...waterMap],
  'bedside-books': [...shared, ...bedsideBooks],
  'table-map': [...shared, ...tableMap],
  'contour-map': [...shared, ...contourMap],
  'parcel-pile': [...shared, ...parcelPile],
  plain: [...stationeryFonts, ...startFonts],
};

/** The lettering on each list's object on the home screen, beyond `startFonts`. */
export const objectFonts: Partial<Record<FormId, readonly FontName[]>> = {
  'cinema-tickets': [barlow.bold],
  'chalkboard-menu': [caveat.bold],
  'departure-board': [spaceMono.bold],
  'sticker-album': [outfit.extrabold, barlow.bold],
  'beer-mats': [barlow.bold, caveat.bold],
  'water-vials': [fraunces.semiboldItalic],
  'fridge-pad': [yeseva.regular, caveat.bold],
  'date-due-slip': [font.fell.italic, font.elite.regular, font.courier.bold],
  'shadow-board': [barlow.bold, stencil.bold, grace.regular],
  'end-credits': [font.cinzel.bold, font.bodoni.semiboldItalic],
  'the-hob': [fraunces.semiboldItalic, font.gochi.regular],
  'world-map': [font.jost.bold],
  'scarf-rail': [font.anton.regular, barlow.bold],
  'water-map': [barlow.bold],
  'bedside-books': [font.dmSerif.regular, font.jost.bold],
  'table-map': [barlow.bold],
  'tape-shelf': [font.marker.regular, font.archivo.bold],
  'contour-map': [font.fell.smallCaps],
  'fell-skyline': [font.dmSerif.regular],
  'parcel-pile': [font.gochi.regular],
};
