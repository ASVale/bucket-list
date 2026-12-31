import type { Collection, FormId } from '@/core';
import { font } from '@/theme/fonts';

import { cardLook } from '../launcher/cardLook';
import { colors } from '../tokens';

/** A list seen edge-on: the material it is made of, in a strip. */
export interface SpineLook {
  /** What it is made of. */
  body: string;
  ink: string;
  /** The band at the front end, and a line down it. */
  band: string;
  trim: string;
  family: string;
  /** Letter size relative to the ordinary; typefaces run large and small. */
  scale: number;
  caps?: boolean;
}

const LOOKS: Partial<Record<FormId, SpineLook>> = {
  'cinema-tickets': { body: '#F6E9C9', ink: '#2A1A10', band: '#F2B950', trim: '#A3162A', family: font.barlow.bold, scale: 1.18, caps: true },
  'chalkboard-menu': { body: '#25332E', ink: '#F4F1E8', band: '#6B4423', trim: '#91643A', family: font.caveat.bold, scale: 1.34 },
  'departure-board': { body: '#141416', ink: '#F2F2F2', band: '#FFCC00', trim: '#4A4A50', family: font.inter.semibold, scale: 1 },
  'date-due-slip': { body: '#1F4A3A', ink: '#EBD59A', band: '#C9A262', trim: '#B3312B', family: font.fell.italic, scale: 1.26 },
  'sticker-album': { body: '#FFFFFF', ink: '#1B1B1B', band: '#B8E3EE', trim: '#1D4ED8', family: font.outfit.extrabold, scale: 1.06 },
  'beer-mats': { body: '#A3162A', ink: '#F6E9C9', band: '#7E0F1F', trim: '#F6E9C9', family: font.barlow.bold, scale: 1.16, caps: true },
  'water-vials': { body: '#D5E6E2', ink: '#173B44', band: '#B98B58', trim: '#8FA9AC', family: font.fraunces.semiboldItalic, scale: 1.06 },
  'fridge-pad': { body: '#FDFBF3', ink: '#1E2A4A', band: '#C23F2C', trim: '#C3D4E8', family: font.caveat.bold, scale: 1.3 },
  'shadow-board': { body: '#C39A63', ink: '#2A1F18', band: '#1D4F3C', trim: '#F2E7CC', family: font.barlow.bold, scale: 1.16, caps: true },
  // Film stock, with the gold of its title card.
  'end-credits': { body: '#15110D', ink: '#F6F1E2', band: '#2B221A', trim: '#D9BF7A', family: font.cinzel.bold, scale: 0.94 },
  // The black glass of the hob, and one ring lit.
  'the-hob': { body: '#DDE6D8', ink: '#22302A', band: '#1B1E22', trim: '#59B6FF', family: font.fraunces.semiboldItalic, scale: 1.08 },
  'world-map': { body: '#14213D', ink: '#F1DC9A', band: '#B98550', trim: '#C9A341', family: font.jost.bold, scale: 0.98, caps: true },
  'scarf-rail': { body: '#6F1425', ink: '#F4ECD6', band: '#7B5230', trim: '#C9A441', family: font.anton.regular, scale: 1.06, caps: true },
  // The deep under the stone chart, and the chart's own plaster at the end of it.
  'water-map': { body: '#123A40', ink: '#FBEBD0', band: '#DAD6CB', trim: '#FFF4DE', family: font.barlow.bold, scale: 1.16, caps: true },
  // A book already has a spine.
  'bedside-books': { body: '#6B1E2A', ink: '#F0D690', band: '#541420', trim: '#C99F47', family: font.dmSerif.regular, scale: 1.16 },
  'table-map': { body: '#F4EAD3', ink: '#A2371F', band: '#AFD0D6', trim: '#B5402B', family: font.barlow.bold, scale: 1.18, caps: true },
  'tape-shelf': { body: '#F3EDDB', ink: '#1C1E2A', band: '#1B1C1F', trim: '#B3202A', family: font.marker.regular, scale: 0.98 },
  'contour-map': { body: '#F4EBD6', ink: '#3A2E1D', band: '#A9BF7F', trim: '#7B4F2A', family: font.fell.smallCaps, scale: 1.2 },
  'fell-skyline': { body: '#1C363E', ink: '#F3ECDA', band: '#7596A0', trim: '#F6BE5A', family: font.dmSerif.regular, scale: 1.16 },
  'parcel-pile': { body: '#C69A62', ink: '#2A1807', band: '#A4262C', trim: '#EFE3C4', family: font.gochi.regular, scale: 1.16 },
};

/** What is different about a group's copy, as in the drawings in `launcher/miniatures`. */
const SECOND: Partial<Record<FormId, Partial<SpineLook>>> = {
  'cinema-tickets': { band: '#9AD1D4' },
  'chalkboard-menu': { ink: '#FFE28A' },
  'departure-board': { band: '#6EE7A0' },
  'date-due-slip': { body: '#C9A262', ink: '#3A2A18', band: '#1F4A3A' },
  'sticker-album': { band: '#FFD25E' },
  'beer-mats': { body: '#0B4F3C', band: '#07382B' },
  'water-vials': { body: '#F0DFB6' },
  'fridge-pad': { band: '#2743B8' },
  'shadow-board': { band: '#2C6E9E' },
  'the-hob': { body: '#1F4D3C', ink: '#F6F0E2' },
  'scarf-rail': { body: '#164A34' },
  'bedside-books': { body: '#1F4E79', band: '#163A5B' },
  'table-map': { ink: '#2F5D4A', trim: '#2F5D4A' },
  'tape-shelf': { trim: '#1E56B0', ink: '#1B3F8F' },
  'parcel-pile': { band: '#2B4039' },
};

export function spineLook(collection: Collection, ours = false): SpineLook {
  const look = LOOKS[collection.formId];
  return (
    (look && ours ? { ...look, ...SECOND[collection.formId] } : look) ?? {
      body: cardLook(collection, ours).stock,
      ink: colors.ink,
      band: 'rgba(90,70,30,0.10)',
      trim: colors.margin,
      family: font.inter.bold,
      scale: 0.97,
    }
  );
}
