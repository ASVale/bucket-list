// What the measuring script needs to know about the app that it cannot work out
// for itself: which sample lists there are, and the words on the controls it
// presses. If a form's wording changes, a measure is recorded as failed with
// "nothing to press that matches …" and the pattern here wants changing.

/** The flip button on every form (src/forms/shared/ChromeButton.tsx), and the way back (src/forms/plain/TopBar.tsx). */
export const TURN_OVER = /^Turn over to the plain list$/;
export const TURN_BACK = /^Turn the card over to /;

/**
 * The sample lists (src/data/sample), by id. `title` is read from the app's own
 * saved lists when the script starts, so these are only what to fall back on.
 *   form  what it is shown as (src/forms)
 *   tick  the label of a control on the front that ticks something in one press;
 *         without one, the tick is made on the plain list on the back
 *   pull  the label of something that is pulled out when pressed (PullOut)
 */
export const LISTS = {
  films: { title: 'Films with Rachel', form: 'end-credits', tick: /^Roll the credits on .*: watched$/ },
  recipes: { title: 'Our kitchen', form: 'the-hob', tick: /Turn it off/ },
  countries: { title: 'Countries', form: 'world-map' },
  grounds: { title: 'The 92', form: 'scarf-rail', tick: /^I’ve been: /, pull: /Not been yet/ },
  pubs: { title: 'London pubs', form: 'beer-mats', tick: /^I went: / },
  swims: { title: 'Waters of the world', form: 'water-map', tick: /^Fill the vial: / },
  books: { title: 'Books to read', form: 'bedside-books', pull: /, by / },
  shopping: { title: 'Weekly shop', form: 'fridge-pad', tick: /to get$/, tickRole: 'checkbox' },
  diy: { title: 'Jobs around the house', form: 'shadow-board', tick: /number \d+/, tickRole: 'checkbox' },
  restaurants: { title: 'Places to eat', form: 'table-map' },
  tv: { title: 'Series to watch', form: 'tape-shelf', tick: /^Snap the tab: /, pull: /number \d+\. Pull it out$/ },
  parks: { title: 'UK National Parks', form: 'contour-map' },
  fells: { title: 'Lake District peaks', form: 'fell-skyline' },
  gifts: { title: 'Gift ideas', form: 'parcel-pile', pull: /to find/ },
};

/** Every form in src/forms/registry.ts, and the plain list. Scrolled at /dev/<id>?fixture=long. */
export const FORMS = [
  'plain',
  'cinema-tickets',
  'chalkboard-menu',
  'departure-board',
  'sticker-album',
  'beer-mats',
  'shadow-board',
  'water-vials',
  'fridge-pad',
  'tape-shelf',
  'end-credits',
  'the-hob',
  'world-map',
  'scarf-rail',
  'fell-skyline',
  'water-map',
  'bedside-books',
  'table-map',
  'contour-map',
  'parcel-pile',
  'date-due-slip',
];
