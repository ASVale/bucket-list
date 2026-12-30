import {
  addVisit, allPicturesOf, asExample, canVisit, claim, createTracker, editVisit, ownProgress, paceFor, picturesDropped, picturesIn, removeVisit,
  startAgain, statsOf, tick, toViews, untick, VISIT_LIMITS, visitsOf, withoutPictures, type Collection, type ItemPicture, type Visit,
} from '..';

const at = new Date('2026-01-10T12:00:00Z');
const list: Collection = {
  id: 'l', title: 'L', kind: 'queue', formId: 'plain', ranked: false, wording: { done: 'visited', todo: 'to visit', noun: 'pub' },
  items: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }],
};
const picture = (letter: string): ItemPicture => ({ id: letter.repeat(32), width: 400, height: 300, crop: { x: 0, y: 0, side: 1 }, addedAt: at.toISOString() });
const visit = (id: string, day: string, more: Partial<Visit> = {}): Visit => ({ id, at: `${day}T12:00:00.000Z`, ...more });
const done = tick(createTracker(list), 'a', at);
const viewOf = (tracker: typeof done) => toViews(list, tracker).find(({ id }) => id === 'a')!;

describe('going back', () => {
  it('puts visits in order of day, whatever order they were written in', () => {
    const tracker = [visit('v2', '2026-05-01'), visit('v1', '2026-03-01', { note: ' Rain ' }), visit('v3', '2026-05-01')]
      .reduce((now, one) => addVisit(now, 'a', one), done);
    expect(viewOf(tracker).visits!.map(({ at: day, note }) => [day.slice(0, 10), note])).toEqual([
      ['2026-03-01', 'Rain'], ['2026-05-01', undefined], ['2026-05-01', undefined],
    ]);
    expect(viewOf(tracker).doneAt).toBe(at.toISOString());
    // The same array each time, so that a row is not drawn again for nothing.
    expect(viewOf(tracker).visits).toBe(viewOf(tracker).visits);
    expect(viewOf(done)).not.toHaveProperty('visits');
  });

  it('is only for things that are done, and only so many times', () => {
    expect(canVisit(done.entries.b)).toBe(false);
    expect(addVisit(done, 'b', visit('v', '2026-03-01'))).toBe(done);
    let full = done;
    for (let n = 0; n < VISIT_LIMITS.perItem; n++) full = addVisit(full, 'a', visit(`v${n}`, '2026-03-01'));
    expect(viewOf(full).visits).toHaveLength(50);
    expect(canVisit(full.entries.a)).toBe(false);
    expect(addVisit(full, 'a', visit('more', '2026-03-01'))).toBe(full);
  });

  it('refuses a day that makes no sense, and an id used already', () => {
    expect(addVisit(done, 'a', { id: 'v', at: 'soon' })).toBe(done);
    const once = addVisit(done, 'a', visit('v', '2026-03-01'));
    expect(addVisit(once, 'a', visit('v', '2026-04-01'))).toBe(once);
    expect(editVisit(once, 'a', 'v', { at: 'never' })).toBe(once);
    expect(editVisit(once, 'a', 'x', { note: 'n' })).toBe(once);
    expect(removeVisit(once, 'a', 'x')).toBe(once);
  });

  it('cuts a comment to the length of a note without splitting a symbol', () => {
    const { note } = viewOf(addVisit(done, 'a', visit('v', '2026-03-01', { note: '🍺'.repeat(3000) }))).visits![0]!;
    expect([...note!]).toHaveLength(2000);
    expect(note!.endsWith('🍺')).toBe(true);
  });

  it('can be changed, moved and taken off', () => {
    const two = addVisit(addVisit(done, 'a', visit('v1', '2026-03-01', { note: 'n' })), 'a', visit('v2', '2026-04-01'));
    const moved = editVisit(two, 'a', 'v1', { at: '2026-06-01T12:00:00.000Z', note: '  ' });
    expect(visitsOf(moved.entries.a).map(({ id }) => id)).toEqual(['v2', 'v1']);
    expect(visitsOf(moved.entries.a)[1]).not.toHaveProperty('note');
    const none = removeVisit(removeVisit(moved, 'a', 'v1'), 'a', 'v2');
    expect(none.entries.a).toEqual(done.entries.a);
  });

  it('passes over damaged ones', () => {
    const visits = [null, 'x', { id: 'v' }, { id: 'v', at: 'x' }, visit('ok', '2026-03-01', { picture: { id: '../x' } as ItemPicture })] as Visit[];
    expect(visitsOf({ itemId: 'a', status: 'done', visits })).toEqual([visit('ok', '2026-03-01')]);
    expect(visitsOf({ itemId: 'a', status: 'done', visits: 'x' as never })).toEqual([]);
  });

  it('is not another tick', () => {
    const again = addVisit(done, 'a', visit('v', '2026-03-01'));
    expect(statsOf(toViews(list, again))).toEqual(statsOf(toViews(list, done)));
    const target = { finishBy: '2026-12-31', setOn: '2026-01-01' };
    expect(paceFor(again, target, at)).toEqual(paceFor(done, target, at));
  });

  it('is kept when the tick is undone or the list started again, but not shown until it is ticked again', () => {
    const again = addVisit(done, 'a', visit('v', '2026-03-01', { note: 'n' }));
    const back = untick(again, 'a');
    expect(viewOf(back)).not.toHaveProperty('visits');
    expect(viewOf(tick(back, 'a', at)).visits).toHaveLength(1);
    expect(startAgain(again, { ...list, kind: 'checklist' }, at).entries.a!.visits).toHaveLength(1);
  });

  it('makes an example the person’s own', () => {
    const shipped = asExample(done);
    expect(ownProgress(shipped).entries.a).toBeUndefined();
    expect(ownProgress(claim(shipped, addVisit(shipped, 'a', visit('v', '2026-03-01')))).entries.a).toBeDefined();
  });
});

it('counts the pictures of visits wherever pictures are counted', () => {
  const had = { l: addVisit(done, 'a', visit('v', '2026-03-01', { note: 'n', picture: picture('c') })) };
  expect(allPicturesOf(had.l.entries.a)).toEqual([picture('c')]);
  expect(picturesIn(had)).toEqual(new Set(['c'.repeat(32)]));
  expect(picturesDropped(had, { l: removeVisit(had.l, 'a', 'v') })).toEqual(['c'.repeat(32)]);
  const bare = withoutPictures(had);
  expect(picturesIn(bare).size).toBe(0);
  expect(viewOf(bare.l!).visits).toEqual([visit('v', '2026-03-01', { note: 'n' })]);
});
