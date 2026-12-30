import type { SkCanvas } from '@shopify/react-native-skia';

import { sheetOf, type Sheet, type SheetOptions } from '../../shared/sheets';
import { cardReady } from './warm';

export type { Sheet };

/** A sheet of this cabinet's own: see `shared/sheets.ts`. */
export const drawn = (name: string, w: number, h: number, draw: (canvas: SkCanvas) => void, options?: SheetOptions): Sheet =>
  sheetOf(`tape-shelf/${name}`, w, h, (canvas) => {
    cardReady();
    draw(canvas);
  }, options);
