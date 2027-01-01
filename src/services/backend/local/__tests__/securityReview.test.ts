/**
 * What the security review of 30 December 2026 found, in the stand-in: the same
 * rules as `supabase/tests/security-review.dbtest.ts`, by the same numbers.
 */
import { ASK_AGAIN_AFTER_TAKING_BACK_MS, ASK_AGAIN_MS, CAPS, setNote, type Item } from '@/core';

import { MINA, PRIYA, RACHEL, JOSS, PEOPLE } from '../people';
import { STATE_KEY } from '../ports';
import type { Account, LocalState } from '../state';
import { World } from '../world';
import { DAY, good, join, MINUTE, refused, setUp, type Setup } from '../../testing';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let t: Setup;
let myId: string;
beforeEach(async () => {
  t = setUp();
  myId = await join(t);
});

/** The app closed, what it had saved changed as another device might have, and opened again. */
async function meanwhile(change: (me: Account) => void) {
  const state = JSON.parse(t.storage.data.get(STATE_KEY)!) as LocalState;
  change(state.accounts.find(({ id }) => id === myId)!);
  t.storage.data.set(STATE_KEY, JSON.stringify(state));
  return t.reopen();
}
const listWith = (id: string, items: Item[], more: object = {}) => {
  t.lists.own.delete(id);
  t.lists.add({ id, title: 'Mine', kind: 'set', formId: 'plain', ranked: false, wording: { done: 'done', todo: 'to do', noun: 'job' }, items, ...more });
};
const publishing = { description: 'Mine', interests: ['films'] };

test('1: a friend’s progress is what is done, when and how it was, and nothing more', async () => {
  const [{ listId }] = (await good(t.backend.profiles.byId(RACHEL))).lists;
  const { entries, list } = await good(t.backend.sharing.friendProgress(RACHEL, listId));
  expect(Object.keys(entries).length).toBeGreaterThan(0);
  for (const entry of Object.values(entries)) {
    for (const key of Object.keys(entry)) expect(['status', 'doneAt', 'sentiment']).toContain(key);
    expect(entry.status).toBe('done');
  }
  expect(JSON.stringify(list)).not.toMatch(/target|rounds|due/i);
});

describe('2: an invitation from somebody no longer in the group', () => {
  const theirs = async (backend = t.backend) => (await good(backend.groups.mine())).find((group) => group.myRole === 'invited');

  test('is gone, and cannot be accepted', async () => {
    const group = (await theirs())!;
    const backend = await meanwhile((me) => {
      const mine = me.groups.find(({ id }) => id === group.id)!;
      mine.members = mine.members.filter(({ userId }) => userId !== PRIYA);
    });
    expect(await theirs(backend)).toBeUndefined();
    expect(await refused(backend.groups.accept(group.id))).toEqual({ kind: 'not-found' });
  });

  test('still works while they are in it, but not once they are blocked', async () => {
    const group = (await theirs())!;
    // 10: only what it is called, how many are in it and who asked.
    expect(group).toEqual({ id: group.id, name: 'Sunday pub walk', myRole: 'invited', memberCount: 2, invitedBy: expect.objectContaining({ id: PRIYA }), lists: [] });
    expect(await refused(t.backend.groups.members(group.id))).toEqual({ kind: 'not-found' });
    await good(t.backend.friends.block(PRIYA));
    expect(await refused(t.backend.groups.accept(group.id))).toEqual({ kind: 'not-found' });
    await good(t.backend.friends.unblock(PRIYA));
  });

  test('that somebody was about to accept comes to nothing once the inviter has gone, though the invitation were still there', async () => {
    const group = await good(t.backend.groups.create('Walkers'));
    const at = new Date(t.clock.now).toISOString();
    const planned = (inviter: string) => (me: Account) => {
      const mine = me.groups.find(({ id }) => id === group.id)!;
      mine.invites = [{ userId: MINA, invitedBy: inviter, at }];
      me.planned = [{ id: `later-${inviter}`, dueAt: t.clock.now + MINUTE, does: 'accept-invite', personId: MINA, groupId: group.id }];
    };
    const joined = async (inviter: string) => {
      const backend = await meanwhile(planned(inviter));
      t.clock.now += 5 * MINUTE;
      return (await good(backend.groups.members(group.id))).filter(({ role }) => role !== 'invited').map(({ person }) => person.id);
    };
    expect(await joined(JOSS)).toEqual([myId]);
    expect(await joined(myId)).toEqual([myId, MINA]);
  });

  test('goes when they are removed, and nobody joins by it afterwards', async () => {
    const group = await good(t.backend.groups.create('Walkers'));
    const at = new Date(t.clock.now).toISOString();
    const invited = (me: Account) => {
      const mine = me.groups.find(({ id }) => id === group.id)!;
      mine.members.push({ userId: JOSS, joinedAt: at });
      mine.invites.push({ userId: MINA, invitedBy: JOSS, at });
      me.planned.push({ id: 'later', dueAt: t.clock.now + MINUTE, does: 'accept-invite', personId: MINA, groupId: group.id });
    };
    const backend = await meanwhile(invited);
    expect((await good(backend.groups.members(group.id))).map(({ role }) => role)).toEqual(['owner', 'member', 'invited']);
    await good(backend.groups.removeMember(group.id, JOSS));
    t.clock.now += 5 * MINUTE;
    expect((await good(backend.groups.members(group.id))).map(({ person }) => person.id)).toEqual([myId]);
  });
});

describe('3: how much one account can put in', () => {
  const many = (count: number): Item[] => Array.from({ length: count }, (_, at) => ({ id: `i${at}`, title: `Thing ${at}` }));
  const rice = { kind: 'recipe' as const, ingredients: [{ name: '米' }], method: Array.from({ length: 30 }, () => '味'.repeat(500)) };
  const tooLong = { kind: 'invalid', fields: { items: 'too-long' } };

  test('a list too big for the database is neither shared nor published', async () => {
    listWith('big', many(CAPS.items_on_a_list + 1));
    listWith('long', [{ id: 'a', title: 'Rice', details: rice }]);
    const group = await good(t.backend.groups.create('Walkers'));
    for (const id of ['big', 'long']) {
      for (const visibility of ['friends', 'public'] as const) {
        expect(await refused(t.backend.sharing.setVisibility(id, visibility))).toEqual(tooLong);
      }
      expect(await refused(t.backend.sharing.setVisibility(id, 'group', group.id))).toEqual(tooLong);
      expect(await refused(t.backend.community.publish(id, publishing))).toEqual(tooLong);
      expect(t.lists.get(id)?.visibility).toBe('groups');
    }
    listWith('full', many(CAPS.items_on_a_list));
    await good(t.backend.sharing.setVisibility('full', 'friends'));
    await good(t.backend.community.publish('full', publishing));
  });

  test('one shared already is not stuck where it is when it has gone over', async () => {
    listWith('ours', many(CAPS.items_on_a_list));
    await good(t.backend.sharing.setVisibility('ours', 'friends'));
    const own = t.lists.get('ours')!;
    t.lists.own.set('ours', { ...own, collection: { ...own.collection, items: many(CAPS.items_on_a_list + 1) } });
    await good(t.backend.sharing.setVisibility('ours', 'private'));
    expect(await refused(t.backend.sharing.setVisibility('ours', 'friends'))).toEqual(tooLong);
  });

  test('lists and published ones have a most between them', async () => {
    // Those kept with a group count for the group.
    const mine = () => t.lists.all().filter(({ visibility }) => visibility !== 'group').length;
    for (let at = 0; mine() < CAPS.lists_each - 1; at++) listWith(`l${at}`, many(1));
    await good(t.backend.community.publish('l50', publishing));
    const full = { kind: 'not-allowed', reason: 'too-many-lists' };
    expect(await refused(t.backend.community.publish('l51', publishing))).toEqual(full);
    const { items } = await good(t.backend.community.browse());
    const theirs = items.find(({ savedByYou, author }) => !savedByYou && author?.id !== myId)!;
    expect(await refused(t.backend.community.saveCopy(theirs.id))).toEqual(full);
    // The same one again is not another.
    await good(t.backend.community.publish('l50', publishing));
    t.lists.own.delete('l60');
    await good(t.backend.community.saveCopy(theirs.id));
  });

  test('so do the lists one person has put into groups', async () => {
    const group = await good(t.backend.groups.create('Walkers'));
    const other = await good(t.backend.groups.create('Round the back'));
    for (let at = 0; at < CAPS.group_lists_each; at++) {
      listWith(`g${at}`, many(1));
      await good(t.backend.sharing.setVisibility(`g${at}`, 'group', group.id));
    }
    listWith('more', many(1));
    for (const { id } of [group, other]) {
      expect(await refused(t.backend.sharing.setVisibility('more', 'group', id))).toEqual({ kind: 'not-allowed', reason: 'too-many-lists' });
    }
    // Nor is there another way in, and one taken out makes room.
    expect(await refused(t.backend.groupLists.addReadyMade(other.id, 'demo-list-picnic'))).toMatchObject({ reason: 'too-many-lists' });
    const [first] = (await good(t.backend.groups.mine())).find(({ id }) => id === group.id)!.lists;
    await good(t.backend.groupLists.takeOut(group.id, first!.listId));
    t.clock.now += 61 * MINUTE;
    await good(t.backend.sharing.setVisibility('more', 'group', other.id));
  });

  test('whoever takes a group over is not charged for the lists others put there', async () => {
    const group = await good(t.backend.groups.create('Walkers'));
    listWith('mine', many(1));
    // As after its owner has left it to me, full of theirs.
    const backend = await meanwhile((me) => {
      const lists = Array.from({ length: CAPS.group_lists_each }, (_, at) => ({ listId: `t${at}`, addedBy: JOSS, ticks: {}, inStep: [] }));
      me.groups.find(({ id }) => id === group.id)!.lists.push(...lists);
    });
    await good(backend.sharing.setVisibility('mine', 'group', group.id));
  });

  test('what somebody else in the group wrote is never held here, so only my own words count', async () => {
    const group = await good(t.backend.groups.create('Walkers'));
    listWith('ours', many(1));
    const own = t.lists.get('ours')!;
    t.lists.own.set('ours', { ...own, tracker: setNote(own.tracker, 'i0', 'ONLY FOR ME') });
    const { listId } = await good(t.backend.groupLists.add(group.id, 'ours'));
    // It is on the group's list on this device, for me.
    expect(t.lists.get(listId)!.tracker.entries.i0!.note).toBe('ONLY FOR ME');
    // The group reads it from my list. What it holds has ticks and names, and no place for a note or a visit.
    expect((await good(t.backend.sharing.groupProgress(group.id, listId))).words.i0).toMatchObject([{ note: 'ONLY FOR ME' }]);
    await good(t.backend.sharing.setVisibility('ours', 'private'));
    expect(JSON.stringify(await good(t.backend.sharing.groupProgress(group.id, listId)))).not.toContain('ONLY FOR ME');
    expect(t.storage.data.get(STATE_KEY)).not.toContain('ONLY FOR ME');
  });
});

describe('8: what strangers can be shown', () => {
  test('a list is looked over before it is made public', async () => {
    const one = (item: Partial<Item>, more: object = {}) => listWith('one', [{ id: 'a', title: 'A', ...item }], more);
    const wrong: [() => void, object][] = [
      [() => one({ subtitle: 'www.evil.example' }), { items: 'too-many-links' }],
      [() => one({ subtitle: 'example.com/x' }), { items: 'too-many-links' }],
      [() => one({ group: 'ftp://files.example' }), { items: 'too-many-links' }],
      [() => one({ details: { kind: 'recipe', ingredients: [], method: ['See https://evil.example'] } }), { items: 'too-many-links' }],
      [() => one({ title: 'a\u202eb' }), { items: 'bad-characters' }],
      [() => one({}, { title: 'a\u202eb' }), { title: 'bad-characters' }],
      [() => one({}, { wording: { done: 'www.evil.example', todo: 'to do', noun: 'job' } }), { wording: 'too-many-links' }],
    ];
    for (const [put, fields] of wrong) {
      put();
      expect(await refused(t.backend.sharing.setVisibility('one', 'public'))).toEqual({ kind: 'invalid', fields });
      expect(t.lists.get('one')?.visibility).toBe('groups');
      // Friends may be shown it.
      await good(t.backend.sharing.setVisibility('one', 'friends'));
    }
    one({ subtitle: 'Ten a.m.', details: { kind: 'recipe', ingredients: [], method: ['Fry.'], source: 'www.example.com' } });
    await good(t.backend.sharing.setVisibility('one', 'public'));
  });

  test.each(['ftp://files.example', 'example.com/x'])('nor is one with %s in its small print published', async (subtitle) => {
    listWith('one', [{ id: 'a', title: 'A', subtitle }]);
    expect((await refused(t.backend.community.publish('one', publishing))).kind).toBe('invalid');
    listWith('one', [{ id: 'a', title: 'A', subtitle: 'St. John, 9.30 kick-off' }]);
    await good(t.backend.community.publish('one', publishing));
  });

  test('where a recipe came from is shown to friends only', async () => {
    const cook = PEOPLE.find(({ lists }) => lists.recipes)!;
    const recipes = jest.spyOn(World.prototype, 'original').mockResolvedValue({
      id: 'recipes', title: 'Recipes', kind: 'set', formId: 'plain', ranked: false, wording: { done: 'cooked', todo: 'to try', noun: 'recipe' },
      items: [{ id: 'soup', title: 'Soup', details: { kind: 'recipe', ingredients: [{ name: 'onions' }], method: ['Fry.'], source: 'Auntie Jo', sourceUrl: 'https://example.com/soup' } }],
    });
    const was = cook.lists.recipes!.visibility;
    cook.lists.recipes!.visibility = 'public';
    const at = new Date(t.clock.now).toISOString();
    const seenBy = async (friend: boolean) => {
      const backend = await meanwhile((me) => {
        if (friend) me.friendships[cook.id] = { requesterId: myId, addresseeId: cook.id, status: 'accepted', createdAt: at, acceptedAt: at };
        else delete me.friendships[cook.id];
      });
      return (await good(backend.sharing.friendProgress(cook.id, 'recipes'))).items[0].details;
    };
    try {
      expect(await seenBy(true)).toMatchObject({ source: 'Auntie Jo', sourceUrl: 'https://example.com/soup' });
      expect(await seenBy(false)).toEqual({ kind: 'recipe', ingredients: [{ name: 'onions' }], method: ['Fry.'] });
    } finally {
      cook.lists.recipes!.visibility = was;
      recipes.mockRestore();
    }
  });

  test('a bio cannot run backwards', async () => {
    await good(t.backend.profiles.update({ bio: 'Walks\u202e and\u2066 films' }));
    expect((await good(t.backend.profiles.mine())).bio).toBe('Walks and films');
  });
});

describe('9: asking again after being turned down', () => {
  const asksAgain = (at: number) => (me: Account) =>
    void me.planned.push({ id: `again-${at}`, dueAt: at, does: 'send-request', personId: MINA });
  const received = async (backend = t.backend) => (await good(backend.friends.requests())).received.map(({ person }) => person.id);

  test('has to wait 30 days, and the wait is in the export', async () => {
    t.clock.now += 5 * MINUTE;
    expect(await received()).toContain(MINA);
    await good(t.backend.friends.decline(MINA));
    const from = t.clock.now;
    let backend = await meanwhile(asksAgain(from + DAY));
    t.clock.now = from + 2 * DAY;
    expect(await received(backend)).not.toContain(MINA);
    expect((await good(backend.auth.exportMyData())).friendRequestsTurnedDown).toEqual([{ username: 'mina_k', at: new Date(from).toISOString() }]);
    backend = await meanwhile(asksAgain(from + ASK_AGAIN_MS + DAY));
    t.clock.now = from + ASK_AGAIN_MS + 2 * DAY;
    expect(await received(backend)).toContain(MINA);
    expect((await good(backend.auth.exportMyData())).friendRequestsTurnedDown).toEqual([]);
  });

  test('waits 7 days after taking one back, and the wait is in the export', async () => {
    const stranger = PEOPLE.find(({ id }) => ![RACHEL, PRIYA, JOSS, MINA].includes(id) && !id.includes('dexter'))!.id;
    const backend = await meanwhile((me) => void delete me.friendships[stranger]);
    await good(backend.friends.sendRequest(stranger));
    await good(backend.friends.cancelRequest(stranger));
    const tooSoon = { kind: 'not-allowed', reason: 'asked-recently' };
    expect(await refused(backend.friends.sendRequest(stranger))).toEqual(tooSoon);
    expect((await good(backend.auth.exportMyData())).friendRequestsTakenBack).toHaveLength(1);
    t.clock.now += ASK_AGAIN_AFTER_TAKING_BACK_MS - MINUTE;
    expect(await refused(backend.friends.sendRequest(stranger))).toEqual(tooSoon);
    t.clock.now += 2 * MINUTE;
    expect(await good(backend.friends.sendRequest(stranger))).toBe('request-sent');
    // Blocking and unblocking is no way round it.
    await good(backend.friends.block(stranger));
    await good(backend.friends.unblock(stranger));
    expect(await refused(backend.friends.sendRequest(stranger))).toEqual(tooSoon);
  });

  test('my asking them ends their wait', async () => {
    const at = new Date(t.clock.now).toISOString();
    const backend = await meanwhile((me) => {
      delete me.friendships[MINA];
      me.planned = [];
      me.turnedDown = [{ requesterId: MINA, addresseeId: myId, at }];
    });
    await good(backend.friends.sendRequest(MINA));
    const saved = (JSON.parse(t.storage.data.get(STATE_KEY)!) as LocalState).accounts.find(({ id }) => id === myId)!;
    expect(saved.turnedDown).toEqual([]);
    // I think better of it, and they ask: it reaches me, though I turned them down today.
    const again = await meanwhile((me) => {
      delete me.friendships[MINA];
      me.planned = [{ id: 'theirs', dueAt: t.clock.now + MINUTE, does: 'send-request', personId: MINA }];
    });
    t.clock.now += 2 * MINUTE;
    expect(await received(again)).toContain(MINA);
  });

  test('goes for me as well, but not for whoever said no', async () => {
    const at = new Date(t.clock.now).toISOString();
    const stranger = PEOPLE.find(({ id }) => ![RACHEL, PRIYA, JOSS, MINA].includes(id) && !id.includes('dexter'))!.id;
    let backend = await meanwhile((me) => {
      delete me.friendships[stranger];
      me.turnedDown = [{ requesterId: myId, addresseeId: stranger, at }];
    });
    expect(await refused(backend.friends.sendRequest(stranger))).toEqual({ kind: 'not-allowed', reason: 'asked-recently' });
    backend = await meanwhile((me) => void (me.turnedDown = [{ requesterId: stranger, addresseeId: myId, at }]));
    expect(await good(backend.friends.sendRequest(stranger))).toBe('request-sent');
  });
});

test('11: somebody who has not said they are 16 sees nobody’s list', async () => {
  const guest = setUp();
  const listId = (await good(t.backend.profiles.byId(RACHEL))).lists[0].listId;
  expect((await refused(guest.backend.sharing.friendProgress(RACHEL, listId))).kind).toMatch(/not-signed-in|not-allowed/);
});
