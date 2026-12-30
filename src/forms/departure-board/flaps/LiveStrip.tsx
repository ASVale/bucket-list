import { useEffect, useRef, useState } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

import type { CellSize } from '../metrics';
import type { Tone } from '../palette';
import { FlapStrip } from './FlapStrip';
import { useFlaps } from './FlapOverlay';
import { ripple } from './sequence';

export interface LiveStripProps {
  text: string;
  tone: Tone;
  size: CellSize;
  scale: 'big' | 'small';
  /** Where the strip is on the screen, so the overlay can cover it. */
  x: number;
  y: number;
  /** Return false to change without turning (the strip is out of sight). */
  visible?: () => boolean;
  delay?: number;
  raw?: string;
  style?: StyleProp<ViewStyle>;
}

/** A strip that stands on its own and turns whenever its text changes. */
export function LiveStrip({
  text,
  tone,
  size,
  scale,
  x,
  y,
  visible,
  delay = 0,
  raw,
  style,
}: LiveStripProps) {
  const flaps = useFlaps();
  const [shown, setShown] = useState({ text, tone });
  const target = useRef(shown);
  const latest = useRef({ x, y, visible, delay, scale });
  useEffect(() => {
    latest.current = { x, y, visible, delay, scale };
  });

  const { ready, run } = flaps;
  const { pitch } = size;
  useEffect(() => {
    const from = target.current;
    if (from.text === text && from.tone === tone) return;
    const to = { text, tone };
    target.current = to;
    const at = latest.current;
    const turns = ready && (at.visible?.() ?? true);
    const cells = turns ? ripple(from, to, { delay: at.delay, pitch }) : [];
    run([{ x: at.x, y: at.y, space: 'screen', size: at.scale, cells }], {
      onCover: () => setShown(to),
    });
  }, [text, tone, ready, run, pitch]);

  return <FlapStrip text={shown.text} tone={shown.tone} size={size} raw={raw} style={style} />;
}
