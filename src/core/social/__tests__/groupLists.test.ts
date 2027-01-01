import { claim, ownProgress } from '../../mine';
import { beginRating } from '../../rating';
import { addItem, applyRating, createTracker, setDoneAt, setNote, tick, untick } from '../../tracker';
import type { Collection, Tracker } from '../../types';
import {
  allPassedOn, answerOlder, countsForMember, doneThemselves, follow, keepWritten, letBeTold, letGo, link, olderWords, personalCopy, personalCopyOf, personalOf, release, rememberOff,
  setWhoSees, tickOn, untickOn, whoIsTold, withoutList,
  type Arrived, type Shelf,
} from '../groupLists';
import { reconcileShared } from '../shared';

const NOW = new Date('2026-12-31T12:00:00.000Z');
const day = (n: number) => new Date(Date.UTC(2026, 11, n, 20));
const collection = (id: string, kind: Collection['kind'] = 'queue'): Collection => ({
  id, title: id, kind, formId: 'plain', ranked: false, wording: { done: 'visited', todo: 'to visit', noun: 'pub' },
  items: ['dove', 'mayflower', 'angel', 'swan'].map((one) => ({ id: one, title: one })),
});

/** `mine` is one's own list of pubs; `ours` and `theirs` are two groups' lists made from it. */
class Desk {
  shelf: Shelf;
  constructor(kind: Collection['kind'] = 'queue', link: { ours?: string | null; theirs?: string | null } = { ours: 'mine' }) {
    const lists = { mine: collection('mine', kind), ours: collection('ours', kind), theirs: collection('theirs', kind) };
    this.shelf = {
      lists,
      trackers: { mine: createTracker(lists.mine), ours: createTracker(lists.ours), theirs: createTracker(lists.theirs) },
      meta: {
        mine: { visibility: 'groups' },
        ours: { visibility: 'group', groupId: 'g1', originId: 'mine', ...('ours' in link && { personalId: link.ours }) },
        theirs: { visibility: 'group', groupId: 'g2', originId: 'mine', ...('theirs' in link && { personalId: link.theirs }) },
      },
    };
  }
  change(id: string, to: (tracker: Tracker) => Tracker, how?: Arrived) {
    const was = this.shelf.trackers[id];
    const shelf = { ...this.shelf, trackers: { ...this.shelf.trackers, [id]: claim(was, to(was)) } };
    this.shelf = { ...shelf, trackers: follow(shelf, id, was, NOW, how) };
    return this;
  }
  tick(id: string, item: string, at = 10, how?: Arrived) {
    return this.change(id, (one) => {
      const next = tickOn(this.shelf.lists[id], one, item, day(at));
      return how?.notMine ? { ...next, entries: { ...next.entries, [item]: { ...next.entries[item], from: 'shared' } } } : next;
    }, how);
  }
  untick(id: string, item: string, how?: Arrived) {
    return this.change(id, (one) => untickOn(this.shelf.lists[id], one, item), how);
  }
  entry(id: string, item: string) {
    return this.shelf.trackers[id].entries[item];
  }
  done(id: string) {
    return Object.values(this.shelf.trackers[id].entries).filter((one) => one.status === 'done').map((one) => one.itemId).sort();
  }
  /** Every thing that counts for the person, over all their lists. */
  counted() {
    return Object.values(this.shelf.trackers).flatMap((one) =>
      Object.values(ownProgress(one).entries).filter((entry) => entry.status === 'done').map((entry) => entry.itemId)).sort();
  }
}

describe('a tick on the group’s list', () => {
  it('ticks the linked personal list, with the same date', () => {
    const desk = new Desk().tick('ours', 'dove', 12, { byAnother: true });
    expect(desk.entry('mine', 'dove')).toMatchObject({ status: 'done', doneAt: day(12).toISOString(), viaGroup: 'ours' });
    expect(desk.done('theirs')).toEqual([]);
  });

  it('stays off once it has been taken off there, and does not touch the group’s', () => {
    const desk = new Desk().tick('ours', 'dove').untick('mine', 'dove');
    expect(desk.done('ours')).toEqual(['dove']);
    // Anything else that happens on the group's list, and linking it all again.
    desk.tick('ours', 'angel').change('ours', (one) => setNote(one, 'dove', 'Raining'));
    desk.shelf = link(desk.shelf, 'ours', 'mine', NOW);
    expect(desk.done('mine')).toEqual(['angel']);
    expect(desk.counted()).toEqual(['angel']);
  });

  it('is told again when the group really does it again', () => {
    const desk = new Desk().tick('ours', 'dove').untick('mine', 'dove').untick('ours', 'dove').tick('ours', 'dove', 20);
    expect(desk.entry('mine', 'dove')).toMatchObject({ doneAt: day(20).toISOString() });
  });

  it('leaves the date of something already done alone', () => {
    const desk = new Desk().tick('mine', 'dove', 3).tick('ours', 'dove', 12);
    expect(desk.entry('mine', 'dove')).toEqual({ itemId: 'dove', status: 'done', doneAt: day(3).toISOString() });
    desk.untick('ours', 'dove');
    expect(desk.entry('mine', 'dove').doneAt).toBe(day(3).toISOString());
  });

  it('gives a real tick for one that came with an example', () => {
    const desk = new Desk();
    desk.shelf.trackers.mine = tick(desk.shelf.trackers.mine, 'dove', day(1));
    desk.shelf.trackers.mine.entries.dove.from = 'example';
    desk.tick('ours', 'dove', 12);
    expect(desk.entry('mine', 'dove')).toEqual({ itemId: 'dove', status: 'done', doneAt: day(12).toISOString(), viaGroup: 'ours' });
  });

  it('is not told of what the group had done before they joined, until they say it was theirs too', () => {
    const desk = new Desk().tick('ours', 'dove', 2, { byAnother: true, notMine: true, early: true });
    expect(desk.done('mine')).toEqual([]);
    expect(desk.counted()).toEqual([]);
    desk.change('ours', (one) => {
      const { from: _from, ...entry } = one.entries.dove;
      return { ...one, entries: { ...one.entries, dove: { ...entry, note: 'I had been already' } } };
    });
    expect(desk.entry('mine', 'dove')).toMatchObject({ status: 'done', note: 'I had been already' });
    expect(desk.counted()).toEqual(['dove']);
  });

  it('reaches both of two groups’ own links and only those', () => {
    const desk = new Desk('queue', { ours: 'mine', theirs: null }).tick('theirs', 'swan');
    expect(desk.done('mine')).toEqual([]);
  });
});

describe('a tick on a person’s own list', () => {
  it('never ticks the group’s, and is known as theirs', () => {
    const desk = new Desk().tick('mine', 'dove', 4).tick('ours', 'angel');
    expect(desk.done('ours')).toEqual(['angel']);
    expect(doneThemselves(desk.shelf.trackers.mine)).toEqual({ dove: day(4).toISOString() });
  });
});

describe('un-ticking on the group’s list', () => {
  it('takes back what came from there', () => {
    const desk = new Desk().tick('ours', 'dove').untick('ours', 'dove');
    expect(desk.done('mine')).toEqual([]);
  });

  it('leaves it when they have since said when they did it', () => {
    const desk = new Desk().tick('ours', 'dove');
    desk.change('mine', (one) => {
      const { viaGroup: _via, ...entry } = setDoneAt(one, 'dove', day(5)).entries.dove;
      return { ...one, entries: { ...one.entries, dove: entry } };
    });
    expect(desk.untick('ours', 'dove').done('mine')).toEqual(['dove']);
  });

  it('by somebody else does not take a rating away; by them it does', () => {
    const rated = () => new Desk().tick('ours', 'dove').change('ours', (one) => applyRating(one, beginRating(one.ratings, 'dove', 'loved')));
    const theirs = rated().untick('ours', 'dove', { byAnother: true });
    expect(theirs.entry('mine', 'dove')).toMatchObject({ status: 'done', sentiment: 'loved' });
    expect(theirs.entry('mine', 'dove')).not.toHaveProperty('viaGroup');
    expect(rated().untick('ours', 'dove').done('mine')).toEqual([]);
  });

  it('leaves it when another group did it too', () => {
    const desk = new Desk('queue', { ours: 'mine', theirs: 'mine' }).tick('ours', 'dove', 10).tick('theirs', 'dove', 14).untick('ours', 'dove');
    expect(desk.entry('mine', 'dove')).toMatchObject({ status: 'done', viaGroup: 'theirs', doneAt: day(14).toISOString() });
    expect(desk.untick('theirs', 'dove').done('mine')).toEqual([]);
  });

  it('says nothing when the thing is only taken off the list', () => {
    const desk = new Desk().tick('ours', 'dove');
    const { ours } = desk.shelf.lists;
    desk.shelf = { ...desk.shelf, lists: { ...desk.shelf.lists, ours: { ...ours, items: ours.items.slice(1) } } };
    desk.change('ours', (one) => ({ ...one, entries: {} }));
    expect(desk.done('mine')).toEqual(['dove']);
  });
});

describe('notes and ratings', () => {
  const rate = (sentiment: 'loved' | 'liked', id: string) => (one: Tracker) => applyRating(one, beginRating(one.ratings, id, sentiment));

  it('go both ways, and are not asked for twice', () => {
    const desk = new Desk('queue', { ours: 'mine', theirs: 'mine' }).tick('mine', 'dove', 2).change('mine', rate('loved', 'dove'));
    desk.tick('ours', 'dove');
    expect(desk.entry('ours', 'dove').sentiment).toBe('loved');
    desk.change('ours', (one) => setNote(one, 'dove', 'Sit outside'));
    expect(desk.entry('mine', 'dove').note).toBe('Sit outside');
    // Written in one group, it is not for the other.
    expect(desk.entry('theirs', 'dove')?.note).toBeUndefined();
    desk.change('mine', (one) => setNote(one, 'dove', 'Sit inside'));
    for (const id of ['ours', 'theirs']) expect(desk.entry(id, 'dove').note).toBe('Sit inside');
    desk.change('mine', rate('liked', 'dove'));
    expect(desk.shelf.trackers.ours.ratings).toEqual({ loved: [], liked: ['dove'], meh: [] });
  });

  it('never write over something else', () => {
    const desk = new Desk('queue', {}).change('mine', (one) => setNote(one, 'dove', 'Mine')).change('ours', (one) => setNote(one, 'dove', 'Ours'));
    desk.shelf = link(desk.shelf, 'ours', 'mine', NOW);
    desk.change('ours', (one) => setNote(one, 'dove', 'Ours again'));
    expect(desk.entry('mine', 'dove').note).toBe('Mine');
  });

  it('keep their order when they cross', () => {
    const desk = new Desk().tick('mine', 'dove').tick('mine', 'angel').change('mine', rate('loved', 'angel')).change('mine', rate('loved', 'dove'));
    desk.tick('ours', 'angel').tick('ours', 'dove');
    expect(desk.shelf.trackers.ours.ratings.loved).toEqual(desk.shelf.trackers.mine.ratings.loved);
  });
});

describe('counting', () => {
  it('counts a thing once, on the personal list', () => {
    const desk = new Desk('queue', { ours: 'mine', theirs: 'mine' }).tick('ours', 'dove').tick('theirs', 'dove').tick('mine', 'swan');
    expect(desk.counted()).toEqual(['dove', 'swan']);
  });

  it('counts it once for two groups with the same list and none of one’s own', () => {
    const desk = new Desk('queue', {});
    const { mine: _list, ...lists } = desk.shelf.lists;
    const { mine: _tracker, ...trackers } = desk.shelf.trackers;
    const { mine: _meta, ...meta } = desk.shelf.meta;
    desk.shelf = { lists, trackers, meta };
    desk.tick('ours', 'dove').tick('theirs', 'dove').tick('theirs', 'swan');
    expect(desk.counted()).toEqual(['dove', 'swan']);
    expect(desk.untick('ours', 'dove').counted()).toEqual(['dove', 'swan']);
  });

  it('counts what only the group’s list has on it there', () => {
    const desk = new Desk().change('ours', (one) => addItem(one, { id: 'extra', title: 'The Crown' })).tick('ours', 'extra');
    expect(desk.done('mine')).toEqual([]);
    expect(desk.counted()).toEqual(['extra']);
  });

  it('counts a group tick for everybody on a list to look back on, and an errand for whoever saw to it', () => {
    const joined = day(5).toISOString();
    const by = (who: string, at: number) => ({ by: who, at: day(at).toISOString() });
    expect(countsForMember(by('rachel', 6), 'me', joined, true)).toBe(true);
    expect(countsForMember(by('rachel', 6), 'me', joined, false)).toBe(false);
    expect(countsForMember(by('me', 6), 'me', joined, false)).toBe(true);
    expect(countsForMember(by('rachel', 4), 'me', joined, true)).toBe(false);
    expect(countsForMember(by('rachel', 5), 'me', joined, true)).toBe(false);
  });

  it('goes back to the group’s list when the personal one is deleted, but not what was taken off', () => {
    const desk = new Desk().tick('ours', 'dove').tick('ours', 'angel').untick('mine', 'angel');
    const shelf = withoutList(desk.shelf, 'mine');
    expect(personalOf(shelf, 'ours')).toBeNull();
    expect(Object.keys(ownProgress(shelf.trackers.ours).entries)).toEqual(['dove']);
  });
});

describe('linking', () => {
  it('finds the list a group’s was made from', () => {
    const { shelf } = new Desk();
    expect(personalCopyOf(shelf, 'mine')).toBe('mine');
    expect(personalCopyOf(shelf, 'constructor')).toBeNull();
    expect(personalOf(shelf, 'mine')).toBeNull();
  });

  it('ticks what the group did that counts, once', () => {
    const desk = new Desk('queue', { ours: null }).tick('ours', 'dove').tick('ours', 'swan', 2, { notMine: true, early: true });
    desk.shelf = link(desk.shelf, 'ours', 'mine', NOW);
    expect(desk.done('mine')).toEqual(['dove']);
    expect(desk.counted()).toEqual(['dove']);
  });

  it('can be undone: nothing goes across after that, and nothing counts twice', () => {
    const desk = new Desk().tick('ours', 'dove').tick('ours', 'angel').untick('mine', 'angel');
    desk.shelf = link(desk.shelf, 'ours', null, NOW);
    desk.tick('ours', 'swan').change('ours', (one) => setNote(one, 'swan', 'Shut'));
    expect(desk.done('mine')).toEqual(['dove']);
    expect(desk.counted()).toEqual(['dove', 'swan']);
    desk.shelf = link(desk.shelf, 'ours', 'mine', NOW);
    expect(desk.done('mine')).toEqual(['dove', 'swan']);
    expect(desk.counted()).toEqual(['dove', 'swan']);
  });

  it('makes a personal copy with everything on it as it stands', () => {
    const desk = new Desk('set', { ours: null }).tick('ours', 'dove').change('ours', (one) => addItem(one, { id: 'extra', title: 'The Crown' }));
    const { list, tracker } = personalCopy(desk.shelf.lists.ours, desk.shelf.trackers.ours, 'copy');
    expect(list.items).toHaveLength(4);
    expect(tracker.customItems).toHaveLength(1);
    expect(tracker.entries.dove).toMatchObject({ status: 'done', viaGroup: 'ours' });
    expect(tracker.queue).toEqual(expect.arrayContaining(['mayflower', 'angel', 'swan', 'extra']));
    expect(ownProgress(allPassedOn(desk.shelf.trackers.ours)).entries).not.toHaveProperty('dove');
  });

  it('recounts when a list has gone', () => {
    const desk = new Desk('queue', {}).tick('mine', 'dove').tick('ours', 'dove');
    expect(desk.counted()).toEqual(['dove']);
    desk.shelf = withoutList(desk.shelf, 'mine');
    expect(desk.counted()).toEqual(['dove']);
  });
});

describe('leaving, and a list taken out', () => {
  it('takes the group’s list and leaves one’s own with everything ticked', () => {
    const desk = new Desk().tick('ours', 'dove').tick('ours', 'angel').untick('mine', 'angel');
    const { shelf, keptAs } = letGo(desk.shelf, 'ours', NOW, true);
    expect(keptAs).toBe('mine');
    expect(shelf.lists).not.toHaveProperty('ours');
    expect(shelf.meta).not.toHaveProperty('ours');
    desk.shelf = shelf;
    expect(desk.done('mine')).toEqual(['dove']);
    expect(desk.counted()).toEqual(['dove']);
  });

  it('loses nothing that was only on the group’s', () => {
    const desk = new Desk('queue', { ours: null })
      .change('mine', (one) => setNote(one, 'dove', 'Mine'))
      .change('ours', (one) => setNote(one, 'dove', 'Ours'))
      .change('ours', (one) => addItem(addItem(one, { id: 'extra', title: 'The Crown' }), { id: 'other', title: 'The Bell' }))
      .tick('ours', 'extra', 9);
    desk.shelf = link(desk.shelf, 'ours', 'mine', NOW);
    desk.shelf = letGo(desk.shelf, 'ours', NOW, true).shelf;
    expect(desk.entry('mine', 'dove').note).toBe('Mine\n\nOurs');
    expect(desk.shelf.trackers.mine.customItems.map((one) => one.id)).toEqual(['extra']);
    expect(desk.entry('mine', 'extra')).toMatchObject({ status: 'done', doneAt: day(9).toISOString() });
    expect(desk.counted()).toEqual(['extra']);
  });

  it('keeps a list as a private one when there is none of one’s own', () => {
    const left = letGo(new Desk('queue', {}).tick('ours', 'dove').shelf, 'ours', NOW, true);
    expect(left.keptAs).toBe('ours');
    expect(left.shelf.meta.ours).toEqual({ visibility: 'private', originId: 'mine' });
    expect(ownProgress(left.shelf.trackers.ours).entries).toHaveProperty('dove');
  });

  it('keeps one that was taken out only if there is something of the person’s on it', () => {
    expect(letGo(new Desk('queue', {}).shelf, 'ours', NOW, false).keptAs).toBeNull();
    const errand = new Desk('queue', {}).tick('ours', 'dove', 9, { notMine: true, byAnother: true });
    expect(letGo(errand.shelf, 'ours', NOW, false).keptAs).toBeNull();
    const noted = new Desk('queue', {}).change('ours', (one) => setNote(one, 'dove', 'Ask for the back room'));
    expect(letGo(noted.shelf, 'ours', NOW, false).keptAs).toBe('ours');
  });

  it('counts a thing once when a released list is beside another of the same', () => {
    const desk = new Desk('queue', { ours: null }).tick('mine', 'dove').tick('ours', 'dove').tick('ours', 'swan');
    desk.shelf = release(desk.shelf, 'ours');
    expect(desk.counted()).toEqual(['dove', 'swan']);
  });
});

it('keeps places on a checklist when a tick comes and goes', () => {
  const desk = new Desk('checklist').tick('ours', 'mayflower').untick('ours', 'mayflower');
  expect(desk.shelf.trackers.mine.queue).toEqual(['dove', 'mayflower', 'angel', 'swan']);
});

it('does nothing at all where no list is a group’s', () => {
  const lists = { mine: collection('mine') };
  const was = createTracker(lists.mine);
  const trackers = { mine: untick(tick(was, 'dove', NOW), 'dove') };
  expect(follow({ lists, trackers, meta: { mine: { visibility: 'private' } } }, 'mine', was, NOW)).toBe(trackers);
});

it('tells the group of a date the person who ticked has changed, and of nobody else’s', () => {
  const ticks = { dove: { by: 'me', at: day(3).toISOString() }, swan: { by: 'rachel', at: day(3).toISOString() } };
  const mine = { dove: day(1).toISOString(), swan: day(1).toISOString() };
  const next = reconcileShared(ticks, mine, ['dove', 'swan'], 'me');
  expect(next.ticks.dove.at).toBe(day(1).toISOString());
  expect(next.ticks.swan.at).toBe(day(3).toISOString());
});

test('what came with an example is never told in the person’s name', () => {
  const desk = new Desk();
  const { mine } = desk.shelf.trackers;
  desk.shelf.trackers.mine = setNote(tick(mine, 'dove', day(1)), 'dove', 'Not theirs');
  desk.shelf.trackers.mine = { ...desk.shelf.trackers.mine, entries: { dove: { ...desk.entry('mine', 'dove'), from: 'example' } } };
  expect(whoIsTold(desk.shelf, 'mine', 'dove', 'note')).toBe('example');
  desk.tick('ours', 'dove');
  expect([desk.entry('mine', 'dove').note, desk.entry('ours', 'dove').note]).toEqual([undefined, undefined]);
});

describe('who is told of a note, as the page says it', () => {
  const both = () => new Desk('queue', { ours: 'mine', theirs: 'mine' });
  const told = (desk: Desk, id: string, item = 'dove') => whoIsTold(desk.shelf, id, item, 'note');
  const write = (desk: Desk, id: string, note = 'Go early') => desk.change(id, (one) => setNote(one, 'dove', note));

  test('from one’s own list, every group that has it; from a group’s, that group', () => {
    const own = write(both(), 'mine');
    expect([told(own, 'mine'), told(own, 'ours'), told(own, 'theirs'), told(own, 'mine', 'swan')]).toEqual(['all', 'all', 'all', null]);
    const group = write(both(), 'ours');
    expect([told(group, 'ours'), told(group, 'mine'), told(group, 'theirs')]).toEqual(['all', 'some', null]);
    group.shelf = letBeTold(group.shelf, 'mine', 'dove', 'note');
    expect(told(group, 'mine')).toBe('all');
  });

  test('from a private list nobody, though a group still has what was written there', () => {
    const own = write(both(), 'mine');
    own.shelf = setWhoSees(own.shelf, 'mine', 'private', NOW);
    expect([told(own, 'mine'), told(own, 'ours')]).toEqual(['none', null]);
    const group = write(both(), 'ours');
    group.shelf = setWhoSees(group.shelf, 'mine', 'private', NOW);
    expect([told(group, 'mine'), told(group, 'ours')]).toEqual(['some', 'all']);
    // Changed on the private one since: they still have what was written for them, and not this.
    write(group, 'mine', 'Only for me');
    expect([told(group, 'mine'), told(group, 'ours'), group.entry('ours', 'dove').note]).toEqual(['none', 'all', 'Go early']);
  });

  test('one that is held back is let go on both lists, from either', () => {
    for (const from of ['mine', 'ours']) {
      const desk = write(new Desk(), 'mine');
      for (const id of ['mine', 'ours']) {
        const entry = { ...desk.entry(id, 'dove'), held: { note: 'kept' as const } };
        desk.shelf.trackers[id] = { ...desk.shelf.trackers[id], entries: { ...desk.shelf.trackers[id].entries, dove: entry } };
      }
      expect([told(desk, 'mine'), told(desk, 'ours')]).toEqual(['none', 'none']);
      desk.shelf = letBeTold(desk.shelf, from, 'dove', 'note');
      expect([told(desk, 'mine'), told(desk, 'ours'), desk.entry('ours', 'dove').copied]).toEqual(['all', 'all', ['note']]);
    }
  });

  test('a copy whose own list has gone is told of once they say so', () => {
    const desk = write(new Desk(), 'mine');
    desk.shelf = { ...desk.shelf, meta: { ...desk.shelf.meta, ours: { ...desk.shelf.meta.ours, personalId: null } } };
    expect(told(desk, 'ours')).toBe('none');
    desk.shelf = letBeTold(desk.shelf, 'ours', 'dove', 'note');
    expect(told(desk, 'ours')).toBe('all');
  });

  test('what is older is asked about once, and a yes is not for a private list', () => {
    const desk = write(new Desk('queue', {}), 'mine');
    const old = (tracker: Tracker): Tracker => ({ ...tracker, entries: { ...tracker.entries, dove: { ...tracker.entries.dove, held: { note: 'unasked' } } } });
    const { shelf } = desk;
    const open = { ...shelf, trackers: { ...shelf.trackers, mine: old(shelf.trackers.mine) } };
    const shut = { ...open, meta: { ...shelf.meta, mine: { visibility: 'private' as const } } };
    expect([olderWords(open), olderWords(shut)]).toEqual([{ notes: 1, ratings: 0 }, { notes: 0, ratings: 0 }]);
    const held = (from: typeof open, share: boolean) => answerOlder(from, share).mine.entries.dove.held;
    expect([held(open, true), held(open, false), held(shut, true), held(shut, false)]).toEqual([undefined, { note: 'kept' }, { note: 'unasked' }, { note: 'kept' }]);
  });
});

describe('a thing taken off the group’s list', () => {
  const extra = { id: 'extra', title: 'The Extra' };
  /** On the group's list and not on one's own. */
  const typed = (desk: Desk) => desk.change('ours', (one) => addItem(one, extra));
  const keep = (desk: Desk, item: string) => {
    desk.shelf = keepWritten(desk.shelf, 'ours', [item], NOW);
    return desk.entry('mine', item);
  };
  const onMine = (desk: Desk) => desk.shelf.trackers.mine.customItems.map(({ id }) => id);

  it('goes on one’s own list with what one wrote, how one rated it and its tick', () => {
    const desk = typed(new Desk()).tick('ours', 'extra');
    desk.change('ours', (one) => applyRating(setNote(one, 'extra', 'Go early'), beginRating(one.ratings, 'extra', 'loved')));
    expect(onMine(desk)).toEqual([]);
    expect(keep(desk, 'extra')).toMatchObject({ status: 'done', doneAt: day(10).toISOString(), note: 'Go early', sentiment: 'loved' });
    expect(onMine(desk)).toEqual(['extra']);
    // Counted once, and once more changes nothing.
    expect(ownProgress(desk.shelf.trackers.ours).entries.extra?.status).not.toBe('done');
    const { mine } = desk.shelf.trackers;
    keep(desk, 'extra');
    expect(desk.shelf.trackers.mine).toBe(mine);
  });

  it('does not go there if nothing was written on it, or if one took it off oneself', () => {
    const ticked = typed(new Desk()).tick('ours', 'extra');
    expect(keep(ticked, 'extra')).toBeUndefined();
    const desk = typed(new Desk()).change('ours', (one) => setNote(one, 'extra', 'Go early'));
    desk.shelf = rememberOff(desk.shelf, 'mine', ['extra']);
    expect(keep(desk, 'extra')).toBeUndefined();
    expect(onMine(desk)).toEqual([]);
    // A group's list remembers nothing of the kind.
    expect(rememberOff(desk.shelf, 'ours', ['extra'])).toBe(desk.shelf);
  });

  it('never takes the place of what is written on one’s own', () => {
    const desk = new Desk('queue', { ours: null });
    desk.change('mine', (one) => setNote(one, 'dove', 'Mine')).change('ours', (one) => setNote(one, 'dove', 'For them'));
    desk.shelf = { ...desk.shelf, meta: { ...desk.shelf.meta, ours: { ...desk.shelf.meta.ours, personalId: 'mine' } } };
    const older = keepWritten(desk.shelf, 'ours', ['dove'], NOW, { joins: () => false });
    expect(older.trackers.mine.entries.dove.note).toBe('Mine');
    expect(keep(desk, 'dove').note).toBe('Mine\n\nFor them');
  });

  it('changes nothing for somebody with no list of their own linked to it', () => {
    const desk = new Desk('queue', { ours: null }).change('ours', (one) => setNote(one, 'dove', 'Go early'));
    expect(keepWritten(desk.shelf, 'ours', ['dove'], NOW)).toBe(desk.shelf);
  });
});
