import { Platform, type ViewProps } from 'react-native';

import type { Collection } from '@/core';

/** Where on the screen it was asked for. Nowhere, when a screen reader asked. */
export interface Spot {
  pageX: number;
  pageY: number;
}
export type OpenMenu = (collection: Collection, at?: Spot) => void;

/** In a browser the second mouse button asks for the same menu as pressing and holding. */
export function menuOn(open: (at: Spot) => void): ViewProps {
  if (Platform.OS !== 'web') return {};
  return {
    onContextMenu: (event: MouseEvent) => {
      event.preventDefault();
      open({ pageX: event.pageX, pageY: event.pageY });
    },
  } as object;
}
