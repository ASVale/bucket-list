import { takesRecipe, type Collection, type FormId, type ItemView } from '@/core';
import { designOf } from '@/forms/beer-mats/palette';

export interface PictureWords {
  /** The one line offered as it is ticked. */
  snap: string;
  /** Where the picture will be seen. */
  goes: string;
  /** What to have in it. */
  hint: string;
}

const BY_FORM: Partial<Record<FormId, PictureWords>> = {
  'beer-mats': { snap: 'Snap the sign', goes: 'It gets printed on the mat.', hint: 'The sign over the door, the front, or your own round of drinks.' },
  'sticker-album': { snap: 'Snap the ground', goes: 'It goes on the sticker.', hint: 'The stand, the turnstile, the view from your seat.' },
  'scarf-rail': { snap: 'Snap the ground', goes: 'It is pinned up beside the scarf.', hint: 'The stand, the turnstile, the view from your seat.' },
  'water-map': { snap: 'Snap the water', goes: 'It goes with the water on the chart.', hint: 'The water, the way in, or you with a towel on.' },
  'world-map': { snap: 'Snap the place', goes: 'It is pinned to the map.', hint: 'The view, the street, or you squinting in front of either.' },
  'table-map': { snap: 'Snap the table', goes: 'It goes with the place on the map.', hint: 'The plate, the front, or whoever you went with.' },
  'contour-map': { snap: 'Snap the view', goes: 'It goes with the hills you coloured in.', hint: 'The view, the path, or the car park in the rain.' },
  'fell-skyline': { snap: 'Snap the top', goes: 'It goes with the fell.', hint: 'The cairn, the view, or the inside of a cloud.' },
  'water-vials': { snap: 'Snap the water', goes: 'It is clipped to your field notes.', hint: 'The water, the way in, or you with a towel on.' },
};
const DISH: PictureWords = { snap: 'Snap the dish', goes: 'It goes with the recipe.', hint: 'The dish as it came out, before anybody starts on it.' };
const ANY: PictureWords = { snap: 'Give it a picture', goes: 'It goes on its card.', hint: 'Anything that will bring it back to you.' };

export const pictureWords = (list: Collection, item: ItemView): PictureWords =>
  BY_FORM[list.formId] ?? (takesRecipe(list, item) ? DISH : ANY);

/** The cutter that suits what it will be printed on. Every picture is kept square; round is cut by the mat. */
export type CutShape = 'round' | 'sticker' | 'square';
export function cutShape(list: Collection, item: ItemView): CutShape {
  if (list.formId === 'beer-mats') return designOf(item).shape;
  // Served on a plate.
  if (list.formId === 'the-hob') return 'round';
  return list.formId === 'sticker-album' ? 'sticker' : 'square';
}

/** With `visitId`, the picture from one later visit instead of the thing's own. */
export const picturePaths = (listId: string, itemId: string, visitId?: string) => {
  const edit = `/list/${encodeURIComponent(listId)}/picture/${encodeURIComponent(itemId)}`;
  const which = visitId ? `?visit=${encodeURIComponent(visitId)}` : '';
  return { edit: edit + which, view: `${edit}/view${which}` };
};

/** For a picture from a later visit, which goes on that line of the card and nowhere else. */
export const VISIT_WORDS: PictureWords = { snap: 'Add a picture', goes: 'It goes with that day.', hint: 'Anything that will bring it back to you.' };
