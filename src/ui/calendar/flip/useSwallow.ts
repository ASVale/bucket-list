import type { RefObject } from 'react';
import type { ViewInstance } from 'react-native';

/** On a phone the system takes a touch away from what was pressed as soon as it is a drag. */
export function useSwallow(_ref: RefObject<ViewInstance | null>, _dragged: RefObject<boolean>): void {}
