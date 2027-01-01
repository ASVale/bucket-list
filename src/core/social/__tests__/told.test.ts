import { claim } from '../../mine';
import { beginRating, scoreOf } from '../../rating';
import { startAgain } from '../../schedule/rounds';
import { applyRating, createTracker, setNote, tick, untick } from '../../tracker';
import type { Collection, Entry, Sentiment, Tracker, Visibility } from '../../types';
import { follow, letGo, link, personalCopy, setWhoSees, withoutList, type Shelf } from '../groupLists';
import { answerHeld, holdBack, isTold, tell, unasked, wordsForGroup } from '../told';

const NOW = new Date('2026-12-31T12:00:00.000Z');
const collection = (id: string, kind: Collection['kind'] = 'queue'): Collection => ({
  id, title: id, kind, formId: 'plain', ranked: false, wording: { done: 'visited', todo: 'to visit', noun: 'pub' },
  items: ['dove', 'mayflower', 'angel', 'swan'].map((one) => ({ id: one, title: one })),
});
const rate = (sentiment: Sentiment, id: string) => (one: Tracker) => applyRating(one, beginRating(one.ratings, id, sentiment));
const note = (id: string, text: string) => (one: Tracker) => setNote(one, id, text);

/** `mine` is one's own list; `ours` and `theirs` are two groups' lists made from it, linked to it. */
class Two {
  shelf: Shelf;
  constructor(visibility: Visibility = 'groups', links: { ours?: string | null; theirs?: string | null } = { ours: 'mine', theirs: 'mine' }) {
    const lists = { mine: collection('mine'), ours: collection('ours'), theirs: collection('theirs') };
    const group = (groupId: string, personalId: string | null | undefined) =>
      ({ visibility: 'group' as const, groupId, originId: 'mine', ...(personalId !== undefined && { personalId }) });
    this.shelf = {
      lists,
      trackers: { mine: createTracker(lists.mine), ours: createTracker(lists.ours), theirs: createTracker(lists.theirs) },
      meta: { mine: { visibility }, ours: group('g1', links.ours), theirs: group('g2', links.theirs) },
    };
  }
  /** As the list store does it: what the person changes is claimed, then followed. */
  change(id: string, to: (tracker: Tracker) => Tracker, itemId?: string) {
    const was = this.shelf.trackers[id];
    const shelf = { ...this.shelf, trackers: { ...this.shelf.trackers, [id]: claim(was, to(was), itemId) } };
    this.shelf = { ...shelf, trackers: follow(shelf, id, was, NOW) };
    return this;
  }
  tick(id: string, item: string) {
    return this.change(id, (one) => tick(one, item, NOW));
  }
  sees(visibility: Exclude<Visibility, 'group'>) {
    this.shelf = setWhoSees(this.shelf, 'mine', visibility, NOW);
    return this;
  }
  entry(id: string, item: string) {
    return this.shelf.trackers[id].entries[item];
  }
  /** What a group is told, as the backend asks it. */
  told(id: 'ours' | 'theirs') {
    const { trackers, meta } = this.shelf;
    const own = meta[id].personalId === 'mine' && meta.mine && meta.mine.visibility !== 'private' ? trackers.mine : null;
    return wordsForGroup(trackers[id], own);
  }
}

describe('what a group is told', () => {
  it('is what is written on its list, and on one’s own that is linked to it', () => {
    const two = new Two().tick('mine', 'dove').change('mine', rate('loved', 'dove'), 'dove').change('mine', note('swan', 'Has a garden'));
    two.change('ours', note('angel', 'Shut on Mondays'));
    expect(two.told('ours')).toEqual({ dove: { sentiment: 'loved', score: 10 }, swan: { note: 'Has a garden' }, angel: { note: 'Shut on Mondays' } });
  });

  it('is not what was written in another group', () => {
    const two = new Two().change('ours', note('angel', 'For us'));
    expect(two.entry('mine', 'angel')).toMatchObject({ note: 'For us', copied: ['note'] });
    expect(two.entry('theirs', 'angel')).toBeUndefined();
    expect(two.told('theirs')).toEqual({});
    // Said again on their own list, it is for both.
    two.change('mine', note('angel', 'For everybody'));
    expect(two.told('ours')).toEqual({ angel: { note: 'For everybody' } });
    expect(two.told('theirs')).toEqual({ angel: { note: 'For everybody' } });
  });

  it('is never a picture, a visit, or what came with an example', () => {
    const two = new Two().change('mine', (one) => {
      const seeded = setNote(tick(one, 'dove', NOW), 'dove', 'Invented');
      return { ...seeded, entries: { ...seeded.entries, dove: { ...seeded.entries.dove, from: 'example', visits: [{ id: 'v', at: NOW.toISOString(), note: 'Again' }] } } };
    });
    expect(two.told('ours')).toEqual({});
    two.change('mine', (one) => ({ ...one, entries: { ...one.entries, swan: { itemId: 'swan', status: 'done', visits: [{ id: 'v', at: NOW.toISOString(), note: 'Again' }] } } }));
    expect(two.told('ours')).toEqual({});
  });

  it('has the score it has on the list it was rated on', () => {
    const two = new Two().tick('mine', 'dove').tick('mine', 'angel').change('mine', rate('liked', 'dove'), 'dove').change('mine', rate('liked', 'angel'), 'angel');
    const { ratings } = two.shelf.trackers.mine;
    expect(two.told('ours').dove.score).toBe(scoreOf(ratings, 'dove'));
    expect(two.told('ours').angel.score).toBe(scoreOf(ratings, 'angel'));
  });
});

describe('a Private list', () => {
  it('is still ticked by the group, and gives it nothing', () => {
    const two = new Two('private').tick('mine', 'dove').change('mine', rate('loved', 'dove'), 'dove').change('mine', note('swan', 'Mine alone'));
    two.tick('ours', 'dove').tick('ours', 'mayflower').tick('ours', 'swan').change('mine', note('mayflower', 'Also mine'));
    expect(two.entry('mine', 'mayflower')).toMatchObject({ status: 'done', viaGroup: 'ours' });
    for (const id of ['ours', 'theirs'] as const) {
      expect(two.told(id)).toEqual({});
      expect(JSON.stringify(two.shelf.trackers[id])).not.toMatch(/Mine alone|Also mine|loved":\["dove/);
      expect(two.entry(id, 'dove')?.sentiment).toBeUndefined();
    }
  });

  it('gets what is written on the group’s, one way', () => {
    const two = new Two('private').tick('ours', 'dove').change('ours', rate('meh', 'dove'), 'dove').change('ours', note('dove', 'Too loud'));
    expect(two.entry('mine', 'dove')).toMatchObject({ note: 'Too loud', sentiment: 'meh' });
    two.change('mine', note('dove', 'And the beer was off'));
    expect(two.told('ours')).toEqual({ dove: { note: 'Too loud', sentiment: 'meh', score: 4 } });
  });

  it('made so later, takes back what came from it and nothing that was written on the group’s', () => {
    const two = new Two().tick('ours', 'dove').tick('ours', 'swan')
      .change('mine', rate('loved', 'dove'), 'dove').change('mine', note('dove', 'From mine'))
      .change('ours', rate('liked', 'swan'), 'swan').change('ours', note('swan', 'From ours'));
    expect(Object.keys(two.told('ours')).sort()).toEqual(['dove', 'swan']);
    two.sees('private');
    expect(two.told('ours')).toEqual({ swan: { note: 'From ours', sentiment: 'liked', score: 7 } });
    expect(two.entry('ours', 'dove')).toMatchObject({ status: 'done' });
    expect(two.entry('ours', 'dove')).not.toHaveProperty('note');
    expect(two.shelf.trackers.ours.ratings).toEqual({ loved: [], liked: ['swan'], meh: [] });
    // Nothing of theirs is lost to them, and all of it goes back when they say so.
    expect(two.entry('mine', 'dove')).toMatchObject({ note: 'From mine', sentiment: 'loved' });
    expect(two.sees('friends').told('ours').dove).toEqual({ note: 'From mine', sentiment: 'loved', score: 10 });
  });

  it('is told of nothing it was not, when the choice is between friends and everyone', () => {
    const two = new Two().change('mine', note('dove', 'x'));
    const { trackers } = two.shelf;
    expect(two.sees('friends').sees('public').shelf.trackers).toBe(trackers);
  });

  it('is linked again to a group it was kept apart from, once it is anything but Private', () => {
    const two = new Two('private', { ours: null, theirs: 'mine' }).tick('ours', 'dove').change('mine', note('swan', 'Hello'));
    expect(two.entry('mine', 'dove')).toBeUndefined();
    two.sees('groups');
    expect(two.shelf.meta.ours.personalId).toBe('mine');
    expect(two.entry('mine', 'dove')).toMatchObject({ status: 'done', viaGroup: 'ours' });
    expect(two.told('ours')).toEqual({ swan: { note: 'Hello' } });
  });
});

describe('what was written before groups could see it', () => {
  const old = () => {
    const two = new Two();
    const { mine } = two.shelf.trackers;
    two.shelf.trackers.mine = holdBack(setNote(rate('loved', 'dove')(tick(mine, 'dove', NOW)), 'dove', 'Between us'));
    return two;
  };

  it('is told to nobody until they say so', () => {
    const two = old();
    expect(unasked(two.shelf.trackers.mine)).toEqual({ notes: 1, ratings: 1 });
    expect(two.told('ours')).toEqual({});
    two.tick('ours', 'dove');
    // It is on the group's list for them to see, and held back there too.
    expect(two.entry('ours', 'dove')).toMatchObject({ note: 'Between us', held: { note: 'unasked', sentiment: 'unasked' } });
    expect(two.told('ours')).toEqual({});
    two.change('mine', (one) => answerHeld(one, true));
    expect(two.told('ours')).toEqual({ dove: { note: 'Between us', sentiment: 'loved', score: 10 } });
  });

  it('stays theirs for good if they keep it, and is not asked about again', () => {
    const two = old().change('mine', (one) => answerHeld(one, false));
    expect(unasked(two.shelf.trackers.mine)).toEqual({ notes: 0, ratings: 0 });
    two.change('mine', (one) => answerHeld(one, true));
    expect(two.told('ours')).toEqual({});
    // Adding to it does not tell anybody what was there.
    two.change('mine', note('dove', 'Between us. And again.'));
    expect(two.told('ours')).toEqual({});
    // A new rating, or a new note where there was none, is new.
    two.change('mine', rate('meh', 'dove'), 'dove');
    expect(two.told('ours')).toEqual({ dove: { sentiment: 'meh', score: 4 } });
    two.change('mine', note('dove', '')).change('mine', note('dove', 'Fresh'));
    expect(two.told('ours').dove).toMatchObject({ note: 'Fresh' });
  });

  it('can be told one at a time', () => {
    const two = old().change('mine', (one) => tell(answerHeld(one, false), 'dove', 'note'));
    expect(two.told('ours')).toEqual({ dove: { note: 'Between us' } });
  });

  it('is still held back once un-ticked, or at the start of another round', () => {
    const { mine } = old().shelf.trackers;
    expect(isTold(untick(mine, 'dove').entries.dove, 'note')).toBe(false);
    expect(startAgain(mine, collection('mine', 'checklist'), NOW).entries.dove).toMatchObject({ note: 'Between us', held: { note: 'unasked' } });
  });

  it('is nothing that came with an example', () => {
    const tracker = setNote(createTracker(collection('mine')), 'dove', 'Invented');
    tracker.entries.dove.from = 'example';
    expect(holdBack(tracker)).toBe(tracker);
  });
});

describe('when the lists part', () => {
  it('leaves what was written on the other with the person, and with no group', () => {
    const two = new Two().tick('ours', 'dove').change('mine', note('dove', 'From mine'));
    const gone = withoutList(two.shelf, 'mine');
    expect(gone.trackers.ours.entries.dove.note).toBe('From mine');
    expect(wordsForGroup(gone.trackers.ours, null)).toEqual({});
    const apart = link(two.shelf, 'ours', null, NOW);
    expect(apart.trackers.ours.entries.dove).not.toHaveProperty('note');
    expect(apart.trackers.mine.entries.dove.note).toBe('From mine');
  });

  it('does not tell one group what was written in one they have left', () => {
    const two = new Two().tick('ours', 'dove').change('ours', note('dove', 'For us'));
    const { shelf } = letGo(two.shelf, 'ours', NOW, true);
    expect(shelf.trackers.mine.entries.dove.note).toBe('For us');
    expect(wordsForGroup(shelf.trackers.theirs, shelf.trackers.mine)).toEqual({});
  });

  it('a copy of a group’s list keeps their words as that group’s', () => {
    const two = new Two('groups', {}).tick('ours', 'dove').change('ours', rate('loved', 'dove'), 'dove').change('ours', note('dove', 'For us'));
    const { tracker } = personalCopy(two.shelf.lists.ours, two.shelf.trackers.ours, 'copy');
    expect(tracker.entries.dove).toMatchObject({ note: 'For us', sentiment: 'loved', copied: ['note', 'sentiment'] });
    expect(wordsForGroup(createTracker(collection('theirs')), tracker)).toEqual({});
  });
});

test('an example made the person’s own does not tell anybody the words it came with', () => {
  const list: Collection = { id: 'pubs', title: 'Pubs', kind: 'queue', formId: 'plain', ranked: false, wording: { done: 'been', todo: 'to go', noun: 'pub' }, items: [{ id: 'dove', title: 'Dove' }] };
  const came = createTracker(list);
  const before: Tracker = { ...came, entries: { dove: { itemId: 'dove', status: 'done', doneAt: '2026-03-01T12:00:00.000Z', note: 'Shipped', sentiment: 'loved', from: 'example' } } };
  const with_ = (change: Partial<Entry>): Tracker => ({ ...before, entries: { dove: { ...before.entries.dove, ...change } } });
  expect(claim(before, with_({ doneAt: '2026-04-01T12:00:00.000Z' })).entries.dove).toMatchObject({ held: { note: 'kept', sentiment: 'kept' } });
  expect(claim(before, with_({ sentiment: 'meh' }), 'dove').entries.dove.held).toEqual({ note: 'kept' });
  expect(claim(before, with_({ note: 'Mine' })).entries.dove.held).toEqual({ sentiment: 'kept' });
});
