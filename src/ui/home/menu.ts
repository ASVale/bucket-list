import { Platform, type ViewProps } from 'react-native';

import type { Collection } from '@/core';

/** Where on the screen it was asked for. Nowhere, when a screen reader asked. */
export interface Spot {
  pageX: number;
  pageY: number;
}
export type OpenMenu = (collection: Collection, at?: Spot) => void;

/** What a screen reader can do with a list instead of pressing and holding it, or dragging it. */
export const MENU_ACTION = { name: 'menu', label: 'Move, pin, archive or settings' } as const;
export const STEP_ACTIONS = [
  { name: 'earlier', label: 'Move earlier' },
  { name: 'later', label: 'Move later' },
] as const;
export const stepOf = (action: string): -1 | 1 | null => (action === 'earlier' ? -1 : action === 'later' ? 1 : null);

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
