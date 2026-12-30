import type { ItemView, Memory } from '@/core';

/** The album: black sugar paper, white pencil, gummed corners. */
export const album = {
  paper: '#2C2826',
  /** The leaf underneath, seen at the edges. */
  under: '#211D1B',
  pencil: '#F4EEE0',
  /** Small print in the same pencil, pressed less hard. */
  soft: '#CDC4B2',
  corner: '#EFE6D0',
  line: 'rgba(244,238,224,0.34)',
} as const;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "30 December 2025" */
export function dayWords(on: string): string {
  const [year, month, day] = on.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/** What was thought of it, the way it would be written under a photo. */
export function feltWords({ sentiment }: Pick<Memory, 'sentiment'>, item: Pick<ItemView, 'score'>): string | null {
  if (item.score !== undefined) return `${item.score.toFixed(1)} out of 10`;
  if (sentiment === 'loved') return 'Loved it';
  if (sentiment === 'liked') return 'Liked it';
  return null;
}
