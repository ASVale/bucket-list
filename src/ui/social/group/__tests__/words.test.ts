import {
  asList, canSee, doneFor, lastDid, suggestedName, doneHead, doneThemselves, lastHappened, moreTo, onDay, sayTo, tickedBy, tickedWith, tickFor, todoHead, whoIsIn,
} from '../words';

const now = new Date(2026, 11, 31, 12);
const on = (month: number, day: number, year = 2026) => new Date(year, month, day, 9).toISOString();
const rachel = { id: 'r', displayName: 'Rachel Marlowe' };
const me = { id: 'me', displayName: 'Alex' };

test('days are said the short way', () => {
  expect([on(11, 31), on(11, 30), on(11, 28), on(2, 14, 2025)].map((at) => onDay(at, now))).toEqual(['today', 'yesterday', '28 Dec', '14 Mar 2025']);
});

test('who ticked it, by first name', () => {
  expect(tickedBy({ by: rachel, at: on(11, 28) }, 'me', now)).toBe('ticked by Rachel, 28 Dec');
  expect(tickedBy({ by: me, at: on(11, 31) }, 'me', now)).toBe('ticked by you, today');
  expect(tickedBy({ by: null, at: on(11, 2) }, 'me', now)).toBe('ticked by someone, 2 Dec');
});

test('for one, two and more', () => {
  expect([1, 2, 3].map(doneFor)).toEqual(['Done', 'Done for both of you', 'Done for everyone']);
  expect([1, 2, 20].map(tickFor)).toEqual(['Tick it off', 'Tick it off for both of you', 'Tick it off for everyone']);
});

test('who has done it themselves, you first', () => {
  const others = ['Tom', 'Priya', 'Wren'].map((displayName) => ({ id: displayName, displayName }));
  expect(doneThemselves([], 'me')).toBe('');
  expect(doneThemselves([rachel], 'me')).toBe('Rachel has done this');
  expect(doneThemselves([me], 'me')).toBe('You have done this');
  expect(doneThemselves([rachel, me], 'me')).toBe('You and Rachel have done this');
  expect(doneThemselves([rachel, ...others, me], 'me')).toBe('You, Rachel and 3 others have done this');
});

test('the two parts of a list in its own words', () => {
  expect(todoHead({ todo: 'to try' })).toBe('To try');
  expect(['eaten at', 'visited', 'watched', ''].map((done) => doneHead({ done }))).toEqual(['Been', 'Been', 'Watched', 'Done']);
  expect([moreTo(13, { todo: 'to try' }), moreTo(4, { todo: 'need' })]).toEqual(['13 more to try', '4 more']);
});

test('who would read it, and who is in it', () => {
  expect([[], ['Rachel'], ['Rachel', 'Tom'], ['a', 'b', 'c']].map(sayTo)).toEqual([
    'Say something about it', 'Say something to Rachel', 'Say something to Rachel and Tom', 'Say something to everyone',
  ]);
  expect([[], ['Rachel'], ['a', 'b', 'c', 'd']].map(whoIsIn)).toEqual(['Just you so far', 'You and Rachel', 'You, a, b and 2 others']);
  expect([[], ['Rachel'], ['a', 'b', 'c']].map(canSee)).toEqual(['Whoever joins will see it', 'Rachel can see it now', 'Everyone can see it now']);
  expect([tickedWith('Rachel and me'), tickedWith(null)]).toEqual(['Ticked with Rachel and me', 'Ticked with a group']);
});

test('the last thing that happened on a list', () => {
  const list = { items: [{ id: 'a', title: 'The Harp' }, { id: 'b', title: 'The Dove' }] };
  const ticks = { a: { by: me, at: on(11, 2) }, b: { by: rachel, at: on(11, 28) }, gone: { by: me, at: on(11, 1) } };
  expect(lastHappened({ list, ticks }, me, 'me')).toEqual({ kind: 'ticked', who: 'Rachel', what: 'The Dove', at: on(11, 28) });
  expect(lastHappened({ list, ticks: {} }, me, 'me')).toEqual({ kind: 'added', who: 'You' });
  expect(lastHappened(undefined, null, 'me')).toEqual({ kind: 'added', who: 'Someone' });
});

test('a group is offered a name from who is in it', () => {
  expect(suggestedName(['Rachel'])).toBe('Rachel and me');
  expect(suggestedName(['Rachel', 'Tom'])).toBe('Rachel, Tom and me');
  expect(suggestedName([])).toBeNull();
  expect(suggestedName(['a', 'b', 'c'])).toBeNull();
});

test('a list is not called a list twice', () => {
  expect(asList('London pubs')).toBe('London pubs list');
  expect(asList('Shopping list')).toBe('Shopping list');
});

test('under a friend is the last thing they did', () => {
  const at = '2026-12-28T12:00:00Z';
  const now = new Date('2026-12-31T12:00:00Z');
  const list = { id: 'pubs', title: 'London pubs', wording: { done: 'visited', todo: 'to visit', noun: 'pub' } };
  const person = { id: 'r' };
  expect(lastDid({ id: '1', kind: 'ticked', at, person, list, item: { id: 'x', title: 'The Harp' } } as never, now)).toBe('Visited The Harp, 28 Dec');
  expect(lastDid({ id: '2', kind: 'completed', at, person, list } as never, now)).toBe('Finished London pubs, 28 Dec');
  expect(lastDid(undefined, now)).toBeNull();
});
