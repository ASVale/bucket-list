import { useMemo } from 'react';
import { useStageDimensions } from '@/ui/shell/stage';

import { hasRecipe, type ItemView } from '@/core';
import { grown, PLAIN } from '@/ui/a11y/textScale';
import { linesOf } from '@/ui/sketch/linesOf';
import { minTouch, space } from '@/ui/tokens';

/** Text grows with the system setting up to this, and the ruling grows with it. */
export const MAX_FONT_SCALE = PLAIN;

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
  /** How much bigger than usual the words are drawn. */
  scale: number;
  /** Words so much bigger that some things have to be set out another way. */
  large: boolean;
}

// Two lines of title and one of small text, plus air.
const TEXT_HEIGHT = 20 * 2 + 17;
const AIR = 9;

const MARGIN = 52;
/** A letter's width as a share of its size, on the generous side. */
const LETTER = 0.57;
const MONO = 0.62;
/** The longest "7 Sep 2024" can be. */
const DATE = 11;

/** What fills two lines (one, for the small text) at normal size fills no more than this in big words. */
export const TITLE_LINES = 5;
export const SUBTITLE_LINES = 3;

/**
 * The height of the words in the row that needs the most, at normal size. Every
 * row is given it. Two lines of title are enough until the words are bigger than
 * usual; then what was whole must stay whole, so the longest title decides.
 */
export function textHeight(items: readonly ItemView[], room: number, scale: number, checklist: boolean, bookmarks: boolean): number {
  let most = TEXT_HEIGHT;
  for (const item of items) {
    const done = item.status === 'done';
    const across = (room - (item.picture ? 48 : 0) - (bookmarks && !done ? minTouch : 0)) / scale;
    const width = across - (done && item.score !== undefined ? 8 / scale + 4 * 16 * MONO : 0);
    const title = Math.min(TITLE_LINES, linesOf(item.title, Math.max(4, Math.floor(width / (16 * LETTER))))) * 20;
    // As if it had been ticked, so that a tick does not move the page.
    const first = (checklist ? String(item.facts?.qty ?? '').length : DATE) * 12 * MONO;
    const icons = ((item.note ? 22 : 0) + (hasRecipe(item) ? 22 : 0)) / scale;
    const subtitle = item.subtitle ?? '';
    const small = 13 * LETTER;
    let second = first + icons > 0 ? 1 : 0;
    if (subtitle && first + 8 + subtitle.length * small + icons > width) {
      second += Math.min(SUBTITLE_LINES, linesOf(subtitle, Math.max(4, Math.floor(width / small))));
    } else if (subtitle) second = 1;
    most = Math.max(most, title + second * 17);
    if (done && !checklist) most = Math.max(most, 15 * linesOf(armedWords(item), Math.max(4, Math.floor(across / (12 * LETTER)))));
  }
  return most;
}

/** What rubbing out the tick takes with it. */
export const lost = (item: ItemView) => (item.score === undefined ? 'its date goes too' : 'its date and score go too');
export const armedWords = (item: ItemView) => `Tap the tick again to rub it out; ${lost(item)}.`;

export function usePageMetrics(items: readonly ItemView[], checklist: boolean, bookmarks: boolean): PageMetrics {
  const { width, fontScale } = useStageDimensions();
  const scale = grown(fontScale, PLAIN);
  const large = scale > 1.2;
  // Bigger dates need a wider margin to be pencilled in.
  const margin = large && items.some((item) => item.dueOn) ? Math.round(MARGIN + 16 * (scale - 1)) : MARGIN;
  const height = useMemo(
    () => (large ? textHeight(items, width - margin - space.md - minTouch, scale, checklist, bookmarks) : TEXT_HEIGHT),
    [items, width, margin, scale, large, checklist, bookmarks],
  );
  return useMemo(
    () => ({ rowHeight: Math.round(height * scale + AIR), margin, control: minTouch, width, scale, large }),
    [height, scale, margin, width, large],
  );
}
