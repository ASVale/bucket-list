import type { ItemView } from '@/core';

/** What was settled on. */
export interface Chosen {
  item: ItemView;
  /** How many said yes to it. */
  yes: number;
  loves: number;
}
