import {
  asList, between, canSee, doneFor, goingFromGroup, lastDid, letThemSee, nothingFrom, olderWords, ONLY_YOU_PRIVATE, ONLY_YOU_YET, shownThere, takenBack, whoReads, type Reading, suggestedName, doneHead, doneThemselves, lastHappened, moreTo, onDay, sayTo, tickedBy, tickedWith, tickFor, todoHead, whoIsIn,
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

describe('who can read a note, said at the field', () => {
  const read = (over: Partial<Reading>) => whoReads({ names: ['Rachel'], visibility: 'groups', linked: true, inGroup: true, note: null, rating: null, ...over });

  test('by name, on a group’s list and on one linked to it', () => {
    expect(read({})).toEqual({ says: 'Rachel can read this.', offer: [], seen: true });
    expect(read({ visibility: 'group', linked: false, names: ['Rachel', 'Tom'], rating: 'all' })?.says).toBe('Rachel and Tom can read this and see your rating.');
    expect(read({ names: ['a', 'b', 'c', 'd'] })?.says).toBe('4 people in your groups can read this.');
    expect(read({ visibility: 'group', names: [] })?.seen).toBe(false);
  });

  test('nobody on a private list, whatever was once told', () => {
    expect(read({ visibility: 'private', note: 'none' })).toEqual({ says: ONLY_YOU_PRIVATE, offer: [], seen: false });
    expect(read({ visibility: 'private', note: 'all' })?.says).toMatch(/^You wrote this on a group’s list/);
  });

  test('friends and the public see the rating and never the note', () => {
    expect(read({ visibility: 'friends', linked: false })?.says).toBe('Only you can read this. Friends can see how you rate it, but not this.');
    expect(read({ visibility: 'public' })?.says).toBe('Rachel can read this. Anyone can see how you rate it, but not this.');
  });

  test('nothing is said to somebody in no group', () => {
    expect(read({ linked: false, inGroup: false })).toBeNull();
    expect(read({ linked: false })?.says).toBe(ONLY_YOU_YET);
  });

  test('what is held back is said to be, and can be shown after all', () => {
    expect(read({ note: 'none' })).toEqual({ says: 'Rachel can’t see this note. It’s from before groups could.', offer: ['note'], seen: false });
    expect(read({ note: 'none', rating: 'none' })?.offer).toEqual(['note', 'sentiment']);
    expect(read({ rating: 'none' })?.says).toBe('Rachel can’t see your rating. It’s from before groups could. Rachel can read a note you write now.');
    expect(read({ note: 'example' })).toEqual({ says: 'This came with the example, and only you see it.', offer: [], seen: false });
    expect([letThemSee(['Rachel'], false), letThemSee([], true)]).toEqual(['Let Rachel see it', 'Let my groups see them']);
  });
});

test('the question about older notes counts them', () => {
  expect(olderWords({ notes: 1, ratings: 0 })).toMatch(/You wrote 1 note when we said nobody would see it, so nobody has\. Should groups with the same list see it now\?$/);
  expect(olderWords({ notes: 2, ratings: 3 })).toContain('2 notes and 3 ratings');
});

test('what a group sees of a person’s own list, and what is taken back', () => {
  expect(shownThere(true)).toContain('Nobody there sees anything on yours.');
  expect(shownThere(false)).toContain('with your ratings and notes');
  expect(takenBack(['Rachel and me'])).toContain('no longer shown in “Rachel and me”.');
  expect([['Rachel'], ['Rachel', 'Tom'], ['a', 'b', 'c', 'd']].map(nothingFrom)).toEqual([
    'Nothing from Rachel yet.', 'Nothing from Rachel or Tom yet.', 'Nothing from anybody else yet.',
  ]);
  expect([between('8.7', 1), between('8.7', 2)]).toEqual(['Rated 8.7 out of 10', 'Rated 8.7 out of 10 between 2 of you']);
});

describe('before things are taken off a group’s list', () => {
  const bare = { id: 'a', status: 'todo' as const };
  const full = { id: 'a', status: 'done' as const, note: 'Go early', score: 8.1 };
  const all = () => true;

  test('says what goes, whose words are kept, and who would lose theirs', () => {
    expect(goingFromGroup([full], { alone: false, kept: all })).toBe(
      'It goes from the group’s list, with its tick and comments. Notes and ratings are kept on people’s own lists. Anyone with no list linked to this one loses theirs. Your note and rating stay on your own list. It cannot be undone.',
    );
    expect(goingFromGroup([bare], { alone: false, kept: all })).toBe(
      'It goes from the group’s list, with its comments. Notes and ratings are kept on people’s own lists. Anyone with no list linked to this one loses theirs. It cannot be undone.',
    );
    expect(goingFromGroup([bare], { alone: true, kept: all })).toBe('It goes from the group’s list, with its comments. Your own list stays as it is. It cannot be undone.');
  });

  test('says so where the person has nowhere to keep their own', () => {
    expect(goingFromGroup([{ ...full, score: undefined }], { alone: true, kept: null })).toBe(
      'It goes from the group’s list, with its tick and comments. You have no list linked to this one, so your note goes too. It cannot be undone.',
    );
    expect(goingFromGroup([full], { alone: true, kept: (_, field) => field === 'note' })).toBe(
      'It goes from the group’s list, with its tick and comments. Your note stays on your own list. Your rating goes with it. It cannot be undone.',
    );
  });

  test('for several at once', () => {
    expect(goingFromGroup([full, { ...bare, id: 'b', note: 'Shut on Mondays', dueOn: '2027-02-01' }], { alone: true, kept: (id, field) => field === 'sentiment' || id === 'a' })).toBe(
      'They go from the group’s list, with their ticks, due dates and comments. Your ratings stay on your own list. Not all of your notes can be kept on your own list. It cannot be undone.',
    );
  });
});
