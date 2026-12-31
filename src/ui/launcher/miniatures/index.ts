import type { ComponentType } from 'react';

import type { FormId } from '@/core';

import type { Span } from '../arrange';
import type { MiniatureProps } from '../types';
import { BeerMatMiniature } from './BeerMatMiniature';
import { BooksMiniature } from './BooksMiniature';
import { ChalkboardMiniature } from './ChalkboardMiniature';
import { ContourMiniature } from './ContourMiniature';
import { CreditsMiniature } from './CreditsMiniature';
import { DateSlipMiniature } from './DateSlipMiniature';
import { DeparturesMiniature } from './DeparturesMiniature';
import { FellsMiniature } from './FellsMiniature';
import { FridgePadMiniature } from './FridgePadMiniature';
import { HobMiniature } from './HobMiniature';
import { IndexCardMiniature } from './IndexCardMiniature';
import { lettered } from './lettered';
import { ParcelMiniature } from './ParcelMiniature';
import { ScarfRailMiniature } from './ScarfRailMiniature';
import { ShadowBoardMiniature } from './ShadowBoardMiniature';
import { StickerMiniature } from './StickerMiniature';
import { TableMapMiniature } from './TableMapMiniature';
import { TapeMiniature } from './TapeMiniature';
import { TicketMiniature } from './TicketMiniature';
import { VialMiniature } from './VialMiniature';
import { WaterMapMiniature } from './WaterMapMiniature';
import { WorldMapMiniature } from './WorldMapMiniature';

export interface Miniature {
  Component: ComponentType<MiniatureProps>;
  span: Span;
  /** Height in points on a phone 852 pt tall. */
  height: number;
}

/** Each form's object on the launcher. Forms missing here get a piece of stationery. */
const miniatures: Partial<Record<FormId, Miniature>> = {
  'cinema-tickets': { Component: lettered('cinema-tickets', TicketMiniature), span: 'wide', height: 118 },
  'chalkboard-menu': { Component: lettered('chalkboard-menu', ChalkboardMiniature), span: 'half', height: 168 },
  'departure-board': { Component: lettered('departure-board', DeparturesMiniature), span: 'wide', height: 102 },
  'sticker-album': { Component: lettered('sticker-album', StickerMiniature), span: 'half', height: 172 },
  'beer-mats': { Component: lettered('beer-mats', BeerMatMiniature), span: 'half', height: 158 },
  'water-vials': { Component: lettered('water-vials', VialMiniature), span: 'half', height: 158 },
  'fridge-pad': { Component: lettered('fridge-pad', FridgePadMiniature), span: 'half', height: 172 },
  'date-due-slip': { Component: lettered('date-due-slip', DateSlipMiniature), span: 'half', height: 168 },
  'shadow-board': { Component: lettered('shadow-board', ShadowBoardMiniature), span: 'half', height: 168 },
  'end-credits': { Component: lettered('end-credits', CreditsMiniature), span: 'wide', height: 116 },
  'the-hob': { Component: lettered('the-hob', HobMiniature), span: 'half', height: 168 },
  'world-map': { Component: lettered('world-map', WorldMapMiniature), span: 'wide', height: 178 },
  'scarf-rail': { Component: lettered('scarf-rail', ScarfRailMiniature), span: 'half', height: 176 },
  'water-map': { Component: lettered('water-map', WaterMapMiniature), span: 'half', height: 168 },
  'bedside-books': { Component: lettered('bedside-books', BooksMiniature), span: 'half', height: 172 },
  'table-map': { Component: lettered('table-map', TableMapMiniature), span: 'half', height: 172 },
  'tape-shelf': { Component: lettered('tape-shelf', TapeMiniature), span: 'half', height: 164 },
  'contour-map': { Component: lettered('contour-map', ContourMiniature), span: 'half', height: 182 },
  'fell-skyline': { Component: lettered('fell-skyline', FellsMiniature), span: 'wide', height: 142 },
  'parcel-pile': { Component: lettered('parcel-pile', ParcelMiniature), span: 'half', height: 172 },
};

/** There is one drawing of each object now, and it fits any width. Only the group page still asks. */
export const isCompact = (_formId: FormId, _width: number): boolean => false;
export const leastWidth = (_formId: FormId): number => 0;

const stationery: Miniature = { Component: IndexCardMiniature, span: 'half', height: 146 };

export function miniatureFor(formId: FormId): Miniature {
  return miniatures[formId] ?? stationery;
}
