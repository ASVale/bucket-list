/** A group's lists and the lists of its members' own: what reaches which, and what never does. */
import { addPerson, befriend, buildWorld, createList, refused, startDatabase, type Actor, type TestDatabase, type World } from './harness';

let db: TestDatabase;
let w: World;
/** Olive's list that nobody else can open, in the group. */
let shared: string;
beforeAll(async () => {
  db = await startDatabase();
}, 60000);
beforeEach(async () => {
  w = await buildWorld(db);
  await w.olive.run(`update trackers set visibility = 'groups' where id = $1`, [w.lists.private]);
  shared = await share(w.olive, w.lists.private);
}, 30000);
afterAll(() => db.close());

const share = (who: Actor, list: string): Promise<string> => who.value('select share_list_with_group($1, $2)', [list, w.group]);
const tick = (who: Actor, list: string, item: string, at = '2026-05-01T12:00:00Z') =>
  who.run(
    `insert into entries (tracker_id, item_id, status, done_at) values ($1, $2, 'done', $3)
     on conflict (tracker_id, item_id) do update set status = 'done', done_at = excluded.done_at`, [list, item, at]);
const untick = (who: Actor, list: string, item: string) =>
  who.run(`update entries set status = 'todo' where tracker_id = $1 and item_id = $2`, [list, item]);
const entry = async (list: string, item: string) =>
  (await db.admin.rows('select status, done_at, done_by, via_group, sentiment from entries where tracker_id = $1 and item_id = $2', [list, item]))[0];
const done = async (list: string) =>
  (await db.admin.rows(`select item_id from entries where tracker_id = $1 and status = 'done' order by 1`, [list])).map((row) => row.item_id);
/** Gemma's own list made from the same one as Olive's. */
const gemmas = async (): Promise<string> => w.gemma.value('select keep_personal_copy($1)', [shared]);
const now = () => new Date().toISOString();
const listsOf = (who: Actor) =>
  db.admin.rows('select t.id, c.title, t.visibility from trackers t join collections c on c.id = t.collection_id where t.owner_id = $1 order by t.created_at', [who.id]);

describe('putting a list in a group', () => {
  test('starts the group’s with nothing ticked, and leaves mine as it was', async () => {
    expect(await done(shared)).toEqual([]);
    expect(await done(w.lists.private)).toEqual(['one']);
    expect(await w.gemma.rows('select status from entries where tracker_id = $1', [shared])).toEqual([]);
    expect(await db.admin.rows('select 1 from entry_notes where tracker_id = $1', [shared])).toEqual([]);
    expect(await share(w.olive, w.lists.private)).toBe(shared);
  });

  test('a ready-made list goes in without a copy of my own', async () => {
    const list = await w.gemma.value('select add_ready_made_to_group($1, $2)', [w.official, w.group]);
    expect(await w.olive.value('select add_ready_made_to_group($1, $2)', [w.official, w.group])).toBe(list);
    expect(await listsOf(w.gemma)).toEqual([]);
    // Saving it afterwards links the two.
    await tick(w.olive, list, 'ben', now());
    const own = await w.gemma.value('select save_community_list($1)', [w.official]);
    expect(await entry(own, 'ben')).toMatchObject({ status: 'done', via_group: list, done_by: null });
  });

  test('is only for members, their own lists, and lists they can see', async () => {
    await refused(w.sid.run('select add_ready_made_to_group($1, $2)', [w.official, w.group]), 'group_not_found');
    await refused(w.gemma.run('select add_ready_made_to_group($1, $2)', [w.lists.private, w.group]), 'list_not_found');
    await refused(w.gemma.run('select share_list_with_group($1, $2)', [w.lists.private, w.group]), 'list_not_found');
    await refused(w.sid.run('select keep_personal_copy($1)', [shared]), 'list_not_found');
    await refused(w.sid.run('select link_group_list($1, null)', [shared]), 'list_not_found');
    await refused(w.gemma.run('select link_group_list($1, $2)', [shared, w.lists.private]), 'list_not_found');
  });
});

describe('ticks', () => {
  test('one on the group’s reaches the linked list of every member, in nobody’s name', async () => {
    const own = await gemmas();
    await tick(w.gemma, shared, 'two');
    expect(await entry(shared, 'two')).toMatchObject({ done_by: w.gemma.id });
    for (const list of [own, w.lists.private]) {
      expect(await entry(list, 'two')).toEqual({ status: 'done', done_at: new Date('2026-05-01T12:00:00Z'), done_by: null, via_group: shared, sentiment: null });
    }
    // Olive shares what she does with friends. She did not press this.
    expect(await db.admin.rows(`select 1 from activity where actor_id = $1 and item_id = 'two'`, [w.olive.id])).toEqual([]);
  });

  test('one on a person’s own never ticks the group’s', async () => {
    const own = await gemmas();
    await tick(w.gemma, own, 'three');
    expect(await done(shared)).toEqual([]);
    expect(await done(w.lists.private)).toEqual(['one']);
  });

  test('taken off a person’s own it stays off, and stays on for the rest', async () => {
    const own = await gemmas();
    await tick(w.olive, shared, 'two', now());
    await untick(w.gemma, own, 'two');
    expect(await done(shared)).toEqual(['two']);
    expect(await done(w.lists.private)).toEqual(['one', 'two']);
    // The same row sent again, and the lists linked again.
    await tick(w.olive, shared, 'two', now());
    await w.gemma.run('select link_group_list($1, null)', [shared]);
    await w.gemma.run('select link_group_list($1, $2)', [shared, own]);
    expect(await done(own)).toEqual([]);
    // Ticked by hand it is their own.
    await tick(w.gemma, own, 'two');
    expect(await entry(own, 'two')).toMatchObject({ done_by: w.gemma.id, via_group: null });
  });

  test('un-ticking the group’s takes back only what came from it', async () => {
    const own = await gemmas();
    await tick(w.gemma, own, 'one', '2020-01-01T00:00:00Z');
    for (const item of ['one', 'two']) await tick(w.olive, shared, item);
    expect(await entry(own, 'one')).toMatchObject({ done_at: new Date('2020-01-01T00:00:00Z'), done_by: w.gemma.id });
    for (const item of ['one', 'two']) await untick(w.olive, shared, item);
    expect(await done(own)).toEqual(['one']);
    expect(await done(w.lists.private)).toEqual(['one']);
    // And again: they did it after all.
    await tick(w.olive, shared, 'two');
    expect(await done(own)).toEqual(['one', 'two']);
    // Deleting the row is another way of un-ticking.
    await w.olive.run('delete from entries where tracker_id = $1', [shared]);
    expect(await done(own)).toEqual(['one']);
  });

  test('somebody else cannot take away one I have rated or dated', async () => {
    const own = await gemmas();
    for (const item of ['one', 'two', 'three']) await tick(w.olive, shared, item);
    await w.gemma.run(`update entries set sentiment = 'loved' where tracker_id = $1 and item_id = 'one'`, [own]);
    await w.gemma.run(`update entries set done_at = '2026-04-01' where tracker_id = $1 and item_id = 'two'`, [own]);
    for (const item of ['one', 'two', 'three']) await untick(w.olive, shared, item);
    expect(await done(own)).toEqual(['one', 'two']);
    for (const item of ['one', 'two']) expect(await entry(own, item)).toMatchObject({ done_by: w.gemma.id, via_group: null });
  });

  test('another day for the group’s is another day for mine, unless mine says otherwise', async () => {
    const own = await gemmas();
    await tick(w.olive, shared, 'two');
    await tick(w.olive, shared, 'two', '2026-06-01T00:00:00Z');
    expect(await entry(own, 'two')).toMatchObject({ done_at: new Date('2026-06-01T00:00:00Z'), via_group: shared, done_by: null });
  });

  test('two groups with the same list: one un-ticking it leaves what the other did', async () => {
    const second = await w.olive.value(`select create_group('Another')`);
    const other = await w.olive.value('select share_list_with_group($1, $2)', [w.lists.private, second]);
    await tick(w.gemma, shared, 'two');
    await tick(w.olive, other, 'two', '2026-06-01T00:00:00Z');
    await untick(w.gemma, shared, 'two');
    expect(await entry(w.lists.private, 'two')).toMatchObject({ status: 'done', via_group: other });
    await untick(w.olive, other, 'two');
    expect(await done(w.lists.private)).toEqual(['one']);
  });

  test('taking the thing off the group’s list does not say it was never done', async () => {
    await tick(w.gemma, shared, 'two');
    await w.gemma.run(`delete from items i using trackers t where t.collection_id = i.collection_id and t.id = $1 and i.id = 'two'`, [shared]);
    expect(await entry(w.lists.private, 'two')).toMatchObject({ status: 'done', via_group: null });
  });

  test('where a tick came from cannot be sent or changed', async () => {
    await refused(w.olive.run('update entries set via_group = $1', [shared]));
    await refused(w.olive.run(`insert into entries (tracker_id, item_id, via_group) values ($1, 'three', $2)`, [w.lists.private, shared]));
    await refused(w.olive.run('insert into group_list_links (user_id, group_tracker_id) values ($1, $2)', [w.gemma.id, shared]));
    await refused(w.olive.run('update group_list_links set personal_tracker_id = null'));
    await refused(w.olive.run('delete from group_list_links'));
  });
});

describe('who joins later', () => {
  test('has their own list ticked with what is done from then on, and not with what was', async () => {
    await tick(w.olive, shared, 'one', '2026-05-01T00:00:00Z');
    const own = await db.user(w.fern.id).value('select save_community_list($1)', [w.community]);
    // Olive published it from another list of hers: the two are linked by hand.
    await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
    await w.fern.run('select accept_group_invite($1)', [w.group]);
    await w.fern.run('select link_group_list($1, $2)', [shared, own]);
    expect(await done(own)).toEqual([]);
    await tick(w.olive, shared, 'two', now());
    expect(await done(own)).toEqual(['two']);
    await refused(w.fern.run('select link_group_list($1, $2)', [shared, await w.fern.value('select save_community_list($1)', [w.official])]), 'nothing_in_common');
  });
});

describe('what the group is told', () => {
  const themselves = (who: Actor) => who.rows('select * from group_done_themselves($1)', [shared]);

  test('who has done what themselves, and when: of linked lists only', async () => {
    const own = await gemmas();
    await tick(w.gemma, own, 'three');
    await w.gemma.run(`insert into entry_notes (tracker_id, item_id, body) values ($1, 'three', 'SECRET')`, [own]);
    await tick(w.olive, shared, 'two');
    const olives = await db.admin.value(`select done_at from entries where tracker_id = $1 and item_id = 'one'`, [w.lists.private]);
    const all = [
      { item_id: 'one', user_id: w.olive.id, done_at: olives },
      { item_id: 'three', user_id: w.gemma.id, done_at: new Date('2026-05-01T12:00:00Z') },
    ];
    expect(await themselves(w.olive)).toEqual(all);
    expect(await themselves(w.gemma)).toEqual(all);
    for (const who of [w.fern, w.sid, w.blake]) expect(await themselves(who)).toEqual([]);
    await w.gemma.run('select link_group_list($1, null)', [shared]);
    expect(await themselves(w.olive)).toEqual(all.slice(0, 1));
  });

  test('nothing of somebody blocked, either way, or gone', async () => {
    const own = await gemmas();
    await tick(w.gemma, own, 'three');
    await w.gemma.run('select block_user($1)', [w.olive.id]);
    expect((await themselves(w.olive)).map((row) => row.user_id)).toEqual([w.olive.id]);
    expect((await themselves(w.gemma)).map((row) => row.user_id)).toEqual([w.gemma.id]);
    await w.gemma.run('delete from blocks');
    await w.gemma.run('select leave_group($1)', [w.group]);
    expect((await themselves(w.olive)).map((row) => row.user_id)).toEqual([w.olive.id]);
    expect(await themselves(w.gemma)).toEqual([]);
  });

  test('a rating on the group’s list is the member’s own, and nobody else’s to see or change', async () => {
    await tick(w.olive, shared, 'two');
    await w.olive.run(`update entries set sentiment = 'meh', rating_position = 1 where tracker_id = $1`, [shared]);
    expect(await db.admin.rows('select 1 from entries where tracker_id = $1 and (sentiment is not null or rating_position is not null)', [shared])).toEqual([]);
    const rate = (who: Actor, sentiment: string) =>
      who.run(`insert into group_ratings (tracker_id, item_id, sentiment) values ($1, 'two', $2)`, [shared, sentiment]);
    await rate(w.olive, 'loved');
    await rate(w.gemma, 'meh');
    expect(await w.gemma.rows('select user_id, sentiment from group_ratings')).toEqual([{ user_id: w.gemma.id, sentiment: 'meh' }]);
    expect((await w.gemma.run(`update group_ratings set sentiment = 'liked' where user_id = $1`, [w.olive.id])).count).toBe(0);
    await refused(rate(w.sid, 'loved'));
    await refused(w.gemma.run(`insert into group_ratings (user_id, tracker_id, item_id, sentiment) values ($1, $2, 'two', 'meh')`, [w.olive.id, shared]));
    expect(await w.gemma.value(`select export_my_data() -> 'my_ratings_on_group_lists'`)).toEqual([expect.objectContaining({ sentiment: 'meh' })]);
  });

  test('how many comments there are on each thing, done or not', async () => {
    const say = (who: Actor, item: string) => who.run('insert into comments (tracker_id, item_id, body) values ($1, $2, $3)', [shared, item, 'Lovely']);
    await tick(w.olive, shared, 'two');
    await say(w.olive, 'two');
    await say(w.gemma, 'two');
    await say(w.gemma, 'three');
    const counts = (who: Actor) => who.rows('select * from group_list_comments($1) order by 1', [shared]);
    expect(await counts(w.gemma)).toEqual([{ item_id: 'three', comments: 1 }, { item_id: 'two', comments: 2 }]);
    expect(await counts(w.sid)).toEqual([]);
    await w.olive.run('select block_user($1)', [w.gemma.id]);
    expect(await counts(w.olive)).toEqual([{ item_id: 'two', comments: 1 }]);
  });
});

describe('taking a list out', () => {
  const takeOut = async (who: Actor, list = shared) => (await who.run('delete from trackers where id = $1', [list])).count;

  test('is for whoever put it there and for the owner, and it goes for everybody', async () => {
    expect(await takeOut(w.gemma)).toBe(0);
    const gemmasOwn = await createList(w.gemma, 'GEMMA-GROUP', w.group);
    expect(await takeOut(w.gemma, gemmasOwn)).toBe(1);
    await tick(w.gemma, shared, 'two');
    expect(await takeOut(w.olive)).toBe(1);
    expect(await w.gemma.rows('select 1 from trackers where id = $1', [shared])).toEqual([]);
    // Olive's own keeps what the two of them did.
    expect(await done(w.lists.private)).toEqual(['one', 'two']);
    expect(await entry(w.lists.private, 'two')).toMatchObject({ via_group: null, done_by: null });
    // Gemma had none, and what she did is not lost.
    const [kept] = await listsOf(w.gemma);
    expect(kept).toMatchObject({ title: 'OLIVE-PRIVATE', visibility: 'private' });
    expect(await done(kept!.id)).toEqual(['two']);
  });

  test('leaves nothing with somebody who had nothing on it', async () => {
    await takeOut(w.olive);
    expect(await listsOf(w.gemma)).toEqual([]);
  });

  test('is not for somebody who put it there and has gone', async () => {
    const list = await createList(w.gemma, 'GEMMA-GROUP', w.group);
    await w.gemma.run('select leave_group($1)', [w.group]);
    expect(await takeOut(w.gemma, list)).toBe(0);
  });
});

describe('leaving', () => {
  const say = (who: Actor, list: string, item: string, body: string) =>
    who.run('insert into entry_notes (tracker_id, item_id, body) values ($1, $2, $3)', [list, item, body]);
  const notes = async (who: Actor, list: string) =>
    (await who.rows('select item_id, body from entry_notes where tracker_id = $1 order by 1', [list])).map(({ item_id, body }) => [item_id, body]);

  test('without a list of one’s own, a private copy stays, with what one wrote', async () => {
    await tick(w.olive, shared, 'two');
    await say(w.gemma, shared, 'two', 'GEMMA');
    await w.gemma.run(`insert into group_ratings (tracker_id, item_id, sentiment) values ($1, 'two', 'loved')`, [shared]);
    await w.gemma.run(`insert into entry_visits (tracker_id, item_id, id, visited_at) values ($1, 'two', 'v', '2026-06-01')`, [shared]);
    await w.gemma.run('select leave_group($1)', [w.group]);
    const kept = (await listsOf(w.gemma)).find(({ title }) => title === 'OLIVE-PRIVATE')!;
    expect(kept.visibility).toBe('private');
    expect(await entry(kept.id, 'two')).toMatchObject({ status: 'done', sentiment: 'loved' });
    expect(await notes(w.gemma, kept.id)).toEqual([['two', 'GEMMA']]);
    expect(await w.gemma.rows('select 1 from entry_visits where tracker_id = $1', [kept.id])).toHaveLength(1);
    // And nothing of hers is left with the group.
    for (const table of ['entry_notes', 'entry_visits', 'group_ratings']) {
      expect(await db.admin.rows(`select 1 from ${table} where tracker_id = $1`, [shared])).toEqual([]);
    }
  });

  test('a linked list stays with everything ticked, and gets what was only on the group’s', async () => {
    const own = await gemmas();
    await w.gemma.run(`insert into items (collection_id, id, title) select collection_id, 'new', 'Added' from trackers where id = $1`, [shared]);
    await tick(w.gemma, shared, 'new');
    await tick(w.olive, shared, 'two');
    await say(w.gemma, shared, 'new', 'ON THE GROUP’S');
    await say(w.gemma, own, 'two', 'HERS');
    await say(w.gemma, shared, 'two', 'ALSO HERS');
    await w.olive.run('select remove_group_member($1, $2)', [w.group, w.gemma.id]);
    // The other list of the group's came too, as a copy; this one did not come twice.
    expect((await listsOf(w.gemma)).filter(({ title }) => title === 'OLIVE-PRIVATE')).toHaveLength(1);
    expect(await done(own)).toEqual(['new', 'two']);
    expect(await notes(w.gemma, own)).toEqual([['new', 'ON THE GROUP’S'], ['two', 'HERS\n\nALSO HERS']]);
    // What the group does from now on is no business of hers.
    await untick(w.olive, shared, 'two');
    await tick(w.olive, shared, 'three');
    expect(await done(own)).toEqual(['new', 'two']);
  });

  test('is never refused for want of room', async () => {
    await db.admin.run(`insert into collections (id, title, kind, form_id) select ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid, 'L' || n, 'set', 'plain' from generate_series(1, 200) n`);
    await db.admin.run('alter table trackers disable trigger trackers_limit');
    await db.admin.run(`insert into trackers (collection_id, owner_id) select id, $1 from collections where title like 'L%' and id::text like '00000000-0000-4000-9000-%'`, [w.gemma.id]);
    await db.admin.run('alter table trackers enable trigger trackers_limit');
    await refused(createList(w.gemma, 'One more'), 'too_many_lists');
    await refused(gemmas(), 'too_many_lists');
    await w.gemma.run('select leave_group($1)', [w.group]);
    expect(await listsOf(w.gemma)).toHaveLength(202);
  });

  test('a group that is deleted leaves everybody theirs', async () => {
    await tick(w.gemma, shared, 'two');
    await w.olive.run('delete from groups where id = $1', [w.group]);
    expect((await listsOf(w.gemma)).map(({ title }) => title).sort()).toEqual(['OLIVE-GROUP', 'OLIVE-PRIVATE']);
    expect(await done(w.lists.private)).toEqual(['one', 'two']);
    expect((await listsOf(w.olive)).filter(({ title }) => title === 'OLIVE-PRIVATE')).toHaveLength(1);
  });

  test('deleting an account leaves the group’s lists, and nothing of the person', async () => {
    const own = await gemmas();
    await tick(w.gemma, shared, 'two');
    await w.gemma.run(`select delete_my_account('gemma')`);
    expect(await db.admin.rows('select 1 from trackers where id = $1 or owner_id = $2', [own, w.gemma.id])).toEqual([]);
    expect(await db.admin.rows('select 1 from group_list_links where user_id = $1', [w.gemma.id])).toEqual([]);
    expect(await entry(shared, 'two')).toMatchObject({ status: 'done', done_by: null });
    expect(await done(w.lists.private)).toEqual(['one', 'two']);
  });
});

test('a big group ticks for all of it at once', async () => {
  const people = [];
  for (let n = 20; n < 26; n++) {
    const person = await addPerson(db, n, `person_${n}`);
    await befriend(w.olive, person);
    await w.olive.run('select invite_to_group($1, $2)', [w.group, person.id]);
    await person.run('select accept_group_invite($1)', [w.group]);
    people.push(await person.value('select keep_personal_copy($1)', [shared]));
  }
  await tick(w.gemma, shared, 'three');
  for (const list of people) expect(await done(list)).toEqual(['three']);
});
