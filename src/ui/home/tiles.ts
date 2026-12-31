import { grown, PAINTED } from '../a11y/textScale';
import { TILE } from './look';

export interface Tiles {
  across: number;
  tile: { width: number; height: number };
  /** Room beside each for its name, in very large text. Otherwise none: the name is on it. */
  beside: number;
}

/** A tile is never narrower than this, but on the smallest phones, where two go across all the same. */
const LEAST = 155;
const NAMED = 170;

/** How the lists are laid out in so much width, for a text size: every one the same, and as many across as go. */
export function tilesFor(width: number, k: number): Tiles {
  const shape = TILE.height / TILE.width;
  if (k > PAINTED) {
    // The lettering on it stops growing here, so its name is written out next to it, one or two across.
    const across = width >= 620 ? 2 : 1;
    const each = (width - (across - 1) * TILE.across) / across;
    const own = Math.min(NAMED, each * 0.5);
    return { across, tile: { width: own, height: own * shape * 1.15 }, beside: each - own };
  }
  const across = Math.max(2, Math.floor((width + TILE.across) / (LEAST + TILE.across)));
  const own = (width - (across - 1) * TILE.across) / across;
  // A little taller for larger lettering.
  return { across, tile: { width: own, height: own * shape * (1 + (grown(k, PAINTED) - 1) * 0.7) }, beside: 0 };
}
