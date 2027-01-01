/**
 * How far words grow when somebody has turned up the text size on their device.
 * Two answers for the whole app, and nothing sets one of its own:
 *
 *  - PLAIN, for everything that is only words on paper: the back of every list,
 *    the home screen, the tab bar, Me, and every sheet. To twice the size, with
 *    nothing cut off: rows get taller and lines wrap.
 *  - PAINTED, for the fronts, where lettering is fitted to a drawn thing.
 *
 * Give it to `maxFontSizeMultiplier`, or to `grown` where a page works its sizes
 * out itself (and then its text has `allowFontScaling={false}`, so as not to grow twice).
 */
export const PLAIN = 2;
export const PAINTED = 1.35;

/** How much bigger than usual words are to be drawn: never smaller, and never past `most`. */
export function grown(fontScale: number | undefined, most: number): number {
  return Math.min(most, Math.max(1, fontScale || 1));
}

/**
 * The pieces of a painted front that cannot grow as far as the rest without the
 * drawing being made again, each with why. `src/forms/__tests__/textScale.test.tsx`
 * fails for any that is not here.
 */
export const HELD_BACK = {
  'bedside-books/Front': { most: 1, why: 'Names on covers and spines, set to the width of the drawn book. The card in front of it says them at full size.' },
  'beer-mats/Towel': { most: 1.26, why: 'One line across the towel, as wide as it goes.' },
  'chalkboard-menu/Rows': { most: 1.1, why: 'A long dish or its small print, on one line between the drawn edges of the board.' },
  'cinema-tickets/Marquee': { most: 0.99, why: 'The name already fills the width between the bulbs.' },
  'cinema-tickets/Stub': { most: 0.98, why: '“Tear when watched” already fills the height of the ticket, and long titles the width of a stub.' },
  'cinema-tickets/Ticket': { most: 1.03, why: 'The title already fills the paper; the small print round it grows.' },
  'date-due-slip/Page': { most: 1, why: 'The name of the list fills the head of the slip.' },
  'date-due-slip/SlipRow': { most: 1, why: 'Stamped dates and ON LOAN are as wide as the ruled column.' },
  'departure-board/BoardRow': { most: 1, why: 'Each letter is on a flap, and thirteen flaps are as wide as a phone.' },
  'end-credits/TitleCard': { most: 1, why: 'A short title is set to the width of the card already.' },
  'fridge-pad/Lines': { most: 1.08, why: '“That’s the lot” is written across the whole page.' },
  'fridge-pad/Magnets': { most: 1.08, why: 'A name and its count fill the moulded plate; three figures more so.' },
  'parcel-pile/Parcel': { most: 1, why: 'The price is a postage stamp and the postmark is on it.' },
  'scarf-rail/Scarf': { most: 1, why: 'The date is woven on the scarf’s label and the name is knitted in; its button says both.' },
  'shadow-board/Bench': { most: 1.1, why: '“Swing the lamp” is stencilled across the lid of the box.' },
  'shadow-board/Top': { most: 1.18, why: 'The enamel sign, and the tags on the rail under it, leave no more height.' },
  'sticker-album/AlbumPage': { most: 1.19, why: 'The name of the list stands beside the page number, in the height of one line.' },
  'tape-shelf/Telly': { most: 1, why: 'Lettering on the set and the clock of the deck: pictures of things.' },
  'tape-shelf/Spine': { most: 1, why: 'A long title already fills the spine of its tape.' },
  'water-vials/VialLabel': { most: 1, why: 'The longest word already fills the label tied round the neck.' },
} as const satisfies Record<string, { most: number; why: string }>;
