import { useEffect, useRef } from 'react';

import type { Mark } from '../cuisine';
import type { MapSurfaceProps } from '../provider/types';

/**
 * Apple's map cannot run in a browser. Asked for anyway, this says so once and
 * draws nothing, and the form falls back to our own drawing. (`decide` never
 * chooses Apple's map on the web; this is for the case that something else does.)
 */
export interface AppleMapProps extends MapSurfaceProps {
  marks?: ReadonlyMap<string, Mark>;
  words?: { done: string; todo: string };
}

export const NOT_HERE = 'Apple’s map only runs on an iPhone or iPad.';

export default function AppleMap({ onFailed }: AppleMapProps) {
  const told = useRef(false);
  useEffect(() => {
    if (told.current) return;
    told.current = true;
    onFailed?.(NOT_HERE);
  }, [onFailed]);
  return null;
}
