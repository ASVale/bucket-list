import {
  addItem, createTracker, doNext, hasShortlist, nextUp, reconcile, removeCustomItem, reorderTracker, setNote, shortlist, statsOf,
  tick, toViews, unshortlist, untick, withShortlist, withShortlistDates, type Collection, type ItemView, type ListKind, type Tracker,
} from '..';

const at = new Date('2026-12-30T12:00:00Z');
const listOf = (kind: ListKind): Collection => ({
  id: 'l', title: 'L', kind, formId: 'plain', ranked: false, wording: { done: 'been', todo: 'to visit', noun: 'place' },
  items: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, title: id.toUpperCase() })),
});
const set = listOf('set');
const views = (tracker: Tracker, list = set) => toViews(list, tracker);
const chosen = (tracker: Tracker, list = set) => views(tracker, list).filter((one) => one.shortlisted).map(({ id }) => id);
const rest = (tracker: Tracker, list = set) =>
  views(tracker, list).filter((one) => one.status === 'todo' && !one.shortlisted).map(({ id }) => id);
const start = createTracker(set, { queueFirst: ['d', 'b'] });

describe('the shortlist', () => {
  it('is kept on ready-made sets and nowhere else', () => {
    const kinds: ListKind[] = ['set', 'queue', 'record', 'journey', 'checklist'];
    expect(kinds.filter((kind) => hasShortlist({ kind }))).toEqual(['set']);
    for (const kind of kinds.slice(1)) {
      const list = listOf(kind);
      const tracker = createTracker(list, { queueFirst: ['d'] });
      expect(tracker).not.toHaveProperty('shortlist');
      expect(chosen(tracker, list)).toEqual(['d', 'a', 'b', 'c', 'e']);
      expect(rest(tracker, list)).toEqual([]);
      expect(shortlist(tracker, list, 'a')).toBe(tracker);
      expect(unshortlist(tracker, list, 'a')).toBe(tracker);
      expect(doNext(tracker, list, 'c')).not.toHaveProperty('shortlist');
    }
  });

  it('comes first, then the rest, then what is done, ranked straight through', () => {
    const tracker = tick(start, 'a', at);
    expect(views(tracker).map(({ id, rank }: ItemView) => [id, rank])).toEqual([['d', 1], ['b', 2], ['c', 3], ['e', 4], ['a', undefined]]);
    expect(nextUp(views(tracker))!.id).toBe('d');
    expect(nextUp(views(createTracker(set)))!.id).toBe('a');
    expect(statsOf(views(tracker))).toEqual({ total: 5, done: 1, todo: 4, percent: 20 });
  });

  it('takes a thing at its foot, and gives it back to where the set has it', () => {
    const more = shortlist(start, set, 'c');
    expect(chosen(more)).toEqual(['d', 'b', 'c']);
    expect(shortlist(more, set, 'c')).toBe(more);
    const less = unshortlist(unshortlist(more, set, 'b'), set, 'd');
    expect(chosen(less)).toEqual(['c']);
    expect(rest(less)).toEqual(['a', 'b', 'd', 'e']);
    expect(unshortlist(less, set, 'e')).toBe(less);
    expect(chosen(shortlist(createTracker(set), set, 'e'))).toEqual(['e']);
  });

  it('will not take what is done or what is not there', () => {
    const tracker = tick(start, 'a', at);
    expect(shortlist(tracker, set, 'a')).toBe(tracker);
    expect(shortlist(tracker, set, 'nowhere')).toBe(tracker);
    expect(doNext(tracker, set, 'a')).toBe(tracker);
  });

  it('is joined by whatever is made next', () => {
    expect(chosen(doNext(start, set, 'e'))).toEqual(['e', 'd', 'b']);
    expect(chosen(doNext(start, set, 'b'))).toEqual(['b', 'd']);
  });

  it('is left by a tick, and joined again when the tick is undone', () => {
    const ticked = tick(tick(start, 'd', at), 'e', at);
    expect(chosen(ticked)).toEqual(['b']);
    expect(chosen(untick(ticked, 'd'))).toEqual(['d', 'b']);
    expect(chosen(untick(ticked, 'e'))).toEqual(['e', 'b']);
  });

  it('has what they typed in from the start', () => {
    const tracker = addItem(start, { id: 'x', title: 'X' });
    expect(chosen(tracker)).toEqual(['d', 'b', 'x']);
    expect(removeCustomItem(tracker, 'x').shortlist).toEqual(['d', 'b']);
  });

  it('is dragged into order without disturbing the rest', () => {
    const tracker = reorderTracker(start, ['b', 'd']);
    expect(chosen(tracker)).toEqual(['b', 'd']);
    expect(rest(tracker)).toEqual(['a', 'c', 'e']);
  });

  it('is given to a saved set that had none', () => {
    const { shortlist: _none, ...old } = addItem(tick(setNote(start, 'c', 'n'), 'd', at), { id: 'x', title: 'X' });
    expect(withShortlist(set, old, ['d', 'b', 'nowhere']).shortlist).toEqual(['b', 'x']);
    expect(reconcile(set, old).shortlist).toEqual(['x']);
    expect(withShortlist(listOf('queue'), old, ['b'])).toBe(old);
    expect(withShortlist(set, start, ['a'])).toBe(start);
    // Without one yet, what they typed is still first.
    expect(chosen(old)).toEqual(['x']);
  });

  describe('has the day a thing was put on it', () => {
    const [mon, tue, wed] = ['2027-01-04', '2027-01-05', '2027-01-06'].map((day) => new Date(`${day}T09:00:00Z`));
    /** One change to a list, as the store makes it. */
    const then = (before: Tracker, change: (tracker: Tracker) => Tracker, when: Date, list = set) =>
      withShortlistDates(list, before, change(before), when);
    const withC = then(start, (now) => shortlist(now, set, 'c'), mon!);

    it('for each way of putting it there, and never for what was there already', () => {
      expect(withC.shortlistedAt).toEqual({ c: mon!.toISOString() });
      const more = then(then(withC, (now) => doNext(now, set, 'e'), tue!), (now) => addItem(now, { id: 'x', title: 'X' }), wed!);
      expect(more.shortlistedAt).toEqual({ c: mon!.toISOString(), e: tue!.toISOString(), x: wed!.toISOString() });
      // On it already, with or without a date: moving it up is not a new wait.
      const moved = then(then(more, (now) => doNext(now, set, 'c'), wed!), (now) => doNext(now, set, 'b'), wed!);
      expect(moved.shortlistedAt).toEqual(more.shortlistedAt);
    });

    it('through being done and undone', () => {
      const done = then(withC, (now) => tick(now, 'c', tue!), tue!);
      expect(done.shortlist).not.toContain('c');
      expect(done.shortlistedAt).toEqual({ c: mon!.toISOString() });
      expect(then(done, (now) => untick(now, 'c'), wed!).shortlistedAt).toEqual({ c: mon!.toISOString() });
      // Done without ever being on it, or with no known date: undoing that does not make one up.
      for (const id of ['a', 'd']) {
        const ticked = then(start, (now) => tick(now, id, tue!), tue!);
        expect(then(ticked, (now) => untick(now, id), wed!)).not.toHaveProperty('shortlistedAt');
      }
    });

    it('until it is taken off or away, and afresh if it is put back', () => {
      const off = then(withC, (now) => unshortlist(now, set, 'c'), tue!);
      expect(off).not.toHaveProperty('shortlistedAt');
      expect(then(off, (now) => shortlist(now, set, 'c'), wed!).shortlistedAt).toEqual({ c: wed!.toISOString() });
      const typed = then(start, (now) => addItem(now, { id: 'x', title: 'X' }), mon!);
      const typedAndDone = then(typed, (now) => tick(now, 'x', tue!), tue!);
      for (const one of [typed, typedAndDone]) expect(then(one, (now) => removeCustomItem(now, 'x'), wed!)).not.toHaveProperty('shortlistedAt');
    });

    it('on ready-made sets only, and only when something changed', () => {
      const queue = listOf('queue');
      expect(then(createTracker(queue), (now) => doNext(now, queue, 'c'), mon!, queue)).not.toHaveProperty('shortlistedAt');
      const noted = setNote(withC, 'c', 'n');
      expect(withShortlistDates(set, withC, noted, tue!)).toBe(noted);
      expect(withShortlistDates(set, withC, withC, tue!)).toBe(withC);
    });
  });

  it('forgets what has left the set or been done elsewhere', () => {
    expect(reconcile(set, { ...start, shortlist: ['gone', 'b'] }).shortlist).toEqual(['b']);
    expect(reconcile(set, start)).toBe(start);
  });
});
