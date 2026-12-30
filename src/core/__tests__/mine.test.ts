import { applyRating, asExample, beginRating, claim, createTracker, examplesOn, markUntouched, ownProgress, ownTrackers, setNote, tick, tickedByAnother, untick, type Collection } from '..';

const list: Collection = {
  id: 'l', title: 'L', kind: 'queue', formId: 'plain', ranked: true,
  wording: { done: 'done', todo: 'to do', noun: 'thing' },
  items: ['a', 'b', 'c', 'd'].map((id) => ({ id, title: id })),
};
const seed = { done: [
  { itemId: 'a', doneAt: '2026-01-01T12:00:00.000Z', sentiment: 'loved' as const, note: 'Lovely' },
  { itemId: 'b', doneAt: '2026-02-01T12:00:00.000Z' },
] };
const shipped = asExample(createTracker(list, seed));
const done = (tracker: typeof shipped) => Object.values(tracker.entries).filter((one) => one.status === 'done').map((one) => one.itemId);
const at = new Date('2026-12-29T12:00:00.000Z');

it('counts nothing that came with the example, unless asked to', () => {
  expect(examplesOn(shipped)).toBe(2);
  expect(done(shipped)).toEqual(['a', 'b']);
  expect(done(ownProgress(shipped))).toEqual([]);
  expect(done(ownProgress(shipped, true))).toEqual(['a', 'b']);
});

it('never counts what somebody else ticked in a group', () => {
  const both = tickedByAnother(tick(tick(shipped, 'c', at), 'd', at), 'd');
  expect(done(ownProgress(both))).toEqual(['c']);
  expect(done(ownProgress(both, true))).toEqual(['a', 'b', 'c']);
});

it('gives the same object for the same tracker, and the tracker itself when it is all theirs', () => {
  expect(ownProgress(shipped)).toBe(ownProgress(shipped));
  const all = { l: shipped };
  expect(ownTrackers(all)).toBe(ownTrackers(all));
  const mine = tick(createTracker(list), 'a', at);
  expect(ownProgress(mine)).toBe(mine);
});

describe('an example becomes theirs', () => {
  const after = (next: typeof shipped, itemId?: string) => done(ownProgress(claim(shipped, next, itemId)));
  it('when it is un-ticked and ticked again', () => {
    const off = claim(shipped, untick(shipped, 'a'));
    expect(done(ownProgress(claim(off, tick(off, 'a', at))))).toEqual(['a']);
  });
  it('when it is given a rating or a note, and only that one', () => {
    expect(after(applyRating(shipped, beginRating(shipped.ratings, 'b', 'meh')))).toEqual(['b']);
    expect(after(setNote(shipped, 'a', 'My own words'))).toEqual(['a']);
  });
  it('when it is rated the same as it was, since they said so', () => {
    expect(after(applyRating(shipped, beginRating(shipped.ratings, 'a', 'loved')), 'a')).toEqual(['a']);
  });
  it('but not when saving changes nothing', () => {
    expect(after(setNote(shipped, 'a', 'Lovely'))).toEqual([]);
  });
});

it('knows the examples on a list saved before they were marked, and leaves the rest', () => {
  let old = tick(createTracker(list, seed), 'c', at);
  expect(done(ownProgress(markUntouched(old, seed)))).toEqual(['c']);
  old = setNote(old, 'b', 'Mine');
  expect(done(ownProgress(markUntouched(old, seed)))).toEqual(['b', 'c']);
  expect(done(ownProgress(markUntouched(tick(untick(old, 'a'), 'a', at), seed)))).toEqual(['a', 'b', 'c']);
});
