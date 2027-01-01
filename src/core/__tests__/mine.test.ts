import { applyRating, asExample, beginRating, claim, createTracker, examplesOn, isUntouchedExample, markUntouched, ownProgress, ownTrackers, setNote, tick, tickedByAnother, untick, type Collection, type Tracker } from '..';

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

describe('an example that nobody has touched', () => {
  const due = { due: [{ itemId: 'c', on: '2026-12-20' }, { itemId: 'd', on: '2026-12-25', at: '10:00' }] };
  const comes = (days: number) => ({
    collection: list,
    tracker: asExample(createTracker(list, { ...seed, due: due.due.map((one) => ({ ...one, on: new Date(Date.parse(one.on) + days * 86_400_000).toISOString().slice(0, 10) })) })),
  });
  const meta = { origin: 'sample', visibility: 'groups', archived: false };
  const ask = (change: Partial<{ collection: Collection; tracker: Tracker; meta: typeof meta }> = {}, pinned = false) =>
    isUntouchedExample({ ...comes(0), meta, ...change }, comes(9), pinned);
  const { tracker } = comes(0);

  it('is one as it came, however long ago', () => {
    expect(ask()).toBe(true);
    // Read back from the device it is not the same object, and a thing once opened may have an empty entry.
    expect(ask(JSON.parse(JSON.stringify({ tracker, collection: list })))).toBe(true);
  });

  it.each<[string, Parameters<typeof ask>[0]]>([
    ['pictured, noted or dated', { tracker: setNote(tracker, 'c', 'Soon') }],
    ['ticked', { tracker: tick(tracker, 'c', at) }],
    ['un-ticked', { tracker: untick(tracker, 'a') }],
    ['noted on what came done', { tracker: claim(tracker, setNote(tracker, 'a', 'Mine')) }],
    ['put in another order', { tracker: { ...tracker, queue: ['d', 'c'] } }],
    ['given another day for one thing', { tracker: { ...tracker, entries: { ...tracker.entries, c: { itemId: 'c', status: 'todo', due: { on: '2026-12-21' } } } } }],
    ['given another time', { tracker: { ...tracker, entries: { ...tracker.entries, d: { itemId: 'd', status: 'todo', due: { on: '2026-12-25' } } } } }],
    ['cleared of one day', { tracker: { ...tracker, entries: { ...tracker.entries, c: { itemId: 'c', status: 'todo' } } } }],
    ['given a day to finish by', { tracker: { ...tracker, target: { finishBy: '2027-01-01', setOn: '2026-12-01' } } }],
    ['renamed', { collection: { ...list, title: 'Mine' } }],
    ['shorter', { collection: { ...list, items: list.items.slice(1) } }],
    ['archived', { meta: { ...meta, archived: true } }],
    ['private', { meta: { ...meta, visibility: 'private' } }],
    ['made their own', { meta: { ...meta, origin: 'own' } }],
  ])('is not one that was %s', (_, change) => expect(ask(change)).toBe(false));

  it('is not one that is pinned, or that the app does not come with', () => {
    expect(ask({}, true)).toBe(false);
    expect(isUntouchedExample({ ...comes(0), meta }, undefined, false)).toBe(false);
  });
});
