import { beginRating } from '../../rating';
import { clearDue, setDue, setTarget, startAgain } from '../../schedule';
import { addItem, applyRating, createTracker, removeCustomItem, setNote, tick, untick } from '../../tracker';
import type { Collection, Tracker } from '../../types';
import { LONDON, makeList } from '../__fixtures__/lists';
import { rewardsFromTrackerChange } from '../fromTracker';

const list = makeList('l', 3);
const start = createTracker(list);
const at = new Date('2026-06-01T12:00:00.000Z');
const change = (before: Tracker | undefined, after: Tracker, collection: Collection = list) =>
  rewardsFromTrackerChange(before, after, collection, at, LONDON);
const types = (...args: Parameters<typeof change>) => change(...args).map(({ type }) => type);

describe('rewardsFromTrackerChange', () => {
  it('says nothing when nothing changed, or the list is new here', () => {
    expect(change(start, start)).toEqual([]);
    expect(change(undefined, tick(start, 'l-0', at))).toEqual([]);
    expect(change(start, { ...start, queue: [...start.queue].reverse() })).toEqual([]);
  });

  it('sees a tick and its undoing', () => {
    const ticked = tick(start, 'l-0', at);
    const on = { at: at.getTime(), collectionId: 'l', itemId: 'l-0' };
    expect(change(start, ticked)).toEqual([{ type: 'ticked', ...on }]);
    expect(change(ticked, untick(ticked, 'l-0'))).toEqual([{ type: 'unticked', ...on }]);
  });

  it('sees a rating once, and again only if the verdict changes', () => {
    const ticked = tick(start, 'l-0', at);
    const loved = applyRating(ticked, beginRating(ticked.ratings, 'l-0', 'loved'));
    const meh = applyRating(loved, beginRating(loved.ratings, 'l-0', 'meh'));
    expect(types(ticked, loved)).toEqual(['rated']);
    expect(types(loved, applyRating(loved, beginRating(loved.ratings, 'l-0', 'loved')))).toEqual([]);
    expect(types(loved, meh)).toEqual(['rated']);
  });

  it('sees a note written, not one edited or rubbed out, and never its words', () => {
    const noted = setNote(start, 'l-0', 'Secret words');
    expect(types(start, noted)).toEqual(['noted']);
    expect(JSON.stringify(change(start, noted))).not.toContain('Secret');
    expect(types(noted, setNote(noted, 'l-0', 'Other words'))).toEqual([]);
    expect(types(noted, setNote(noted, 'l-0', ''))).toEqual([]);
  });

  it('sees an item added, and a done one removed', () => {
    const added = addItem(start, { id: 'mine', title: 'My title' });
    expect(change(start, added)).toEqual([{ type: 'added-item', at: at.getTime(), collectionId: 'l', itemId: 'mine' }]);
    const done = tick(added, 'mine', at);
    expect(types(done, removeCustomItem(done, 'mine'))).toEqual(['unticked']);
    expect(types(added, removeCustomItem(added, 'mine'))).toEqual([]);
  });

  it('sees dates set and changed, but not cleared', () => {
    const dated = setDue(start, 'l-0', '2026-06-10');
    expect(types(start, dated)).toEqual(['set-due-date']);
    expect(types(dated, setDue(dated, 'l-0', '2026-06-11'))).toEqual(['set-due-date']);
    expect(types(dated, clearDue(dated, 'l-0'))).toEqual([]);
    expect(change(start, setTarget(start, '2026-12-31', at))).toEqual([
      { type: 'set-due-date', at: at.getTime(), collectionId: 'l' },
    ]);
  });

  it.each([
    ['2026-06-10', 9],
    ['2026-06-01', 0],
    ['2026-05-31', null],
  ])('due %s, done on 1 June: %s days early', (due, daysEarly) => {
    const dated = setDue(start, 'l-0', due);
    const met = change(dated, tick(dated, 'l-0', at)).find(({ type }) => type === 'met-due-date');
    expect(met).toEqual(
      daysEarly === null
        ? undefined
        : { type: 'met-due-date', at: at.getTime(), collectionId: 'l', itemId: 'l-0', daysEarly },
    );
  });

  it('judges a due date by the user’s own day', () => {
    // 23:30 UTC on 31 May is already 1 June in London.
    const late = new Date('2026-05-31T23:30:00Z');
    const dated = setDue(start, 'l-0', '2026-05-31');
    const after = tick(dated, 'l-0', late);
    const early = (zone: string) =>
      rewardsFromTrackerChange(dated, after, list, late, zone).some(({ type }) => type === 'met-due-date');
    expect(early('Europe/London')).toBe(false);
    expect(early('America/New_York')).toBe(true);
  });

  describe('finishing', () => {
    const twoDone = tick(tick(start, 'l-0', at), 'l-1', at);
    const allDone = tick(twoDone, 'l-2', at);

    it('notices the last tick', () => {
      expect(change(twoDone, allDone).at(-1)).toEqual({ type: 'completed-list', at: at.getTime(), collectionId: 'l', count: 3 });
      expect(types(allDone, setNote(allDone, 'l-0', 'x'))).toEqual(['noted']);
    });

    it('does not finish a list that only grows, or one of two things', () => {
      expect(types(twoDone, allDone, { ...list, kind: 'record' })).toEqual(['ticked']);
      const short = makeList('s', 2);
      const one = tick(createTracker(short), 's-0', at);
      expect(types(one, tick(one, 's-1', at), short)).toEqual(['ticked']);
    });

    it('marks checklists as repeating, and starting again as one event', () => {
      const shop: Collection = { ...list, kind: 'checklist' };
      expect(change(twoDone, allDone, shop).map((event) => 'repeat' in event && event.repeat)).toEqual([true, true]);
      expect(types(allDone, startAgain(allDone, shop, at), shop)).toEqual(['reset-list']);
      expect(change(twoDone, untick(twoDone, 'l-1'), shop)).toEqual([
        { type: 'unticked', at: at.getTime(), collectionId: 'l', itemId: 'l-1', repeat: true },
      ]);
    });
  });
});
