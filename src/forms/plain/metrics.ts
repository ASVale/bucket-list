import { useMemo } from 'react';
import { useStageDimensions } from '@/ui/shell/stage';

import { minTouch } from '@/ui/tokens';

/** Text grows with the system setting up to this, and the ruling grows with it. */
export const MAX_FONT_SCALE = 1.3;

export interface PageMetrics {
  /**
   * Every entry takes the same space between two ruled lines, as on real paper.
   * It is also what makes 200 rows cheap: any row's position is a sum, so
   * nothing has to be laid out to be skipped or scrolled to.
   */
  rowHeight: number;
  /** Width of the column left of the red margin line, where the ticks go. */
  margin: number;
  /** Width of the grip (or dots) column on the right. */
  control: number;
  width: number;
}

// Two lines of title and one of small text, plus air.
const TEXT_HEIGHT = 20 * 2 + 17;
const AIR = 9;

export function usePageMetrics(): PageMetrics {
  const { width, fontScale } = useStageDimensions();
  return useMemo(
    () => ({
      rowHeight: Math.round(TEXT_HEIGHT * Math.min(Math.max(fontScale, 1), MAX_FONT_SCALE) + AIR),
      margin: 52,
      control: minTouch,
      width,
    }),
    [width, fontScale],
  );
}
