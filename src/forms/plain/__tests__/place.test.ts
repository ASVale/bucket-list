import { placeAfter } from '../place';

const TITLE = 90;
const all = { sort: 'rank', status: 'all', query: '' } as const;
const search = (query: string) => ({ ...all, query });

it('shows the top of the results while typing, and goes back when the search is cleared', () => {
  const first = placeAfter(all, search('w'), 700, TITLE, null);
  expect(first).toEqual({ to: TITLE, kept: 700 });
  const second = placeAfter(search('w'), search('wi'), TITLE, TITLE, first.kept);
  expect(second).toEqual({ to: null, kept: 700 });
  // Read down the results a little, then typed on.
  const third = placeAfter(search('wi'), search('wir'), 300, TITLE, second.kept);
  expect(third).toEqual({ to: TITLE, kept: 700 });
  expect(placeAfter(search('wir'), all, TITLE, TITLE, third.kept)).toEqual({ to: 700, kept: null });
});

it('stays put when the search began at the top, or was only spaces', () => {
  expect(placeAfter(all, search('w'), 0, TITLE, null)).toEqual({ to: null, kept: 0 });
  expect(placeAfter(all, search(' '), 700, TITLE, null)).toEqual({ to: null, kept: null });
});

it('forgets the old place once something else is changed too', () => {
  expect(placeAfter(search('w'), { ...search('w'), tag: 'crime' }, 400, TITLE, 700)).toEqual({ to: TITLE, kept: null });
  expect(placeAfter({ ...search('w'), tag: 'crime' }, all, 400, TITLE, 700)).toEqual({ to: TITLE, kept: null });
});
