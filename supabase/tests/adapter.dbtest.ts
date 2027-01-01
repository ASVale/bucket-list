/**
 * The app's own adapter (`src/services/backend/supabase`) against the real migrations, as
 * several people at once: the same walk of behaviour that `LocalBackend`'s tests cover.
 */
import { device, films, good, no, type Device } from './device';
import { addPerson, buildWorld, startDatabase, uuid, type TestDatabase, type World } from './harness';

let db: TestDatabase;
let w: World;
let olive: Device;
let fern: Device;
let sid: Device;

beforeAll(async () => { db = await startDatabase(); });
afterAll(() => db.close());
beforeEach(async () => {
  w = await buildWorld(db);
  [olive, fern, sid] = [w.olive, w.fern, w.sid].map((who) => device(db, who)) as [Device, Device, Device];
});

const notFound = { kind: 'not-found' };
const notAllowed = (reason: string) => ({ kind: 'not-allowed', reason });
const NOBODY = uuid(999999);

/** Olive and Fern in one group; Olive runs it. */
async function together(name = 'Film club'): Promise<string> {
  const { id } = await good(olive.backend.groups.create(name));
  await good(olive.backend.groups.invite(id, w.fern.id));
  await good(fern.backend.groups.accept(id));
  return id;
}

describe('profiles', () => {
  test('mine has everything, and is changed only if all of it is right', async () => {
    const { profiles } = olive.backend;
    expect(await good(profiles.mine())).toMatchObject({ id: w.olive.id, username: 'olive', bio: 'OLIVE-BIO', profileVisibility: 'friends', shareActivity: true, interests: ['films'], privacyVersion: 'privacy-1' });
    expect(await no(profiles.update({ displayName: 'Olive O', bio: 'x'.repeat(5000) }))).toMatchObject({ kind: 'invalid', fields: { bio: 'too-long' } });
    expect(await good(profiles.mine())).toMatchObject({ displayName: 'Olive' });
    expect(await good(profiles.update({ displayName: '  Olive O ', bio: '', avatarId: null, interests: ['walking'], shareActivity: false }))).toMatchObject({ displayName: 'Olive O', bio: '', avatarId: null, interests: ['walking'], shareActivity: false });
    expect(await no(profiles.update({ username: 'fern' }))).toEqual({ kind: 'invalid', fields: { username: 'taken' } });
    expect(await no(profiles.update({ displayName: 'Bucket List Support' }))).toMatchObject({ kind: 'invalid' });
    expect(await good(profiles.update({ username: 'olive_two' }))).toMatchObject({ username: 'olive_two' });
  });

  test('a friend’s is shown in full, a stranger’s as a card, and somebody who blocked me not at all', async () => {
    expect(await good(fern.backend.profiles.byId(w.olive.id))).toMatchObject({ standing: 'friend', access: 'full', bio: 'OLIVE-BIO', interests: ['films'] });
    const card = await good(sid.backend.profiles.byId(w.olive.id));
    expect(card).toMatchObject({ standing: 'none', access: 'card', bio: '', interests: [], createdAt: null, mutualFriends: [] });
    expect(card).not.toHaveProperty('level');
    expect(card.lists.map((list) => list.title)).toEqual(['OLIVE-PUBLIC']);
    expect(await no(device(db, w.blake).backend.profiles.byId(w.olive.id))).toEqual(notFound);
    expect(await good(olive.backend.profiles.byId(w.blake.id))).toMatchObject({ standing: 'blocked-by-you', access: 'card', username: 'blake', lists: [] });
    expect(await no(olive.backend.profiles.byId(NOBODY))).toEqual(notFound);
    expect(await no(olive.backend.profiles.byId('rachel'))).toEqual(notFound);
  });

  test('only shared lists are named, and never a private one', async () => {
    const { lists } = await good(fern.backend.profiles.byId(w.olive.id));
    expect(lists.map((list) => list.title)).toEqual(['OLIVE-FRIENDS', 'OLIVE-PUBLIC']);
    expect(lists[0]).toMatchObject({ doneCount: 1, itemCount: 3, inCommon: false, kind: 'set', formId: 'plain' });
  });

  test('people are found by the start of a username, and private ones by all of it', async () => {
    expect((await good(sid.backend.profiles.search('@oli'))).map((one) => one.username)).toEqual(['olive']);
    expect(await good(sid.backend.profiles.search('fer'))).toEqual([]);
    expect((await good(sid.backend.profiles.search('fern'))).map((one) => one.username)).toEqual(['fern']);
    expect(await good(sid.backend.profiles.search('o'))).toEqual([]);
    expect(await good(sid.backend.profiles.byUsername('@Fern'))).toMatchObject({ username: 'fern', access: 'card' });
    expect(await good(olive.backend.profiles.byUsername('blake'))).toMatchObject({ standing: 'blocked-by-you' });
    expect(await no(sid.backend.profiles.byUsername('nobody_here'))).toEqual(notFound);
    expect(await good(sid.backend.profiles.byUsername('sid'))).toMatchObject({ standing: 'you' });
  });

  test('says which usernames are free, 60 times a minute', async () => {
    const { isUsernameAvailable } = sid.backend.profiles;
    expect(await good(isUsernameAvailable('olive'))).toBe(false);
    expect(await good(isUsernameAvailable('sid'))).toBe(true);
    expect(await no(isUsernameAvailable('a b'))).toMatchObject({ kind: 'invalid' });
    for (let i = 0; i < 58; i += 1) await good(isUsernameAvailable(`free_${i}`));
    const refused = await no(isUsernameAvailable('one_more'));
    expect(refused).toMatchObject({ kind: 'rate-limited' });
    expect((refused as { retryAfterMs: number }).retryAfterMs).toBeGreaterThan(0);
  });
});

describe('somebody part way through signing up', () => {
  const newt = (kept?: Map<string, string>) => device(db, w.newt, { invitation: w.invitation, kept });

  test('keeps the answers when the page is opened again, for nobody else', async () => {
    const kept = new Map<string, string>();
    await good(newt(kept).backend.profiles.update({ username: 'newt' }));
    expect(await good(newt(kept).backend.profiles.mine())).toMatchObject({ username: 'newt' });
    const other = db.user(uuid(60));
    await db.admin.run('insert into auth.users (id, email) values ($1, $2)', [other.id, 'other@example.test']);
    expect(await good(device(db, other, { kept }).backend.profiles.mine())).toMatchObject({ username: null });
  });

  test('has a profile that waits for the end, and can check a name with an invitation', async () => {
    const { backend } = newt();
    expect(await good(backend.profiles.mine())).toMatchObject({ id: w.newt.id, username: null, ageConfirmedAt: null, profileVisibility: 'private', shareActivity: false });
    expect(await no(backend.profiles.update({ username: 'olive' }))).toEqual({ kind: 'invalid', fields: { username: 'taken' } });
    expect(await good(backend.profiles.update({ username: 'newt', displayName: 'Newt' }))).toMatchObject({ username: 'newt', displayName: 'Newt' });
    expect(await good(backend.profiles.mine())).toMatchObject({ username: 'newt' });
    expect(await db.admin.rows('select 1 from profiles where id = $1', [w.newt.id])).toEqual([]);
    expect(await no(device(db, w.newt).backend.profiles.isUsernameAvailable('newt'))).toEqual(notAllowed('needs-invitation'));
  });

  test('can do nothing with anybody, and asks for nothing', async () => {
    const { backend, server } = newt();
    await good(backend.profiles.update({ username: 'newt' }));
    server.asked.length = 0;
    const all: Promise<unknown>[] = [
      backend.profiles.byId(w.olive.id), backend.profiles.search('olive'), backend.friends.list(), backend.friends.sendRequest(w.olive.id),
      backend.friends.block(w.olive.id), backend.groups.mine(), backend.groups.create('Mine'), backend.groups.leave(w.group),
      backend.groupLists.add(w.group, 'x'), backend.sharing.friendsWithList('films'), backend.sharing.groupProgress(w.group, w.lists.group),
      backend.community.browse(), backend.community.saveCopy(w.community), backend.comments.add({ on: 'community-list', listId: w.community }, 'Hello'),
      backend.comments.list({ on: 'community-list', listId: w.community }), backend.activity.friendsFeed(), backend.activity.recordBadge('x'),
      backend.moderation.report({ type: 'user', id: w.olive.id }, 'spam'),
    ];
    expect(await Promise.all(all.map((one) => no(one as never)))).toEqual(all.map(() => notAllowed('finish-sign-up')));
    expect(new Set(server.asked)).toEqual(new Set(['my_profile']));
  });
});

test('somebody without an account is answered on the device, and the server is not asked', async () => {
  const { backend, server } = device(db, null);
  expect(await no(backend.friends.list())).toEqual({ kind: 'not-signed-in' });
  expect(await no(backend.community.browse())).toEqual({ kind: 'not-signed-in' });
  expect(server.asked).toEqual([]);
});

describe('friends', () => {
  test('are asked, answered, and parted from', async () => {
    expect(await good(sid.backend.friends.sendRequest(w.fern.id))).toBe('request-sent');
    expect((await good(sid.backend.friends.requests())).sent.map((one) => one.person.username)).toEqual(['fern']);
    const { received } = await good(fern.backend.friends.requests());
    expect(received[0]).toMatchObject({ person: { username: 'sid', displayName: 'Sid' } });
    expect(received[0]!.sentAt).toMatch(/^\d{4}-.*\.\d{3}Z$/);
    expect(await good(fern.backend.profiles.byId(w.sid.id))).toMatchObject({ standing: 'request-received' });
    expect(await good(fern.backend.friends.accept(w.sid.id))).toBe('friend');
    expect((await good(fern.backend.friends.list())).map((one) => one.displayName)).toEqual(['Olive', 'Sid']);
    expect(await good(sid.backend.friends.remove(w.fern.id))).toBe('none');
    expect(await good(sid.backend.friends.list())).toEqual([]);
  });

  test('who ask each other are friends at once', async () => {
    await good(sid.backend.friends.sendRequest(w.fern.id));
    expect(await good(fern.backend.friends.sendRequest(w.sid.id))).toBe('friend');
  });

  test('cannot be made in ways that make no sense', async () => {
    const { friends } = sid.backend;
    expect(await no(friends.sendRequest(w.sid.id))).toEqual(notAllowed('yourself'));
    expect(await no(friends.sendRequest(NOBODY))).toEqual(notFound);
    expect(await no(friends.accept(w.olive.id))).toEqual(notAllowed('no-request'));
    expect(await no(friends.decline(w.olive.id))).toEqual(notAllowed('no-request'));
    expect(await no(friends.cancelRequest(w.olive.id))).toEqual(notAllowed('no-request'));
    expect(await no(friends.remove(w.olive.id))).toEqual(notAllowed('not-friends'));
    expect(await no(friends.unblock(w.olive.id))).toEqual(notAllowed('not-blocked'));
    expect(await no(fern.backend.friends.sendRequest(w.olive.id))).toEqual(notAllowed('already-friends'));
    await good(friends.sendRequest(w.fern.id));
    expect(await no(friends.sendRequest(w.fern.id))).toEqual(notAllowed('already-sent'));
    // Neither can take the other's part.
    expect(await no(friends.decline(w.fern.id))).toEqual(notAllowed('no-request'));
    expect(await no(fern.backend.friends.cancelRequest(w.sid.id))).toEqual(notAllowed('no-request'));
    expect(await good(fern.backend.friends.decline(w.sid.id))).toBe('none');
    expect(await no(friends.sendRequest(w.fern.id))).toEqual(notAllowed('asked-recently'));
  });

  test('who are blocked see nothing, and unblocking does not bring them back', async () => {
    expect(await good(olive.backend.friends.block(w.fern.id))).toBe('blocked-by-you');
    expect((await good(olive.backend.friends.blocked())).map((one) => one.username)).toEqual(['blake', 'fern']);
    expect(await no(fern.backend.profiles.byId(w.olive.id))).toEqual(notFound);
    expect(await no(fern.backend.friends.sendRequest(w.olive.id))).toEqual(notFound);
    expect(await good(fern.backend.friends.list())).toEqual([]);
    expect(await no(olive.backend.friends.sendRequest(w.fern.id))).toEqual(notAllowed('you-blocked-them'));
    expect(await good(olive.backend.friends.unblock(w.fern.id))).toBe('none');
    expect(await good(olive.backend.friends.list())).toEqual([]);
  });

  test('are suggested with the reason why', async () => {
    await good(sid.backend.profiles.update({ profileVisibility: 'public', interests: ['films'] }));
    await good(fern.backend.friends.sendRequest(w.sid.id));
    await good(sid.backend.friends.accept(w.fern.id));
    const found = await good(olive.backend.friends.suggestions());
    expect(found.find((one) => one.person.username === 'sid')).toMatchObject({ mutualFriends: [{ username: 'fern' }], mutualUnnamed: false, sharedInterests: ['films'] });
    await good(sid.backend.profiles.update({ profileVisibility: 'friends' }));
    expect((await good(olive.backend.friends.suggestions())).find((one) => one.person.username === 'sid')).toMatchObject({ mutualFriends: [], mutualUnnamed: true, sharedInterests: [] });
  });
});

describe('groups', () => {
  test('are made, filled with friends, and seen into only once joined', async () => {
    const id = await good(olive.backend.groups.create('  Film club ')).then((group) => group.id);
    const members = await good(olive.backend.groups.invite(id, w.fern.id));
    expect(members.map(({ person, role }) => [person.username, role])).toEqual([['olive', 'owner'], ['fern', 'invited']]);
    const asked = (await good(fern.backend.groups.mine())).find((one) => one.id === id)!;
    expect(asked).toMatchObject({ name: 'Film club', myRole: 'invited', memberCount: 1, invitedBy: { username: 'olive' }, lists: [] });
    expect(await no(fern.backend.groups.members(id))).toEqual(notFound);
    expect(await no(fern.backend.groups.rename(id, 'Mine'))).toEqual(notFound);
    expect(await good(fern.backend.groups.accept(id))).toMatchObject({ myRole: 'member', memberCount: 2, invitedBy: null });
    expect(await no(fern.backend.groups.accept(id))).toEqual(notFound);
  });

  test('refuse what is not allowed, and are not there for anybody else', async () => {
    const id = await together();
    expect(await no(olive.backend.groups.invite(id, w.fern.id))).toEqual(notAllowed('already-a-member'));
    expect(await no(olive.backend.groups.invite(id, w.sid.id))).toEqual(notAllowed('friends-only'));
    expect(await no(fern.backend.groups.rename(id, 'Ours'))).toEqual(notAllowed('owner-only'));
    expect(await no(fern.backend.groups.removeMember(id, w.olive.id))).toEqual(notAllowed('owner-only'));
    expect(await no(olive.backend.groups.removeMember(id, w.olive.id))).toEqual(notAllowed('yourself'));
    expect(await no(olive.backend.groups.removeMember(id, w.sid.id))).toEqual(notFound);
    expect(await no(olive.backend.groups.create('   '))).toMatchObject({ kind: 'invalid', fields: { name: 'empty' } });
    for (const attempt of [sid.backend.groups.members(id), sid.backend.groups.leave(id), sid.backend.groups.rename(id, 'X'), sid.backend.groups.invite(id, w.fern.id), sid.backend.groups.accept(id), sid.backend.groupLists.add(id, sid.make())]) {
      expect(await no(attempt as never)).toEqual(notFound);
    }
    expect(await good(olive.backend.groups.rename(id, 'Fellini nights'))).toMatchObject({ name: 'Fellini nights', myRole: 'owner' });
  });

  test('can be turned down, and an invitation taken back', async () => {
    const { id } = await good(olive.backend.groups.create('Film club'));
    await good(olive.backend.groups.invite(id, w.fern.id));
    await good(fern.backend.groups.leave(id));
    expect((await good(fern.backend.groups.mine())).map((one) => one.id)).toEqual([]);
    await good(olive.backend.groups.invite(id, w.fern.id));
    expect(await good(olive.backend.groups.removeMember(id, w.fern.id))).toHaveLength(1);
    expect(await no(fern.backend.groups.accept(id))).toEqual(notFound);
  });
});

describe('a group’s lists', () => {
  test('start with nothing ticked, linked to mine, which stays as it was', async () => {
    const id = await together();
    const mine = olive.make();
    await good(olive.backend.sharing.get(mine));
    const put = await good(olive.backend.groupLists.add(id, mine));
    expect(put).toEqual({ listId: expect.any(String), added: true, personalId: mine });
    expect(put.listId).not.toBe(mine);
    expect(await good(olive.backend.groupLists.add(id, mine))).toEqual({ ...put, added: false });
    expect(await good(olive.backend.groupLists.add(id, put.listId))).toEqual({ ...put, added: false });
    expect(await good(olive.backend.sharing.get(mine))).toMatchObject({ visibility: 'groups', groupId: null, inGroups: [{ groupId: id, listId: put.listId }], readers: [{ username: 'fern' }] });
    expect(await good(olive.backend.sharing.get(put.listId))).toMatchObject({ visibility: 'group', groupId: id, readers: [{ username: 'fern' }] });
    const [group] = (await good(fern.backend.groups.mine())).filter((one) => one.id === id);
    expect(group!.lists[0]).toMatchObject({ title: 'Films to see', doneCount: 0, itemCount: 3, personalId: null, addedBy: { username: 'olive' }, canTakeOut: false, lastTick: null, lastComment: null });
  });

  test('are ticked by anybody, for everybody', async () => {
    const id = await together();
    const { listId } = await good(olive.backend.groupLists.add(id, olive.make()));
    await fern.sync.syncNow();
    expect(await good(fern.backend.sharing.setGroupTick(id, listId, 'heat', true))).toMatchObject({ ticks: { heat: { by: { username: 'fern' } } } });
    const seen = await good(olive.backend.sharing.groupProgress(id, listId));
    expect(seen.ticks.heat!.by).toMatchObject({ username: 'fern' });
    expect(seen.tally.map(({ person, count }) => [person.username, count])).toEqual([['fern', 1], ['olive', 0]]);
    const [group] = (await good(olive.backend.groups.mine())).filter((one) => one.id === id);
    expect(group!.lists[0]).toMatchObject({ doneCount: 1, lastTick: { itemId: 'heat', title: 'The film heat', by: { username: 'fern' } } });
    expect((await good(olive.backend.sharing.setGroupTick(id, listId, 'heat', false))).ticks).toEqual({});
    expect(await no(olive.backend.sharing.setGroupTick(id, listId, 'nope', true))).toEqual(notFound);
    expect(await no(sid.backend.sharing.groupProgress(id, listId))).toEqual(notFound);
    expect(await no(olive.backend.sharing.groupProgress(w.group, listId))).toEqual(notFound);
  });

  test('show what members thought of a thing, and not from a private list', async () => {
    const id = await together();
    const mine = olive.make();
    const { listId } = await good(olive.backend.groupLists.add(id, mine));
    const own = olive.sync.trackerIdOf(mine)!;
    await w.olive.run(`insert into entries (tracker_id, item_id, status, sentiment, rating_position) values ($1, 'ran', 'done', 'loved', 0)`, [own]);
    await w.olive.run(`insert into entry_notes (tracker_id, item_id, body) values ($1, 'ran', 'All that rain')`, [own]);
    await fern.sync.syncNow();
    const seen = await good(fern.backend.sharing.groupProgress(id, listId));
    expect(seen.words).toEqual({ ran: [{ person: expect.objectContaining({ username: 'olive' }), note: 'All that rain', sentiment: 'loved', score: 10 }] });
    expect(seen.doneThemselves).toEqual({ ran: [{ person: expect.objectContaining({ username: 'olive' }), at: expect.any(String) }] });
    expect(await good(olive.backend.sharing.setVisibility(mine, 'private'))).toMatchObject({ visibility: 'private', readers: [] });
    expect(await good(fern.backend.sharing.groupProgress(id, listId))).toMatchObject({ words: {}, doneThemselves: {} });
  });

  test('can be ready-made: one that ships with the app, or a member’s', async () => {
    const id = await together();
    const put = await good(olive.backend.groupLists.addReadyMade(id, 'peaks', 'contour-map'));
    expect(put).toMatchObject({ added: true, personalId: null });
    expect(await good(fern.backend.groupLists.addReadyMade(id, 'peaks'))).toMatchObject({ added: false });
    expect(await good(olive.backend.sharing.groupProgress(id, put.listId))).toMatchObject({ list: { title: 'Peaks', formId: 'contour-map', items: [{ id: 'ben', group: 'Scotland', lat: 56.8, lng: -5 }] } });
    expect(await good(fern.backend.groupLists.addReadyMade(id, w.community))).toMatchObject({ added: true });
    expect(await no(fern.backend.groupLists.addReadyMade(id, 'no-such-list'))).toEqual(notFound);
    expect(await no(fern.backend.groupLists.addReadyMade(id, NOBODY))).toEqual(notFound);
    // Saving the same one myself links the two.
    await good(fern.backend.community.saveCopy('peaks'));
    await fern.sync.syncNow();
    const [group] = (await good(fern.backend.groups.mine())).filter((one) => one.id === id);
    expect(group!.lists.find((list) => list.title === 'Peaks')).toMatchObject({ personalId: 'peaks' });
  });

  test('can be new and empty, kept, linked and parted', async () => {
    const id = await together();
    const made = await good(olive.backend.groupLists.create(id, { title: 'Plays', kind: 'queue', formId: 'plain', ranked: false, wording: films.wording }));
    expect(made).toMatchObject({ added: true, personalId: null });
    expect(await no(olive.backend.groupLists.create(id, { title: ' ', kind: 'queue', formId: 'plain', ranked: false, wording: films.wording }))).toMatchObject({ kind: 'invalid' });
    const { listId } = await good(olive.backend.groupLists.add(id, olive.make()));
    await fern.sync.syncNow();
    const kept = await good(fern.backend.groupLists.keepCopy(id, listId));
    expect(kept.added).toBe(true);
    expect(fern.lists.get(kept.listId)).toMatchObject({ visibility: 'groups' });
    expect(await good(fern.backend.groupLists.keepCopy(id, listId))).toEqual({ ...kept, added: false });
    expect(await good(fern.backend.groupLists.link(id, listId, null))).toEqual({ personalId: null });
    const other = fern.make({ id: 'other', items: [{ id: 'unlike', title: 'Unlike' }] });
    expect(await no(fern.backend.groupLists.link(id, listId, other))).toEqual(notAllowed('nothing-in-common'));
    expect(await no(fern.backend.groupLists.link(id, listId, listId))).toEqual(notAllowed('group-list'));
    expect(await good(fern.backend.groupLists.linkable(id, listId))).toEqual([{ listId: kept.listId, title: 'Films to see', inCommon: 3 }]);
    expect(await good(fern.backend.groupLists.link(id, listId, kept.listId))).toEqual({ personalId: kept.listId });
  });

  test('are taken out by whoever put them in or runs the group, and nobody loses what is theirs', async () => {
    const id = await together();
    const { listId } = await good(olive.backend.groupLists.add(id, olive.make()));
    await fern.sync.syncNow();
    await good(fern.backend.sharing.setGroupTick(id, listId, 'heat', true));
    expect(await no(fern.backend.groupLists.takeOut(id, listId))).toEqual(notAllowed('not-yours-to-take-out'));
    expect(await no(sid.backend.groupLists.takeOut(id, listId))).toEqual(notFound);
    expect(await good(olive.backend.groupLists.takeOut(id, listId))).toEqual({ keptAs: 'list-1' });
    await fern.sync.syncNow();
    const kept = fern.lists.all().filter((own) => own.visibility !== 'group');
    expect(kept.map((own) => [own.collection.title, own.visibility, Object.keys(own.tracker.entries)])).toEqual([['Films to see', 'private', ['heat']]]);
  });

  test('stay with somebody who leaves, as a private one, with what they had just ticked', async () => {
    const id = await together();
    const { listId } = await good(olive.backend.groupLists.add(id, olive.make()));
    await fern.sync.syncNow();
    // Ticked on the device and not sent: leaving sends it first.
    fern.phone.tick(listId, 'alien');
    await good(fern.backend.groups.leave(id));
    const kept = fern.lists.all();
    expect(kept.map((one) => [one.visibility, one.groupId, Object.keys(one.tracker.entries)])).toEqual([['private', null, ['alien']]]);
    expect(await no(fern.backend.sharing.groupProgress(id, listId))).toEqual(notFound);
    expect(await no(fern.backend.groups.members(id))).toEqual(notFound);
  });

  test('keep what was written there and not sent, when somebody leaves or the list is taken out', async () => {
    const id = await together();
    const { listId } = await good(olive.backend.groupLists.add(id, olive.make()));
    const other = await good(olive.backend.groupLists.addReadyMade(id, 'peaks'));
    await fern.sync.syncNow();
    expect(fern.server.asked).toContain('sync_look');
    const write = (list: string, item: string, note: string) => {
      fern.phone.tick(list, item);
      fern.phone.rate(list, item, 'loved');
      fern.phone.note(list, item, note);
    };
    const mine = () => fern.lists.all().map((own) => [own.collection.title, own.visibility, Object.values(own.tracker.entries).map(({ itemId, note, sentiment }) => [itemId, note, sentiment])]);
    write(other.listId, 'ben', 'Mist all the way');
    // Taken out by somebody else before this got there.
    await good(olive.backend.groupLists.takeOut(id, other.listId));
    await fern.sync.syncNow();
    expect(mine()).toEqual(expect.arrayContaining([['Peaks', 'private', [['ben', 'Mist all the way', 'loved']]]]));
    write(listId, 'heat', 'That diner');
    await good(fern.backend.groups.leave(id));
    expect(mine()).toHaveLength(2);
    expect(mine()).toEqual(expect.arrayContaining([['Films to see', 'private', [['heat', 'That diner', 'loved']]], ['Peaks', 'private', [['ben', 'Mist all the way', 'loved']]]]));
    // The same on another device of hers.
    const tablet = device(db, w.fern);
    await tablet.sync.syncNow();
    expect(tablet.lists.all().map((own) => own.collection.title).sort()).toEqual(['Films to see', 'Peaks']);
  });

  test('are not changed as a whole while this device cannot send what it has', async () => {
    const id = await together();
    const { listId } = await good(olive.backend.groupLists.add(id, olive.make()));
    const real = olive.sync.syncNow;
    olive.sync.syncNow = async () => false;
    olive.server.asked.length = 0;
    expect(await no(olive.backend.groups.leave(id))).toEqual({ kind: 'offline' });
    expect(await no(olive.backend.groupLists.takeOut(id, listId))).toEqual({ kind: 'offline' });
    expect(await no(olive.backend.groupLists.link(id, listId, null))).toEqual({ kind: 'offline' });
    expect(await no(olive.backend.sharing.setVisibility('list-1', 'public'))).toEqual({ kind: 'offline' });
    expect(olive.server.asked.filter((what) => ['leave_group', 'trackers', 'link_group_list'].includes(what))).toEqual([]);
    olive.sync.syncNow = real;
  });
});

describe('who can see a list of mine', () => {
  test('is as I say, once the server has it', async () => {
    const mine = olive.make();
    await olive.sync.syncNow();
    const seenBy = async (who: Device) => (await good(who.backend.profiles.byId(w.olive.id))).lists.some((list) => list.title === 'Films to see');
    expect(await seenBy(fern)).toBe(false);
    expect(await good(olive.backend.sharing.setVisibility(mine, 'friends'))).toEqual({ listId: mine, visibility: 'friends', groupId: null, inGroups: [], readers: [] });
    expect([await seenBy(fern), await seenBy(sid)]).toEqual([true, false]);
    await good(olive.backend.sharing.setVisibility(mine, 'public'));
    expect([await seenBy(fern), await seenBy(sid)]).toEqual([true, true]);
    await good(olive.backend.sharing.setVisibility(mine, 'groups'));
    expect([await seenBy(fern), await seenBy(sid)]).toEqual([false, false]);
    expect(await no(olive.backend.sharing.setVisibility(mine, 'group'))).toEqual({ kind: 'invalid', fields: { groupId: 'group-needed' } });
    expect(await no(olive.backend.sharing.setVisibility('nope', 'public'))).toEqual(notFound);
    const [group] = await good(olive.backend.groups.mine());
    expect(await no(olive.backend.sharing.setVisibility(group!.lists[0]!.listId, 'private'))).toEqual(notAllowed('group-list'));
    expect(await good(olive.backend.sharing.setVisibility(mine, 'group', w.group))).toMatchObject({ visibility: 'groups', inGroups: [{ groupId: w.group }] });
  });

  test('is the same on another device of mine, whichever it was changed on', async () => {
    const mine = olive.make();
    await good(olive.backend.sharing.setVisibility(mine, 'private'));
    const tablet = device(db, w.olive);
    await tablet.sync.syncNow();
    const there = tablet.sync.listIdOf(olive.sync.trackerIdOf(mine)!)!;
    expect(tablet.lists.get(there)).toMatchObject({ visibility: 'private' });
    await good(tablet.backend.sharing.setVisibility(there, 'friends'));
    await olive.sync.syncNow();
    expect(olive.lists.get(mine)).toMatchObject({ visibility: 'friends' });
    expect(await good(olive.backend.sharing.get(mine))).toMatchObject({ visibility: 'friends' });
  });

  test('lets friends compare, by the same ready-made list whoever has it', async () => {
    await good(olive.backend.community.saveCopy('films'));
    await good(olive.backend.sharing.setVisibility('films', 'friends'));
    olive.phone.tick('films', 'ran', new Date('2026-12-01T10:00:00.000Z'));
    await olive.sync.syncNow();
    const before = await good(fern.backend.sharing.friendProgress(w.olive.id, 'films'));
    expect(before).toMatchObject({ person: { username: 'olive' }, list: { listId: 'films', inCommon: false, doneCount: 1 }, entries: { ran: { status: 'done', doneAt: '2026-12-01T10:00:00.000Z' } }, overlap: null });
    await good(fern.backend.community.saveCopy('films'));
    const after = await good(fern.backend.sharing.friendProgress(w.olive.id, 'films'));
    expect(after.overlap).not.toBeNull();
    expect(await good(fern.backend.sharing.friendsWithList('films'))).toEqual([{ person: expect.objectContaining({ username: 'olive' }), doneCount: 1, itemCount: 3 }]);
    expect(await good(fern.backend.sharing.friendsWhoHaveDone('films', 'ran'))).toEqual([{ person: expect.objectContaining({ username: 'olive' }), doneAt: '2026-12-01T10:00:00.000Z' }]);
    expect(await good(fern.backend.sharing.friendsWhoHaveDone('films', 'heat'))).toEqual([]);
    expect(await good(sid.backend.sharing.friendsWithList('films'))).toEqual([]);
    expect(await no(sid.backend.sharing.friendProgress(w.olive.id, 'films'))).toEqual(notFound);
    expect(await no(fern.backend.sharing.friendProgress(w.olive.id, w.lists.private))).toEqual(notFound);
  });
});

describe('community lists', () => {
  test('are what members published and then what ships with the app, in pages without repeats', async () => {
    const all = await good(sid.backend.community.browse());
    expect(all.items.map((list) => list.title)).toEqual(expect.arrayContaining(['OLIVE-PUBLIC', 'Official peaks']));
    expect(all.items.slice(-2).map((list) => list.id)).toEqual(['films', 'peaks']);
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page: { items: { id: string }[]; nextCursor: string | null } = await good(sid.backend.community.browse({ limit: 1, cursor }));
      seen.push(...page.items.map((list) => list.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen.sort()).toEqual(all.items.map((list) => list.id).sort());
    expect(new Set(seen).size).toBe(seen.length);
    expect(await no(sid.backend.community.browse({ cursor: 'rubbish' }))).toMatchObject({ kind: 'invalid', fields: { cursor: 'malformed' } });
  });

  test('can be searched and filtered', async () => {
    const titles = async (query: Parameters<typeof sid.backend.community.browse>[0]) => (await good(sid.backend.community.browse(query))).items.map((list) => list.title);
    expect(await titles({ search: 'worth' })).toEqual(['Films worth seeing']);
    expect(await titles({ interests: ['walking'] })).toEqual(['Peaks']);
    expect(await titles({ authorId: w.olive.id })).toEqual(['OLIVE-PUBLIC']);
    expect(await titles({ authorId: 'me' })).toEqual([]);
  });

  test('are saved once, in the style that was chosen', async () => {
    const saved = await good(fern.backend.community.saveCopy(w.community, 'end-credits'));
    expect(saved.added).toBe(true);
    expect(fern.lists.get(saved.listId)!.collection).toMatchObject({ title: 'OLIVE-PUBLIC', formId: 'end-credits' });
    expect(await good(fern.backend.community.saveCopy(w.community, 'plain'))).toEqual({ ...saved, added: false });
    expect(await good(fern.backend.community.get(w.community))).toMatchObject({ savedByYou: true, author: { username: 'olive' }, collection: { items: [{ id: 'one', title: 'Item one', group: 'First' }, { id: 'two' }, { id: 'three' }] } });
    expect((await good(fern.backend.community.get(w.community)))).not.toHaveProperty('takenCount');
    expect(await good(olive.backend.community.get(w.community))).toMatchObject({ takenCount: 1 });
    expect(await good(fern.backend.community.get('films'))).toMatchObject({ official: true, title: 'Films worth seeing', savedByYou: false, collection: { items: [{ id: 'heat' }, { id: 'ran' }, { id: 'alien' }] } });
    expect(await no(fern.backend.community.get('nope'))).toEqual(notFound);
    expect(await no(fern.backend.community.saveCopy(NOBODY))).toEqual(notFound);
  });

  test('are published without progress, updated in place, and taken down', async () => {
    const mine = fern.make();
    const list = await good(fern.backend.community.publish(mine, { title: 'My films', description: 'Three good ones', interests: ['films'] }));
    expect(list).toMatchObject({ title: 'My films', itemCount: 3, author: { username: 'fern' }, takenCount: 0, listId: mine, official: false });
    const again = await good(fern.backend.community.publish(mine, { description: 'Still good', interests: [] }));
    expect(again).toMatchObject({ id: list.id, title: 'Films to see', description: 'Still good' });
    expect(await no(fern.backend.community.publish('nope', { description: 'x', interests: [] }))).toEqual(notFound);
    const empty = fern.make({ id: 'empty', items: [] });
    expect(await no(fern.backend.community.publish(empty, { description: 'x', interests: [] }))).toEqual({ kind: 'invalid', fields: { items: 'empty' } });
    expect(await no(sid.backend.community.unpublish(list.id))).toEqual(notFound);
    await good(fern.backend.community.unpublish(list.id));
    expect(await no(sid.backend.community.get(list.id))).toEqual(notFound);
  });

  test('that ship with the app are still there with no connection', async () => {
    await good(sid.backend.profiles.mine());
    sid.server.cut = true;
    expect((await good(sid.backend.community.browse())).items.map((list) => list.id)).toEqual(['films', 'peaks']);
    expect(await no(sid.backend.community.browse({ authorId: w.olive.id }))).toEqual({ kind: 'offline' });
    expect(await good(sid.backend.community.saveCopy('films'))).toEqual({ listId: 'films', added: true });
  });
});

describe('comments', () => {
  const onCommunity = () => ({ on: 'community-list' as const, listId: w.community });

  test('are added, read newest first in pages, and removed', async () => {
    for (const body of ['First', 'Second', 'Third']) await good(fern.backend.comments.add(onCommunity(), body));
    const first = await good(sid.backend.comments.list(onCommunity(), { limit: 2 }));
    expect(first.items.map((one) => one.body)).toEqual(['Third', 'Second']);
    expect(first.items[0]).toMatchObject({ mine: false, canRemove: false, author: { username: 'fern' } });
    const rest = await good(sid.backend.comments.list(onCommunity(), { limit: 2, cursor: first.nextCursor }));
    expect([rest.items.map((one) => one.body), rest.nextCursor]).toEqual([['First'], null]);
    expect(await no(sid.backend.comments.remove(first.items[0]!.id))).toEqual(notFound);
    // The visitors' book is its owner's to tidy.
    expect((await good(olive.backend.comments.list(onCommunity()))).items[0]).toMatchObject({ mine: false, canRemove: true });
    await good(olive.backend.comments.remove(first.items[0]!.id));
    await good(fern.backend.comments.remove(first.items[1]!.id));
    expect((await good(sid.backend.comments.list(onCommunity()))).items.map((one) => one.body)).toEqual(['First']);
    expect(await no(sid.backend.comments.list(onCommunity(), { cursor: 'x' }))).toMatchObject({ kind: 'invalid' });
  });

  test('are checked, and limited to 5 a minute', async () => {
    expect(await no(fern.backend.comments.add(onCommunity(), '  '))).toEqual({ kind: 'invalid', fields: { body: 'empty' } });
    for (let i = 0; i < 5; i += 1) await good(fern.backend.comments.add(onCommunity(), `Number ${i}`));
    expect(await no(fern.backend.comments.add(onCommunity(), 'One more'))).toMatchObject({ kind: 'rate-limited' });
  });

  test('can be on a list that ships with the app, for every member', async () => {
    const films = { on: 'community-list' as const, listId: 'films' };
    await good(fern.backend.comments.add(films, 'Ran is long'));
    expect((await good(sid.backend.comments.list(films))).items.map((one) => one.body)).toEqual(['Ran is long']);
    expect((await good(sid.backend.comments.list({ on: 'community-list', listId: 'peaks' }))).items).toEqual([]);
  });

  test('on a group’s list are for its members, and counted in one go', async () => {
    const id = await together();
    const { listId } = await good(olive.backend.groupLists.add(id, olive.make()));
    const about = { on: 'item' as const, listId, itemId: 'heat', groupId: id };
    await fern.sync.syncNow();
    await good(fern.backend.comments.add(about, 'Tonight?'));
    expect((await good(olive.backend.comments.list(about))).items.map((one) => one.body)).toEqual(['Tonight?']);
    expect(await good(olive.backend.comments.counts(id, listId))).toEqual({ heat: 1 });
    const [group] = (await good(olive.backend.groups.mine())).filter((one) => one.id === id);
    expect(group!.lists[0]).toMatchObject({ lastComment: { itemId: 'heat', title: 'The film heat', body: 'Tonight?', author: { username: 'fern' } } });
    expect(await no(sid.backend.comments.list(about))).toEqual(notFound);
    expect(await no(sid.backend.comments.add(about, 'Me too'))).toEqual(notFound);
    await good(fern.backend.groups.leave(id));
    expect(await no(fern.backend.comments.list(about))).toEqual(notFound);
  });

  test('on a friend’s list go only where it is shared', async () => {
    const about = (listId: string) => ({ on: 'item' as const, listId, itemId: 'one', owner: w.olive.id });
    const [shared] = (await good(fern.backend.profiles.byId(w.olive.id))).lists;
    await good(fern.backend.comments.add(about(shared!.listId), 'Good choice'));
    await olive.sync.syncNow();
    const mine = olive.sync.listIdOf(w.lists.friends)!;
    expect((await good(olive.backend.comments.list({ on: 'item', listId: mine, itemId: 'one', owner: 'me' }))).items[0]).toMatchObject({ body: 'Good choice', mine: false, canRemove: false });
    expect(await no(sid.backend.comments.list(about(w.lists.friends)))).toEqual(notFound);
    expect(await no(fern.backend.comments.add(about(w.lists.private), 'Hm'))).toEqual(notFound);
    expect(await no(olive.backend.comments.list({ on: 'item', listId: olive.make(), itemId: 'heat', owner: 'me' }))).toEqual(notAllowed('not-shared'));
  });
});

describe('activity', () => {
  test('of friends who share it, newest first, in pages', async () => {
    const { items } = await good(fern.backend.activity.friendsFeed());
    expect(items.length).toBeGreaterThan(2);
    expect(items.map((one) => Date.parse(one.at))).toEqual(items.map((one) => Date.parse(one.at)).sort((a, b) => b - a));
    expect(items.find((one) => one.kind === 'ticked')).toMatchObject({ person: { username: 'olive' }, item: { id: 'one', title: 'Item one' }, sentiment: 'loved', list: { wording: { done: 'done' } } });
    expect(items.find((one) => one.kind === 'published')).toMatchObject({ list: { id: w.community, title: 'OLIVE-PUBLIC' } });
    expect(items.find((one) => one.kind === 'badge')).toMatchObject({ badgeId: 'groundhopper' });
    expect(JSON.stringify(items)).not.toMatch(/OLIVE-(PRIVATE|GROUP|NOTE)/);
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page: { items: { id: string }[]; nextCursor: string | null } = await good(fern.backend.activity.friendsFeed({ limit: 1, cursor }));
      seen.push(...page.items.map((one) => one.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toEqual(items.map((one) => one.id));
    expect((await good(sid.backend.activity.friendsFeed())).items).toEqual([]);
  });

  test('of my own comes from my lists, with what I published and earned', async () => {
    await olive.sync.syncNow();
    const { items } = await good(olive.backend.activity.mine());
    expect(new Set(items.map((one) => one.kind))).toEqual(new Set(['ticked', 'published', 'badge']));
    await good(olive.backend.activity.recordBadge('groundhopper'));
    expect(items.filter((one) => one.kind === 'badge')).toHaveLength(1);
  });
});

describe('reports', () => {
  test('are kept once, hide what was reported, and are never about oneself', async () => {
    const { moderation, community } = sid.backend;
    await good(moderation.report({ type: 'community-list', id: w.community }, 'spam', 'Selling things'));
    await good(moderation.report({ type: 'community-list', id: w.community }, 'spam'));
    expect(await no(community.get(w.community))).toEqual(notFound);
    await good(community.browse());
    await good(moderation.report({ type: 'community-list', id: 'films' }, 'something-else'));
    await good(moderation.report({ type: 'community-list', id: 'films' }, 'something-else'));
    expect((await good(community.browse())).items.map((list) => list.id)).not.toContain('films');
    const { id } = await good(fern.backend.comments.add({ on: 'community-list', listId: 'peaks' }, 'Rude words'));
    await good(sid.backend.comments.report(id, 'unkind'));
    expect((await good(sid.backend.comments.list({ on: 'community-list', listId: 'peaks' }))).items).toEqual([]);
    expect(await no(fern.backend.comments.report(id, 'unkind'))).toEqual(notAllowed('your-own'));
    expect(await no(moderation.report({ type: 'user', id: w.sid.id }, 'spam'))).toEqual(notAllowed('your-own'));
    expect(await no(olive.backend.moderation.report({ type: 'community-list', id: w.community }, 'spam'))).toEqual(notAllowed('your-own'));
    expect(await no(moderation.report({ type: 'user', id: w.olive.id }, 'constructor' as never))).toEqual({ kind: 'invalid', fields: { reason: 'malformed' } });
    await good(moderation.report({ type: 'user', id: w.olive.id }, 'impersonation'));
    expect(await db.admin.value('select count(*)::int from reports where reporter_id = $1', [w.sid.id])).toBe(4);
  });
});

describe('levels and badges', () => {
  type Live = Device & { member(id: string | null): Promise<void>; front(): void };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 300));

  test('are told when they change, and what is new goes in the feed', async () => {
    let badges = [{ badgeId: 'first-tick', tier: 1, at: '2026-12-01T00:00:00.000Z' }];
    const phone = device(db, w.olive, { rewards: () => ({ level: 7, badges }) }) as Live;
    await phone.member(w.olive.id);
    await settle();
    expect(await good(fern.backend.profiles.byId(w.olive.id))).toMatchObject({ level: 7 });
    const told = () => phone.server.asked.filter((what) => what === 'show_rewards').length;
    expect(told()).toBe(1);
    phone.front();
    await settle();
    expect(told()).toBe(1);
    badges = [...badges, { badgeId: 'regular', tier: 1, at: '2026-12-30T00:00:00.000Z' }];
    phone.front();
    await settle();
    expect((await w.olive.rows(`select ref from reward_events where ref = 'regular'`))).toHaveLength(1);
  });
});

describe('without a connection', () => {
  test('every question fails as offline, and one that is not answered does not wait for ever', async () => {
    await good(fern.backend.profiles.mine());
    fern.server.cut = true;
    for (const attempt of [fern.backend.friends.list(), fern.backend.groups.mine(), fern.backend.profiles.mine(), fern.backend.activity.friendsFeed(), fern.backend.profiles.byId(w.olive.id)]) {
      expect(await no(attempt as never)).toEqual({ kind: 'offline' });
    }
    const slow = device(db, w.fern, { limitMs: 60 });
    slow.server.silent = true;
    expect(await no(slow.backend.friends.list())).toEqual({ kind: 'offline' });
  });

  test('nor does a change to a whole list, which is then not made', async () => {
    const slow = device(db, w.olive, { limitMs: 1500 });
    await good(slow.backend.groups.create('Film club'));
    const mine = slow.make();
    slow.server.silent = true;
    slow.server.asked.length = 0;
    expect(await no(slow.backend.sharing.setVisibility(mine, 'public'))).toEqual({ kind: 'offline' });
    expect(slow.lists.get(mine)).toMatchObject({ visibility: 'groups' });
    expect(slow.server.asked).toEqual(['sync_look']);
    await slow.sync.stopSync();
  });
});

test('nobody new is invented: a member with no friends sees nobody', async () => {
  const lone = device(db, await addPerson(db, 40, 'lone_one'));
  expect(await good(lone.backend.friends.list())).toEqual([]);
  expect(await good(lone.backend.friends.requests())).toEqual({ received: [], sent: [] });
  expect(await good(lone.backend.groups.mine())).toEqual([]);
  expect((await good(lone.backend.activity.friendsFeed())).items).toEqual([]);
});
