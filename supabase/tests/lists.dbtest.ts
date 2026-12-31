/** Lists, items, ticks, notes and groups, attacked from every side. */
import { befriend, buildWorld, createList, NOBODY, refused, startDatabase, uuid, type Actor, type TestDatabase, type World } from './harness';

let db: TestDatabase;
let w: World;
beforeAll(async () => {
  db = await startDatabase();
}, 60000);
beforeEach(async () => {
  w = await buildWorld(db);
});
afterAll(() => db.close());

const LIST_TABLES = {
  trackers: 'id = $1 and $2::uuid is not null',
  collections: '$1::uuid is not null and id = $2',
  items: '$1::uuid is not null and collection_id = $2',
  entries: 'tracker_id = $1 and $2::uuid is not null',
  entry_notes: 'tracker_id = $1 and $2::uuid is not null',
};

/** How many rows of each table about one list this person can read. */
async function canRead(who: Actor, list: string) {
  const seen: Record<string, number> = {};
  const collection = await db.admin.value('select collection_id from trackers where id = $1', [list]);
  for (const [table, where] of Object.entries(LIST_TABLES)) {
    seen[table] = (await who.rows(`select * from ${table} where ${where}`, [list, collection])).length;
  }
  seen.shared_items = (await who.rows('select * from shared_items($1)', [list])).length;
  seen.shared_progress = (await who.rows('select * from shared_progress($1)', [[list]])).length;
  return seen;
}
const NOTHING = { trackers: 0, collections: 0, items: 0, entries: 0, entry_notes: 0, shared_items: 0, shared_progress: 0 };
/** A friend's list: what is done (1 of 2 entries), and only through the function for it. Never the note. */
const SHARED = { ...NOTHING, collections: 1, items: 3, shared_items: 3, shared_progress: 1 };
/** A stranger's public list: its items too only through theirs, which leaves out where a recipe came from. */
const PUBLIC = { ...SHARED, items: 0 };
const OWN = { trackers: 1, collections: 1, items: 3, entries: 2, entry_notes: 1, shared_items: 3, shared_progress: 1 };

/** Every way the person could write to the list; each must change nothing. */
async function expectCannotWrite(who: Actor, list: string) {
  const collection = await db.admin.value('select collection_id from trackers where id = $1', [list]);
  await refused(who.run(`insert into entries (tracker_id, item_id, status) values ($1, 'three', 'done')`, [list]));
  await refused(who.run(`insert into entry_notes (tracker_id, item_id, body) values ($1, 'two', 'x')`, [list]));
  await refused(who.run(`insert into items (collection_id, id, title) values ($1, 'new', 'New')`, [collection]));
  for (const sql of [
    `update entries set status = 'todo' where tracker_id = $1`,
    'delete from entries where tracker_id = $1',
    `update entry_notes set body = 'x' where tracker_id = $1`,
    'delete from entry_notes where tracker_id = $1',
    `update trackers set visibility = 'public' where id = $1`,
    'delete from trackers where id = $1',
  ]) {
    expect([sql, (await who.run(sql, [list])).count]).toEqual([sql, 0]);
  }
  for (const sql of [
    `update collections set title = 'x' where id = $1`,
    'delete from collections where id = $1',
    `update items set title = 'x' where collection_id = $1`,
    'delete from items where collection_id = $1',
  ]) {
    expect([sql, (await who.run(sql, [collection])).count]).toEqual([sql, 0]);
  }
}

describe('who can read a list', () => {
  test('private: the owner only', async () => {
    expect(await canRead(w.olive, w.lists.private)).toEqual(OWN);
    for (const who of [w.fern, w.sid, w.blake, w.gemma, w.newt]) {
      expect(await canRead(who, w.lists.private)).toEqual(NOTHING);
    }
  });

  test('friends: accepted friends, without notes or what is still to do', async () => {
    expect(await canRead(w.fern, w.lists.friends)).toEqual(SHARED);
    for (const who of [w.sid, w.blake, w.gemma, w.newt]) {
      expect(await canRead(who, w.lists.friends)).toEqual(NOTHING);
    }
    await w.sid.run('select send_friend_request($1)', [w.olive.id]);
    expect(await canRead(w.sid, w.lists.friends)).toEqual(NOTHING);
    await w.olive.run('select accept_friend_request($1)', [w.sid.id]);
    expect(await canRead(w.sid, w.lists.friends)).toEqual(SHARED);
    await w.olive.run('delete from friendships where requester_id = $1', [w.sid.id]);
    expect(await canRead(w.sid, w.lists.friends)).toEqual(NOTHING);
  });

  test('public: anyone signed in, except across a block', async () => {
    expect(await canRead(w.fern, w.lists.public)).toEqual(SHARED);
    for (const who of [w.sid, w.gemma]) expect(await canRead(who, w.lists.public)).toEqual(PUBLIC);
    expect(await canRead(w.blake, w.lists.public)).toEqual(NOTHING);
    await w.sid.run('select block_user($1)', [w.olive.id]);
    expect(await canRead(w.sid, w.lists.public)).toEqual(NOTHING);
  });

  test('group: members, before and after joining and leaving', async () => {
    const asMember = { ...OWN, entry_notes: 0 };
    expect(await canRead(w.gemma, w.lists.group)).toEqual(asMember);
    for (const who of [w.fern, w.sid, w.blake]) expect(await canRead(who, w.lists.group)).toEqual(NOTHING);
    await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
    expect(await canRead(w.fern, w.lists.group)).toEqual(NOTHING);
    await w.fern.run('select accept_group_invite($1)', [w.group]);
    expect(await canRead(w.fern, w.lists.group)).toEqual(asMember);
    await w.fern.run('select leave_group($1)', [w.group]);
    expect(await canRead(w.fern, w.lists.group)).toEqual(NOTHING);
    await expectCannotWrite(w.fern, w.lists.group);
  });

  test('not signed in: refused outright', async () => {
    for (const table of Object.keys(LIST_TABLES)) await refused(db.anon.rows(`select * from ${table}`));
  });

  test('making a list private again takes it away at once', async () => {
    await w.olive.run(`update trackers set visibility = 'private' where id = $1`, [w.lists.public]);
    expect(await canRead(w.sid, w.lists.public)).toEqual(NOTHING);
  });
});

describe('notes', () => {
  const notes = (who: Actor, list: string) => who.rows('select body from entry_notes where tracker_id = $1', [list]);

  test('are read by nobody but their writer, however the list is shared', async () => {
    await w.gemma.run(`insert into entry_notes (tracker_id, item_id, body) values ($1, 'one', 'GEMMA')`, [w.lists.group]);
    for (const list of Object.values(w.lists)) {
      for (const who of [w.fern, w.sid, w.blake, w.newt]) expect(await notes(who, list)).toEqual([]);
    }
    expect(await notes(w.gemma, w.lists.group)).toEqual([{ body: 'GEMMA' }]);
    expect(await notes(w.olive, w.lists.group)).toEqual([{ body: 'OLIVE-NOTE-group' }]);
  });

  test('cannot be signed as somebody else or stuck on an unknown item', async () => {
    await refused(w.gemma.run(`insert into entry_notes (tracker_id, item_id, author_id, body) values ($1, 'two', $2, 'x')`, [w.lists.group, w.olive.id]));
    await refused(w.olive.run(`insert into entry_notes (tracker_id, item_id, body) values ($1, 'nope', 'x')`, [w.lists.private]), /foreign key/);
    await refused(w.olive.run(`insert into entry_notes (tracker_id, item_id, body) values ($1, 'two', $2)`, [w.lists.private, 'x'.repeat(2001)]), /check constraint/);
  });
});

describe('who can write to a list', () => {
  test.each(['private', 'friends', 'public'] as const)('%s: nobody but the owner', async (kind) => {
    for (const who of [w.fern, w.sid, w.blake, w.gemma]) await expectCannotWrite(who, w.lists[kind]);
    expect(await canRead(w.olive, w.lists[kind])).toEqual(OWN);
  });

  test('group: nobody outside it', async () => {
    for (const who of [w.fern, w.sid, w.blake]) await expectCannotWrite(who, w.lists.group);
  });

  test('the owner can change, tick, untick and delete, and the items go too', async () => {
    const collection = await db.admin.value('select collection_id from trackers where id = $1', [w.lists.private]);
    await w.olive.run(`update collections set title = 'Renamed' where id = $1`, [collection]);
    await w.olive.run(`insert into items (collection_id, id, title) values ($1, 'four', 'Item four')`, [collection]);
    await w.olive.run(`update entries set status = 'todo' where tracker_id = $1 and item_id = 'one'`, [w.lists.private]);
    expect(
      await w.olive.rows(`select done_at, done_by from entries where tracker_id = $1 and item_id = 'one'`, [w.lists.private]),
    ).toEqual([{ done_at: null, done_by: null }]);
    expect((await w.olive.run('delete from trackers where id = $1', [w.lists.private])).count).toBe(1);
    expect(await db.admin.rows('select 1 from collections where id = $1', [collection])).toEqual([]);
    expect(await db.admin.rows('select 1 from items where collection_id = $1', [collection])).toEqual([]);
  });

  test('a due date survives ticking and unticking', async () => {
    const due = () => w.olive.value(`select due_on::text || ' ' || due_at from entries where tracker_id = $1 and item_id = 'two'`, [w.lists.private]);
    await w.olive.run(`update entries set status = 'done' where tracker_id = $1`, [w.lists.private]);
    await w.olive.run(`update entries set status = 'todo' where tracker_id = $1`, [w.lists.private]);
    expect(await due()).toBe('2027-03-01 10:30:00');
  });

  test('an upsert, as the Supabase client sends it, works', async () => {
    const upsert = `insert into entries (tracker_id, item_id, status) values ($1, 'one', $2)
      on conflict (tracker_id, item_id) do update set
        tracker_id = excluded.tracker_id, item_id = excluded.item_id, status = excluded.status`;
    await w.olive.run(upsert, [w.lists.private, 'todo']);
    expect(await w.olive.value(`select status from entries where tracker_id = $1 and item_id = 'one'`, [w.lists.private])).toBe('todo');
    await refused(w.fern.run(upsert, [w.lists.friends, 'todo']));
  });

  test('ownership and identity cannot be rewritten', async () => {
    await refused(w.olive.run('update trackers set owner_id = $1', [w.fern.id]));
    await refused(w.gemma.run('update trackers set group_id = null, owner_id = $1', [w.gemma.id]));
    await refused(w.sid.run(`insert into trackers (collection_id, owner_id) values ($1, $2)`, [w.community, w.sid.id]));
    await refused(w.sid.run(`insert into collections (title, kind, form_id) values ('x', 'set', 'plain')`));
    await refused(w.olive.run(`update collections set is_official = true`));
    await refused(w.olive.run(`update items set added_by = $1`, [w.fern.id]));
  });

  test('items cannot be moved into a list that is not yours', async () => {
    const theirs = await db.admin.value('select collection_id from trackers where id = $1', [w.lists.public]);
    await createList(w.sid, 'Mine');
    await refused(w.sid.run('update items set collection_id = $1', [theirs]), 'item_cannot_move');
    await refused(w.sid.run('update items set collection_id = $1', [w.community]), 'item_cannot_move');
  });

  test('length and shape limits hold', async () => {
    const add = (id: string, title: string) =>
      w.olive.run(`insert into items (collection_id, id, title) select collection_id, $2, $3 from trackers where id = $1`, [w.lists.private, id, title]);
    await refused(add('x', 'x'.repeat(121)), /check constraint/);
    await refused(add('x', '  '), /check constraint/);
    await refused(add('../x', 'x'), /check constraint/);
    await refused(createList(w.olive, 'x'.repeat(61)), /check constraint/);
    await refused(w.olive.run(`select create_list('x', 'nonsense', 'plain')`), /check constraint/);
    await refused(w.olive.run(`select create_list('x', 'set', 'plain', p_items => '{"a":1}')`), 'invalid_items');
    await refused(
      w.olive.run(`insert into entries (tracker_id, item_id, status, done_at) values ($1, 'three', 'done', now() + interval '1 year')`, [w.lists.private]),
      'done_at_in_future',
    );
    await refused(
      w.olive.run(
        `insert into items (collection_id, id, title) select t.collection_id, 'bulk' || n, 'x' from trackers t, generate_series(1, 2000) n where t.id = $1`,
        [w.lists.private],
      ),
      'too_many_items',
    );
  });
});

describe('who ticked it', () => {
  const ticker = (item = 'one') =>
    db.admin.value('select done_by from entries where tracker_id = $1 and item_id = $2', [w.lists.group, item]);

  test('is always the signed-in person', async () => {
    await w.gemma.run(`insert into entries (tracker_id, item_id, status) values ($1, 'three', 'done')`, [w.lists.group]);
    expect(await ticker('three')).toBe(w.gemma.id);
    expect(await ticker('one')).toBe(w.olive.id);
  });

  test('cannot be sent, changed or moved', async () => {
    await refused(w.gemma.run(`insert into entries (tracker_id, item_id, status, done_by) values ($1, 'three', 'done', $2)`, [w.lists.group, w.olive.id]));
    await refused(w.gemma.run('update entries set done_by = $1', [w.gemma.id]));
    await refused(w.gemma.run(`update entries set item_id = 'three' where item_id = 'one' and tracker_id = $1`, [w.lists.group]), 'entry_cannot_move');
    await w.gemma.run(`update entries set sentiment = 'meh' where tracker_id = $1 and item_id = 'one'`, [w.lists.group]);
    expect(await ticker('one')).toBe(w.olive.id);
  });

  test('changes when somebody else unticks and ticks again', async () => {
    await w.gemma.run(`update entries set status = 'todo' where tracker_id = $1 and item_id = 'one'`, [w.lists.group]);
    expect(await ticker('one')).toBeNull();
    await w.gemma.run(`update entries set status = 'done' where tracker_id = $1 and item_id = 'one'`, [w.lists.group]);
    expect(await ticker('one')).toBe(w.gemma.id);
  });
});

describe('groups', () => {
  test('nobody can add themselves, or accept an invitation that is not theirs', async () => {
    await refused(w.sid.run('insert into group_members (group_id, user_id) values ($1, $2)', [w.group, w.sid.id]));
    await refused(w.sid.run('insert into group_invites (group_id, invitee_id, invited_by) values ($1, $2, $3)', [w.group, w.sid.id, w.olive.id]));
    await refused(w.sid.run('select accept_group_invite($1)', [w.group]), 'invite_not_found');
    await refused(w.sid.run('select invite_to_group($1, $2)', [w.group, w.sid.id]), 'group_not_found');
    await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
    await refused(w.sid.run('select accept_group_invite($1)', [w.group]), 'invite_not_found');
    expect((await w.sid.run('delete from group_invites')).count).toBe(0);
  });

  test('members invite only their own friends, who may turn it down', async () => {
    await refused(w.olive.run('select invite_to_group($1, $2)', [w.group, w.sid.id]), 'not_friends');
    await refused(w.gemma.run('select invite_to_group($1, $2)', [w.group, w.fern.id]), 'not_friends');
    await refused(w.olive.run('select invite_to_group($1, $2)', [w.group, w.blake.id]), 'not_friends');
    await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
    await refused(w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]), 'already_invited');
    expect(await w.fern.rows('select name, my_role, member_count, invited_by from my_groups()')).toEqual([
      { name: 'Sunday walkers', my_role: 'invited', member_count: 2, invited_by: w.olive.id },
    ]);
    expect(await w.fern.rows('select * from group_members')).toEqual([]);
    expect((await w.fern.run('delete from group_invites')).count).toBe(1);
    await refused(w.fern.run('select accept_group_invite($1)', [w.group]), 'invite_not_found');
  });

  test('outsiders see nothing of a group', async () => {
    for (const who of [w.fern, w.sid, w.blake]) {
      expect(await who.rows('select * from groups')).toEqual([]);
      expect(await who.rows('select * from group_members')).toEqual([]);
      expect(await who.rows('select * from my_groups()')).toEqual([]);
    }
  });

  test('invitations are seen by the group and the person invited only', async () => {
    await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
    const invites = (who: Actor) => who.rows('select invitee_id from group_invites');
    for (const who of [w.olive, w.gemma, w.fern]) expect(await invites(who)).toHaveLength(1);
    for (const who of [w.sid, w.blake, w.newt]) expect(await invites(who)).toEqual([]);
    await w.gemma.run('select block_user($1)', [w.fern.id]);
    expect(await invites(w.gemma)).toEqual([]);
  });

  test('a member cannot rename, delete, take over or throw people out', async () => {
    expect((await w.gemma.run(`update groups set name = 'Mine'`)).count).toBe(0);
    expect((await w.gemma.run('delete from groups')).count).toBe(0);
    expect((await w.gemma.run('delete from trackers where group_id is not null')).count).toBe(0);
    await refused(w.gemma.run('update groups set owner_id = $1', [w.gemma.id]));
    await refused(w.gemma.run('delete from group_members'));
    await refused(w.gemma.run('select remove_group_member($1, $2)', [w.group, w.olive.id]), 'group_not_found');
  });

  test('a member who is removed loses access; the owner leaving hands it on', async () => {
    await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
    await w.fern.run('select accept_group_invite($1)', [w.group]);
    await w.olive.run('select remove_group_member($1, $2)', [w.group, w.gemma.id]);
    expect(await canRead(w.gemma, w.lists.group)).toEqual(NOTHING);
    await w.olive.run('select leave_group($1)', [w.group]);
    expect(await w.fern.value('select owner_id from groups')).toBe(w.fern.id);
    expect(await canRead(w.fern, w.lists.group)).toMatchObject({ trackers: 1, items: 3 });
    await w.fern.run('select leave_group($1)', [w.group]);
    expect(await db.admin.rows('select 1 from groups')).toEqual([]);
    expect(await db.admin.rows('select 1 from trackers where id = $1', [w.lists.group])).toEqual([]);
  });

  test('two members who block each other no longer see each other listed', async () => {
    await w.gemma.run('select block_user($1)', [w.olive.id]);
    expect(await w.olive.rows('select user_id from group_members')).toEqual([{ user_id: w.olive.id }]);
    expect(await w.gemma.rows('select user_id from group_members')).toEqual([{ user_id: w.gemma.id }]);
  });

  test('blocking removes invitations either way, and an old one cannot be accepted', async () => {
    for (const [blocker, blocked] of [[w.fern, w.olive], [w.olive, w.fern]] as const) {
      await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
      await blocker.run('select block_user($1)', [blocked.id]);
      expect(await db.admin.rows('select 1 from group_invites')).toEqual([]);
      await refused(w.fern.run('select accept_group_invite($1)', [w.group]), 'invite_not_found');
      await refused(w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]), 'not_friends');
      // Friends again, for the other way round.
      await blocker.run('delete from blocks where blocked_id = $1', [blocked.id]);
      await refused(w.fern.run('select accept_group_invite($1)', [w.group]), 'invite_not_found');
      await befriend(w.olive, w.fern);
    }
  });

  test('hold 20 people at most', async () => {
    await db.admin.run(
      `insert into auth.users (id, email) select ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, n || '@example.test' from generate_series(100, 117) n`,
    );
    await db.admin.run(`insert into profiles (id, username, display_name) select id, 'person_' || split_part(email, '@', 1), 'P' from auth.users where id >= $1 and id <= $2`, [uuid(100), uuid(117)]);
    await db.admin.run('insert into group_members (group_id, user_id) select $1, id from profiles where id >= $2 and id <= $3', [w.group, uuid(100), uuid(117)]);
    await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
    await refused(w.fern.run('select accept_group_invite($1)', [w.group]), 'group_full');
  });

  test('sharing my list with a group carries ticks as mine, and never notes', async () => {
    const shared = await w.olive.value('select share_list_with_group($1, $2)', [w.lists.private, w.group]);
    expect(await w.gemma.rows('select item_id, done_by, sentiment, due_on from entries where tracker_id = $1', [shared])).toEqual([
      { item_id: 'one', done_by: w.olive.id, sentiment: null, due_on: null },
    ]);
    expect(await db.admin.rows('select 1 from entry_notes where tracker_id = $1', [shared])).toEqual([]);
    expect(await canRead(w.gemma, w.lists.private)).toEqual(NOTHING);
    // Again: combined, not duplicated.
    await w.olive.run(`update entries set status = 'done' where tracker_id = $1 and item_id = 'two'`, [w.lists.private]);
    expect(await w.olive.value('select share_list_with_group($1, $2)', [w.lists.private, w.group])).toBe(shared);
    expect(await w.gemma.rows(`select 1 from entries where tracker_id = $1 and status = 'done'`, [shared])).toHaveLength(2);
  });

  test("nobody can share somebody else's list, or share into somebody else's group", async () => {
    await refused(w.gemma.run('select share_list_with_group($1, $2)', [w.lists.private, w.group]), 'list_not_found');
    await refused(w.gemma.run('select share_list_with_group($1, $2)', [w.lists.public, w.group]), 'list_not_found');
    const own = await createList(w.sid, 'Mine');
    await refused(w.sid.run('select share_list_with_group($1, $2)', [own, w.group]), 'group_not_found');
    await refused(createList(w.sid, 'Mine', w.group), 'group_not_found');
    await refused(createList(w.sid, 'Mine', NOBODY), 'group_not_found');
  });

  test('a list cannot be both personal and a group’s', async () => {
    await refused(w.olive.run(`update trackers set visibility = 'group' where id = $1`, [w.lists.private]), /check constraint/);
    await refused(w.gemma.run(`update trackers set visibility = 'public' where id = $1`, [w.lists.group]), /check constraint/);
  });
});
