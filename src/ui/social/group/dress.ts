/**
 * The head of a group's list, in its topic's colour and lettering; the rest of the
 * page is the same cream paper for all of them, so that two lists read alike.
 */
import type { FormId } from '@/core';
import { resolveFormId } from '@/forms/catalogue';
import { font, type FontName } from '@/theme/fonts';

export interface Dress {
  ground: string;
  /** The name of the list, and everything else written on the ground. */
  ink: string;
  statusBar: 'light' | 'dark';
  /** The list's name at the head. */
  title: { fontFamily: FontName; fontSize: number; lineHeight: number; letterSpacing?: number; textTransform?: 'uppercase' };
  /** What its things are called in. */
  names: FontName;
}

export const SHEET = {
  paper: '#FAF2E0',
  rule: '#E6DABE',
  head: '#7D3527',
  name: '#3A1D14',
  small: '#6A5444',
  count: '#5B4638',
  fresh: '#FFF0AE',
} as const;

const { anton, barlow, cinzel, cormorant, dmSerif, fell, fraunces, inter, jost, marker, outfit, playfair, stencil, yeseva } = font;

const light = (ground: string, title: Dress['title'], ink = '#FBEBD0', names: FontName = dmSerif.regular): Dress => ({ ground, ink, statusBar: 'light', title, names });
const pale = (ground: string, ink: string, title: Dress['title'], names: FontName = dmSerif.regular): Dress => ({ ground, ink, statusBar: 'dark', title, names });
const set = (fontFamily: FontName, fontSize: number, lineHeight: number, more?: Pick<Dress['title'], 'letterSpacing' | 'textTransform'>): Dress['title'] => ({ fontFamily, fontSize, lineHeight, ...more });

const DRESSES: Record<FormId, Dress> = {
  'table-map': light('#4B2A20', set(dmSerif.regular, 24, 30)),
  'beer-mats': light('#0F4735', set(dmSerif.regular, 24, 30)),
  'end-credits': light('#0C0B09', set(cinzel.bold, 21, 28), '#F3E2BC'),
  'cinema-tickets': light('#7C1B22', set(barlow.bold, 27, 32, { letterSpacing: 0.3 })),
  'tape-shelf': light('#2A190E', set(marker.regular, 23, 30)),
  'the-hob': pale('#DDE6D8', '#22302A', set(fraunces.semiboldItalic, 25, 32)),
  'chalkboard-menu': light('#26332D', set(font.caveat.bold, 30, 34)),
  'world-map': light('#14213D', set(jost.bold, 23, 30), '#F1DC9A'),
  'departure-board': light('#1B1C1E', set(barlow.bold, 27, 32, { letterSpacing: 0.5 }), '#F5D66B'),
  'scarf-rail': light('#6F1425', set(anton.regular, 24, 34)),
  'sticker-album': light('#1F4C86', set(outfit.extrabold, 23, 30)),
  'bedside-books': light('#1B2C34', set(playfair.bold, 24, 32)),
  'date-due-slip': light('#5A3A2A', set(fell.italic, 26, 32)),
  'fell-skyline': light('#23454B', set(fraunces.semibold, 24, 32)),
  'water-map': light('#2B4A5E', set(cormorant.bold, 28, 33)),
  'water-vials': light('#1F5560', set(fraunces.semiboldItalic, 24, 32)),
  'fridge-pad': pale('#BCD7CC', '#1E2A4A', set(yeseva.regular, 24, 31), inter.semibold),
  'shadow-board': light('#21513F', set(stencil.bold, 25, 32), '#FBEBD0', inter.semibold),
  'contour-map': light('#3D4A24', set(fell.regular, 26, 32)),
  'parcel-pile': light('#6B3B22', set(fraunces.semibold, 24, 32)),
  plain: light('#33302B', set(inter.bold, 22, 29, { letterSpacing: -0.5 }), '#FBF6EA', inter.semibold),
};

export const dressOf = (formId: string | null | undefined): Dress => DRESSES[resolveFormId(formId)];

const FACES = new Map(Object.values(DRESSES).map((dress) => [dress, [dress.title.fontFamily, dress.names]]));
/** The same list each time for the same dress, as `useFontsReady` needs. */
export const facesOf = (dress: Dress): readonly FontName[] => FACES.get(dress) ?? [];
