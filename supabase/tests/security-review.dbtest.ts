/**
 * What the security review of 30 December 2026 found, one test for each hole: that
 * it is closed, and that what people should be able to do still works. The numbers
 * are those of docs/security-review-2026-12-30.md.
 */
import { CAPS, detailsBytes, listBytes } from '../../src/core/social/caps';
import { hasLink, hasLinkInSmallPrint, LINK } from '../../src/core/social/filter';
import { LIMITS } from '../../src/core/social/validate';
import { addPerson, befriend, buildWorld, createList, refused, startDatabase, uuid, type Actor, type TestDatabase, type World } from './harness';

let db: TestDatabase;
let w: World;
beforeAll(async () => {
  db = await startDatabase();
}, 60000);
beforeEach(async () => {
  w = await buildWorld(db);
});
afterAll(() => db.close());

const RLO = '\u202e';
const collectionOf = (list: string): Promise<string> => db.admin.value('select collection_id from trackers where id = $1', [list]);
const everyRow = async (who: Actor, table: string) => (await who.rows(`select * from ${table}`)).length;

describe('1: what a viewer sees of a shared list', () => {
  const HIDDEN = ['target_on', 'target_set_on', 'rounds', 'published_collection_id', 'due_on', 'due_at', 'rating_position', 'queue_position', 'shortlisted'];

  beforeEach(async () => {
    for (const list of [w.lists.friends, w.lists.public, w.lists.private, w.lists.group]) {
      await w.olive.run(
        `update trackers set target_on = '2027-06-01', target_set_on = '2026-12-30', rounds = '{"completed":3,"left":["two","three"]}' where id = $1`,
        [list],
      );
      await w.olive.run(
        `update entries set due_on = '2026-11-05', due_at = '09:15', queue_position = 4, rating_position = 0 where tracker_id = $1 and item_id = 'one'`,
        [list],
      );
    }
  });

  test('never the finish-by date, what was left undone, or the due date, time and place in the queue of what is ticked', async () => {
    for (const [who, list] of [[w.fern, w.lists.friends], [w.fern, w.lists.public], [w.sid, w.lists.public]] as const) {
      for (const column of HIDDEN) {
        for (const table of ['trackers', 'entries']) {
          const has = await db.admin.value('select count(*)::int from information_schema.columns where table_name = $1 and column_name = $2', [table, column]);
          if (has) expect([column, await who.rows(`select ${column} from ${table} where ${table === 'trackers' ? 'id' : 'tracker_id'} = $1`, [list])]).toEqual([column, []]);
        }
      }
      expect(await who.rows('select * from shared_lists($1)', [w.olive.id])).toContainEqual({
        id: list, collection_id: await collectionOf(list), owner_id: w.olive.id, visibility: list === w.lists.public ? 'public' : 'friends',
      });
      expect(await who.rows('select * from shared_progress($1)', [[list]])).toEqual([
        { tracker_id: list, item_id: 'one', done_at: expect.any(Date), sentiment: 'loved' },
      ]);
    }
  });

  test('all of it is still there for the owner, and for the members of a group', async () => {
    const dates = 'select target_on::text, rounds from trackers where id = $1';
    const ticked = `select due_on::text, due_at::text, queue_position from entries where tracker_id = $1 and item_id = 'one'`;
    for (const [who, list] of [[w.olive, w.lists.friends], [w.olive, w.lists.group], [w.gemma, w.lists.group]] as const) {
      expect(await who.rows(dates, [list])).toEqual([{ target_on: '2027-06-01', rounds: { completed: 3, left: ['two', 'three'] } }]);
      expect(await who.rows(ticked, [list])).toEqual([{ due_on: '2026-11-05', due_at: '09:15:00', queue_position: 4 }]);
    }
  });

  test('the functions give nothing of a list that is not shared with whoever asks', async () => {
    const all = Object.values(w.lists);
    const seen = async (who: Actor) => ({
      lists: (await who.rows('select id from shared_lists($1)', [w.olive.id])).map((row) => row.id).sort(),
      progress: [...new Set((await who.rows('select tracker_id from shared_progress($1)', [all])).map((row) => row.tracker_id))].sort(),
      items: (await Promise.all(all.map(async (id) => ((await who.rows('select id from shared_items($1)', [id])).length ? [id] : [])))).flat().sort(),
    });
    const both = [w.lists.friends, w.lists.public].sort();
    expect(await seen(w.fern)).toEqual({ lists: both, progress: both, items: both });
    expect(await seen(w.sid)).toEqual({ lists: [w.lists.public], progress: [w.lists.public], items: [w.lists.public] });
    for (const who of [w.blake, w.newt]) expect(await seen(who)).toEqual({ lists: [], progress: [], items: [] });
    // Everybody's lists at once: friends' only.
    expect((await w.fern.rows('select id from shared_lists()')).map((row) => row.id).sort()).toEqual(both);
    expect(await w.sid.rows('select id from shared_lists()')).toEqual([]);
    for (const call of ['shared_lists()', `shared_progress('{}')`, `shared_items('${w.lists.public}')`]) await refused(db.anon.run(`select * from ${call}`));
  });

  test('what hangs on a shared list still works for a friend: its items, comments, reports, news', async () => {
    const collection = await collectionOf(w.lists.friends);
    expect(await w.fern.rows('select title from collections where id = $1', [collection])).toEqual([{ title: 'OLIVE-FRIENDS' }]);
    expect(await w.fern.rows('select id from items where collection_id = $1', [collection])).toHaveLength(3);
    await w.fern.run(`insert into comments (tracker_id, item_id, body) values ($1, 'one', 'Lovely')`, [w.lists.friends]);
    expect(await w.olive.rows('select body from comments where tracker_id = $1', [w.lists.friends])).toEqual([{ body: 'Lovely' }]);
    await refused(w.sid.run(`insert into comments (tracker_id, item_id, body) values ($1, 'one', 'x')`, [w.lists.friends]));
    await w.fern.run(`insert into reports (tracker_id, reason) values ($1, 'spam')`, [w.lists.friends]);
    await refused(w.sid.run(`insert into reports (tracker_id, reason) values ($1, 'spam')`, [w.lists.friends]));
    const news = await w.fern.rows('select distinct tracker_id from activity where tracker_id is not null');
    expect(news.map((row) => row.tracker_id).sort()).toEqual([w.lists.friends, w.lists.public].sort());
  });
});

describe('2: an invitation from somebody no longer in the group', () => {
  let xavier: Actor;
  const invites = () => db.admin.value('select count(*)::int from group_invites where group_id = $1', [w.group]);
  beforeEach(async () => {
    xavier = await addPerson(db, 20, 'xavier');
    await befriend(w.gemma, xavier);
    await w.gemma.run('select invite_to_group($1, $2)', [w.group, xavier.id]);
  });
  const cannotGetIn = async () => {
    await refused(xavier.run('select accept_group_invite($1)', [w.group]), 'invite_not_found');
    expect(await xavier.rows('select * from my_groups()')).toEqual([]);
    expect(await xavier.rows('select 1 from trackers where group_id = $1', [w.group])).toEqual([]);
    expect(await invites()).toBe(0);
  };

  test('stops working when they are removed', async () => {
    await w.olive.run('select remove_group_member($1, $2)', [w.group, w.gemma.id]);
    await cannotGetIn();
  });
  test('stops working when they leave', async () => {
    await w.gemma.run('select leave_group($1)', [w.group]);
    await cannotGetIn();
  });
  test('stops working when the person invited blocks them', async () => {
    await xavier.run('select block_user($1)', [w.gemma.id]);
    await cannotGetIn();
  });
  test('is refused even if it were still there', async () => {
    await w.gemma.run('select leave_group($1)', [w.group]);
    await db.admin.run('insert into group_invites (group_id, invitee_id, invited_by) values ($1, $2, $3)', [w.group, xavier.id, w.gemma.id]);
    await refused(xavier.run('select accept_group_invite($1)', [w.group]), 'invite_not_found');
  });
  test('works while they are a member, and others’ invitations outlive them', async () => {
    await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
    await xavier.run('select accept_group_invite($1)', [w.group]);
    expect(await xavier.rows('select 1 from trackers where group_id = $1', [w.group])).toHaveLength(1);
    await w.gemma.run('select leave_group($1)', [w.group]);
    await w.fern.run('select accept_group_invite($1)', [w.group]);
  });
});

describe('3: how much one account can put in', () => {
  const recipe = { kind: 'recipe' as const, ingredients: [{ name: 'salt' }], method: Array.from({ length: 26 }, () => 'm'.repeat(500)) };
  const add = (collection: string, id: string, columns: Record<string, unknown> = {}, who = w.olive) => {
    const names = Object.keys(columns);
    return who.run(
      `insert into items (collection_id, id, title${names.map((name) => `, ${name}`).join('')}) values ($1, $2, 'x'${names.map((_, at) => `, $${at + 3}`).join('')})`,
      [collection, id, ...Object.values(columns).map((value) => (typeof value === 'object' ? JSON.stringify(value) : value))],
    );
  };

  test('the numbers are the app’s', async () => {
    for (const [what, most] of Object.entries(CAPS)) expect([what, await db.admin.value('select private.cap($1)', [what])]).toEqual([what, most]);
  });

  test('each field has its length: one over is refused, the most is not', async () => {
    const collection = await collectionOf(w.lists.private);
    const ofLength: [string, number, (text: string) => Promise<unknown>][] = [
      ['display name', LIMITS.displayName, (text) => w.sid.run('select update_profile($1)', [{ displayName: text }])],
      ['bio', LIMITS.bio, (text) => w.sid.run('select update_profile($1)', [{ bio: text }])],
      ['note', LIMITS.note, (text) => w.olive.run(`update entry_notes set body = $1 where tracker_id = $2`, [text, w.lists.private])],
      ['comment', LIMITS.comment, (text) => w.fern.run(`insert into comments (community_list_id, body) values ($1, $2)`, [w.community, text])],
      ['list title', LIMITS.listTitle, (text) => w.olive.run('update collections set title = $1 where id = $2', [text, collection])],
      ['item title', LIMITS.itemTitle, (text) => w.olive.run(`update items set title = $1 where collection_id = $2 and id = 'one'`, [text, collection])],
    ];
    for (const [what, most, write] of ofLength) {
      await refused(write('z'.repeat(most + 1)), /check constraint/).catch(() => {
        throw new Error(`Let through: ${what}`);
      });
      await write('z'.repeat(most));
    }
    // A name of the wrong shape is answered as one that is taken is.
    for (const [username, answer] of [['zz', 'username_unavailable'], ['z'.repeat(21), 'username_unavailable'], ['z'.repeat(20), 'ok']]) {
      expect(await w.gemma.value('select update_profile($1)', [{ username }])).toBe(answer);
    }
  });

  test('a recipe and the facts of an item are kept small, and one of ordinary size is saved', async () => {
    const collection = await collectionOf(w.lists.private);
    // Counted here as the database counts it, or the app would say yes and the database no.
    const rice = { ...recipe, method: [...recipe.method, '味'.repeat(500)], source: 'Mum’s “book”' };
    await add(collection, 'counted', { details: rice });
    expect(await db.admin.value(`select octet_length(details::text) from items where id = 'counted'`)).toBe(detailsBytes(rice));
    const long = { ...rice, method: Array.from({ length: 30 }, () => '味'.repeat(500)) };
    expect(detailsBytes(long)).toBeGreaterThan(CAPS.details_bytes);
    await refused(add(collection, 'long', { details: long }), /items_details_size/);
    await refused(w.olive.run(`update items set details = $1 where id = 'counted'`, [JSON.stringify(long)]), /items_details_size/);
    await add(collection, 'facts', { facts: { year: 1999, by: 'x'.repeat(120) } });
    await refused(add(collection, 'more facts', { facts: { k: 'f'.repeat(CAPS.facts_bytes) } }), /check constraint/);
  });

  test('all the text on a list is capped, by whichever way it is put there', async () => {
    const collection = await collectionOf(w.lists.private);
    const fill = (prefix: string, count: number, into = collection) =>
      w.olive.run(`insert into items (collection_id, id, title, details) select $1, $2 || n, 'x', $3::jsonb from generate_series(1, $4::int) n`, [into, prefix, JSON.stringify(recipe), count]);
    const most = Math.floor((CAPS.list_bytes - 5000) / detailsBytes(recipe));
    await refused(fill('a', most + 2), 'list_too_big');
    await fill('a', most);
    await refused(fill('b', 2), 'list_too_big');
    await refused(w.olive.run(`update items set facts = jsonb_build_object('k', repeat('f', 3000)) where collection_id = $1`, [collection]), 'list_too_big');
    await refused(
      w.olive.run(`insert into entry_notes (tracker_id, item_id, body) select $1, 'a' || n, repeat('味', 2000) from generate_series(1, 20) n`, [w.lists.private]),
      'list_too_big',
    );
    // Room left for an ordinary thing, on this list and on any other.
    await add(collection, 'milk');
    await w.olive.run(`insert into entry_notes (tracker_id, item_id, body) values ($1, 'milk', 'Two pints')`, [w.lists.private]);
    await fill('a', 2, await collectionOf(w.lists.friends));
    await refused(
      w.olive.run('select create_list($1, $2, $3, p_items => $4)', ['Big', 'set', 'plain', JSON.stringify(Array.from({ length: most + 2 }, (_, n) => ({ id: `n${n}`, title: 'x', details: recipe })))]),
      'list_too_big',
    );
  });

  test('visits count too, words or none, and the app adds up the same', async () => {
    const collection = await collectionOf(w.lists.private);
    await add(collection, 'four', { subtitle: 'é', section: 'ab', facts: { a: 1, b: 'ü' } });
    await w.olive.run(`insert into entry_visits (tracker_id, item_id, id, visited_at, body) values ($1, 'one', 'v1', '2026-05-01', 'Again'), ($1, 'one', 'v2', '2026-05-02', null)`, [w.lists.private]);
    const items = [
      { id: 'one', title: 'Item one', group: 'First', tags: ['x'], facts: { year: 1999 } },
      { id: 'two', title: 'Item two' }, { id: 'three', title: 'Item three' },
      { id: 'four', title: 'x', subtitle: 'é', group: 'ab', facts: { a: 1, b: 'ü' } },
    ];
    const one = { itemId: 'one', status: 'done' as const, note: 'OLIVE-NOTE-private', visits: [{ id: 'v1', at: '2026-05-01', note: 'Again' }, { id: 'v2', at: '2026-05-02' }] };
    const bytes = Number(await db.admin.value('select private.list_text_bytes($1, $2)', [collection, w.olive.id]));
    expect(bytes).toBe(listBytes({ collection: { items }, tracker: { customItems: [], entries: { one } } }));
    await refused(
      w.olive.run(`insert into items (collection_id, id, title) select $1, 'i' || n, 'x' from generate_series(1, 300) n`, [collection])
        .then(() => w.olive.run(`insert into entries (tracker_id, item_id, status) select $1, 'i' || n, 'done' from generate_series(1, 300) n`, [w.lists.private]))
        .then(() => w.olive.run(`insert into entry_visits (tracker_id, item_id, id, visited_at) select $1, 'i' || n, 'v' || v, '2026-05-01' from generate_series(1, 300) n, generate_series(1, 40) v`, [w.lists.private])),
      'list_too_big',
    );
  });

  test('an account has a most of lists, however slowly they are made', async () => {
    const have = () => db.admin.value(
      `select (select count(*) from trackers where owner_id = $1)::int + (select count(*) from collections where author_id = $1)::int`, [w.sid.id]);
    const wait = () => db.admin.run(`update private.rate_events set created_at = created_at - interval '61 minutes'`);
    const make = (count: number) => w.sid.run(`select count(create_list('L' || n, 'set', 'plain', p_items => '[{"title":"x"}]')) from generate_series(1, $1::int) n`, [count]);
    await make(100);
    await wait();
    await make(CAPS.lists_each - 102);
    await wait();
    const one = await db.admin.value('select id from trackers where owner_id = $1 limit 1', [w.sid.id]);
    await w.sid.run('select publish_list($1)', [one]);
    await createList(w.sid, 'The last');
    expect(await have()).toBe(CAPS.lists_each);
    await refused(createList(w.sid, 'One more'), 'too_many_lists');
    await refused(w.sid.run('select save_community_list($1)', [w.official]), 'too_many_lists');
    const another = await db.admin.value('select id from trackers where owner_id = $1 and id <> $2 limit 1', [w.sid.id, one]);
    await refused(w.sid.run('select publish_list($1)', [another]), 'too_many_lists');
    // Publishing the same one again is not another list, and deleting one makes room.
    await w.sid.run('select publish_list($1)', [one]);
    await w.sid.run('delete from trackers where id = $1', [another]);
    await createList(w.sid, 'In its place');
    // Nobody else is any worse off.
    await createList(w.olive, 'Mine');
  });

  test('lists in groups count for whoever put them there, and not for whoever runs the group', async () => {
    await w.gemma.run(`select count(create_list('G' || n, 'set', 'plain', p_group => $1)) from generate_series(1, $2::int) n`, [w.group, CAPS.group_lists_each]);
    await db.admin.run(`update private.rate_events set created_at = created_at - interval '61 minutes'`);
    await refused(createList(w.gemma, 'One more', w.group), 'too_many_lists');
    const second = await w.gemma.value(`select create_group('Another')`);
    await refused(createList(w.gemma, 'Round the back', second), 'too_many_lists');
    await createList(w.gemma, 'My own');
    // None of it has used up any of Olive’s room.
    await w.olive.run('select share_list_with_group($1, $2)', [w.lists.private, w.group]);
    await createList(w.olive, 'Hers', await w.olive.value(`select create_group('Hers')`));
  });

  test.each(['leaves', 'deletes their account'])('an heir is charged for nothing when whoever ran the group %s', async (how) => {
    const mine = 'select count(*)::int from trackers where added_by = $1';
    const before = await db.admin.value(mine, [w.olive.id]);
    await db.admin.run(`update private.rate_events set created_at = created_at - interval '61 minutes'`);
    await w.olive.run(`select count(create_list('G' || n, 'set', 'plain', p_group => $1)) from generate_series(1, $2::int) n`, [w.group, CAPS.group_lists_each - before]);
    if (how === 'leaves') await w.olive.run('select leave_group($1)', [w.group]);
    else await w.olive.run(`select delete_my_account('olive')`);
    expect(await db.admin.value('select owner_id from groups where id = $1', [w.group])).toBe(w.gemma.id);
    await db.admin.run(`update private.rate_events set created_at = created_at - interval '61 minutes'`);
    // Gemma made none of them: she may add to that group, and to one of her own.
    const own = await w.gemma.value(`select create_group('Mine')`);
    await createList(w.gemma, 'Here', w.group);
    await createList(w.gemma, 'There', own);
    expect(await db.admin.value(mine, [w.gemma.id])).toBe(2);
    if (how === 'leaves') {
      // And Olive has not made room for more by going.
      const another = await w.olive.value(`select create_group('Again')`);
      await refused(createList(w.olive, 'One more', another), 'too_many_lists');
    }
    // Hers to say which lists she put in.
    expect(await w.gemma.value(`select export_my_data() -> 'lists_added_to_groups'`)).toHaveLength(2);
  });

  test('what a member writes for themselves takes no room from anybody else, while they are there or after', async () => {
    const collection = await collectionOf(w.lists.group);
    await w.olive.run(`insert into items (collection_id, id, title) select $1, 'i' || n, 'x' from generate_series(1, 300) n`, [collection]);
    await w.olive.run(`insert into entries (tracker_id, item_id, status) select $1, 'i' || n, 'done' from generate_series(1, 300) n`, [w.lists.group]);
    const visits = (who: Actor, each: number) =>
      who.run(`insert into entry_visits (tracker_id, item_id, id, visited_at) select $1, 'i' || n, 'v' || v, '2026-05-01' from generate_series(1, 300) n, generate_series(1, $2::int) v`, [w.lists.group, each]);
    await visits(w.gemma, 33);
    // Her own room is still limited.
    await refused(w.gemma.run(`insert into entry_notes (tracker_id, item_id, body) select $1, 'i' || n, repeat('x', 1000) from generate_series(1, 50) n`, [w.lists.group]), 'list_too_big');
    const write = async (n: number) => {
      await w.olive.run(`insert into items (collection_id, id, title, subtitle) select $1, $2 || '-' || m, 'x', repeat('s', 160) from generate_series(1, 200) m`, [collection, `more${n}`]);
      await w.olive.run(`insert into entry_notes (tracker_id, item_id, body) values ($1, $2, 'Lovely')`, [w.lists.group, `i${n}`]);
    };
    await write(1);
    await w.olive.run('select remove_group_member($1, $2)', [w.group, w.gemma.id]);
    await write(2);
  });

  test('a list that others have taken over its size can still be made smaller, and never larger', async () => {
    const collection = await collectionOf(w.lists.group);
    const size = async (): Promise<number> => Number(await db.admin.value('select private.list_text_bytes($1, $2)', [collection, w.olive.id]));
    const note = (body: string) => w.olive.run(`update entry_notes set body = $2 where tracker_id = $1 and item_id = 'one'`, [w.lists.group, body]);
    const visit = (body: string) => w.olive.run(`update entry_visits set body = $2 where tracker_id = $1 and id = 'v1'`, [w.lists.group, body]);
    await w.olive.run(`insert into entry_notes (tracker_id, item_id, body) values ($1, 'one', repeat('n', 2000)) on conflict (tracker_id, item_id, author_id) do update set body = excluded.body`, [w.lists.group]);
    await w.olive.run(`insert into entry_visits (tracker_id, item_id, id, visited_at, body) values ($1, 'one', 'v1', '2026-05-01', 'Again')`, [w.lists.group]);
    // Gemma’s own count, without Olive’s note, stays just under.
    const items = Number(await db.admin.value('select private.list_text_bytes($1, $2)', [collection, w.sid.id]));
    const count = Math.floor((CAPS.list_bytes - items - 100) / (detailsBytes(recipe) + 10));
    await w.gemma.run(`insert into items (collection_id, id, title, details) select $1, 'big' || n, 'x', $3::jsonb from generate_series(1, $2::int) n`, [collection, count, JSON.stringify(recipe)]);
    const room = CAPS.list_bytes - Number(await db.admin.value('select private.list_text_bytes($1, $2)', [collection, w.sid.id]));
    for (let left = room - 50, at = 0; left > 200; at++) {
      const most = Math.min(left - 100, 160);
      await w.gemma.run(`insert into items (collection_id, id, title, subtitle) values ($1, $2, 'x', repeat('s', $3::int))`, [collection, `fill${at}`, most]);
      left = CAPS.list_bytes - Number(await db.admin.value('select private.list_text_bytes($1, $2)', [collection, w.sid.id])) - 50;
      if (at > 400) break;
    }
    expect(await size()).toBeGreaterThan(CAPS.list_bytes);

    await refused(note('n'.repeat(2001)), /list_too_big|check constraint/);
    await note('m'.repeat(2000));
    await note('n'.repeat(1900));
    await refused(note('n'.repeat(1901)), 'list_too_big');
    await visit('Good');
    await refused(visit('Better'), 'list_too_big');
    await w.olive.run(`update items set title = 'It' where collection_id = $1 and id = 'one'`, [collection]);
    await refused(w.olive.run(`update items set title = 'It is' where collection_id = $1 and id = 'one'`, [collection]), 'list_too_big');
    // One thing longer and another shorter, in one go.
    await w.olive.run(`update items set title = case id when 'one' then 'It is' else 'I' end where collection_id = $1 and id in ('one', 'two')`, [collection]);
    await refused(w.olive.run(`insert into items (collection_id, id, title) values ($1, 'new', 'x')`, [collection]), 'list_too_big');
    // The upsert the Supabase client sends, of what is there already.
    await w.olive.run(`insert into items (collection_id, id, title) values ($1, 'one', 'It') on conflict (collection_id, id) do update set title = excluded.title`, [collection]);
  });

  test('a friend, a stranger and somebody blocked cannot write notes or visits on a list, and their comments take none of its room', async () => {
    for (const who of [w.fern, w.sid, w.blake]) {
      await expect(who.run(`insert into entry_notes (tracker_id, item_id, body) values ($1, 'one', 'x')`, [w.lists.public])).rejects.toThrow();
      await expect(who.run(`insert into entry_visits (tracker_id, item_id, id, visited_at) values ($1, 'one', 'v', '2026-05-01')`, [w.lists.public])).rejects.toThrow();
    }
    const bytes = async () => db.admin.value('select private.list_text_bytes($1, $2)', [await collectionOf(w.lists.friends), w.olive.id]);
    const before = await bytes();
    await w.fern.run(`insert into comments (tracker_id, item_id, body) values ($1, 'one', 'Nice')`, [w.lists.friends]);
    expect(await bytes()).toBe(before);
  });
});

describe('7: the most items on a list', () => {
  test('cannot be passed by moving items from another list', async () => {
    const [a, b] = [await collectionOf(w.lists.private), await collectionOf(w.lists.friends)];
    await refused(w.olive.run(`update items set collection_id = $1, id = 'moved' where collection_id = $2 and id = 'one'`, [a, b]), 'item_cannot_move');
    await refused(w.olive.run(`update items set id = 'renamed' where collection_id = $1 and id = 'three'`, [a]), 'item_cannot_move');
    expect(await db.admin.value('select count(*)::int from items where collection_id = $1', [a])).toBe(3);
  });
  test('an upsert that sends the same keys again, as the Supabase client does, works', async () => {
    const a = await collectionOf(w.lists.private);
    await w.olive.run(
      `insert into items (collection_id, id, title) values ($1, 'one', 'New name'), ($1, 'four', 'Four') on conflict (collection_id, id)
       do update set collection_id = excluded.collection_id, id = excluded.id, title = excluded.title`, [a]);
    expect(await w.olive.rows(`select title from items where collection_id = $1 and id in ('one', 'four') order by id`, [a])).toEqual([{ title: 'Four' }, { title: 'New name' }]);
  });
});

describe('8: what strangers can be shown', () => {
  const share = (list: string) => w.olive.run(`update trackers set visibility = 'public' where id = $1`, [list]);

  test('a list with a link in its small print, or text that runs backwards, cannot be made public', async () => {
    const collection = await collectionOf(w.lists.private);
    for (const [column, bad, good] of [['subtitle', 'www.evil.example.com', null], ['section', 'https://evil.example', null], ['title', `a${RLO}b`, 'Item one']] as const) {
      await w.olive.run(`update items set ${column} = $2 where collection_id = $1 and id = 'one'`, [collection, bad]);
      await refused(share(w.lists.private), 'unsafe_text');
      await w.olive.run(`update items set ${column} = $2 where collection_id = $1 and id = 'one'`, [collection, good]);
    }
    for (const [column, bad, good] of [['title', `a${RLO}b`, 'Fine'], ['description', `a${RLO}b`, null], ['wording_noun', 'www.evil.example', 'thing']] as const) {
      await w.olive.run(`update collections set ${column} = $2 where id = $1`, [collection, bad]);
      await refused(share(w.lists.private), 'unsafe_text');
      await w.olive.run(`update collections set ${column} = $2 where id = $1`, [collection, good]);
    }
    expect(await w.sid.rows('select * from shared_items($1)', [w.lists.private])).toEqual([]);
    await share(w.lists.private);
    expect(await w.sid.rows('select title from shared_items($1)', [w.lists.private])).toHaveLength(3);
  });

  test('a web address is known without its https, and by the same rule as in the app', async () => {
    const small = (text: string) => db.admin.value(`select private.is_unsafe_print('', $1)`, [text]);
    const bad = ['ftp://files.example', 'example.com/x', 'see example.com.', 'Example.CO.UK', 'me@example.org', 'youtu.be/abc', 'evil.xyz', 'Swansea.com', 'HTTPS://A.B', 'www.a'];
    const good = ['St. John', '9.30 kick-off', 'v1.2', 'Ten a.m.', 'e.g. this', 'J.R.R. Tolkien', 'U.S.A.', 'Loved it.It was live', 'and/or', '1.5kg/3lb', 'film.comédie', 'Mr.Company', 'www. what', 'Vol.2.Ch.5', 'Swansea.com Stadium'];
    for (const text of bad) expect([text, await small(text), hasLink(text)]).toEqual([text, true, true]);
    for (const text of good) expect([text, await small(text), hasLink(text)]).toEqual([text, false, false]);
    const rule: string = await db.admin.value(`select prosrc from pg_proc where proname = 'is_unsafe_print'`);
    // A space of any kind is a space, in both; something that only looks like nothing is not.
    const spaces = ['\t', '\n', '\v', '\f', '\r', ' ', '\u00a0', '\u1680', '\u2003', '\u200a', '\u2028', '\u2029', '\u202f', '\u205f', '\u3000', '\ufeff'];
    for (const space of [...spaces, '\u0085', '\u180e', '\u200b', '\u2060', '味', '💩']) {
      for (const before of ['www.', 'x://', 'youtu.be/', 'a.com']) {
        const text = `${before}${space}`;
        const found = before === 'a.com' || !spaces.includes(space);
        expect([JSON.stringify(text), await small(text), hasLink(text)]).toEqual([JSON.stringify(text), found, found]);
      }
    }
    expect(LINK.source.split('[^').slice(1).map((part) => part.split(']')[0]).every((part) => rule.includes(`[^${part}]`))).toBe(true);
    const endings = LINK.source.match(/\(\?:\w+(\|\w+){9,}\)/g)!;
    expect(endings).toHaveLength(2);
    for (const one of endings) expect(rule).toContain(one.replace('?:', ''));
  });

  test('the small print of an item is read the same way as in the app, each part by itself', async () => {
    const inDatabase = (item: object) => db.admin.value(
      `select private.is_unsafe_print('', private.small_print(jsonb_populate_record(null::public.items, $1::jsonb)))`, [JSON.stringify(item)]);
    const cooked = (method: string[], name = 'eggs') => ({ kind: 'recipe' as const, ingredients: [{ quantity: '2', name }], method, source: 'example.com' });
    const items: [link: boolean, item: { subtitle?: string; group?: string; tags?: string[]; facts?: Record<string, string | number>; details?: ReturnType<typeof cooked> }][] = [
      [true, { facts: { stadium: 'Swansea.com', arena: 'x' } }],
      [true, { facts: { 'Swansea.com': 'Stadium' } }],
      [true, { subtitle: 'Swansea.com', group: 'Stadium' }],
      [true, { tags: ['Swansea.com', 'park'] }],
      [true, { details: cooked(['Swansea.com', 'Stadium']) }],
      [true, { details: cooked(['Fry.'], 'example.com/x') }],
      [false, { facts: { ground: 'Swansea.com Stadium', year: 1999 } }],
      [false, { facts: { a: 'www.', b: 'x' }, tags: ['ftp://', 'x'] }],
      [false, { facts: { quote: 'He said "Mr. \\ Big"' }, details: cooked(['Fry.', 'Eat.']) }],
    ];
    for (const [link, item] of items) {
      const { group, ...rest } = item;
      const row = { tags: [], facts: {}, ...rest, section: group };
      expect([item, await inDatabase(row), hasLinkInSmallPrint({ id: 'a', title: 'A', ...item })]).toEqual([item, link, link]);
    }
  });

  test('a bare web address stops a list being made public and being published', async () => {
    const collection = await collectionOf(w.lists.private);
    for (const link of ['ftp://files.example', 'example.com/x']) {
      await w.olive.run(`update items set subtitle = $2 where collection_id = $1 and id = 'one'`, [collection, link]);
      await refused(share(w.lists.private), 'unsafe_text');
      await refused(w.olive.run('select publish_list($1)', [w.lists.private]), 'unsafe_text');
    }
    await w.olive.run(`update items set subtitle = 'St. John, 9.30 kick-off' where collection_id = $1 and id = 'one'`, [collection]);
    await w.olive.run('select publish_list($1)', [w.lists.private]);
    await share(w.lists.private);
  });

  test('nor can either be written on one that is public already', async () => {
    const collection = await collectionOf(w.lists.public);
    await refused(w.olive.run(`insert into items (collection_id, id, title, subtitle) values ($1, 'x', 'x', 'www.evil.example')`, [collection]), 'unsafe_text');
    await refused(w.olive.run(`update items set title = $2 where collection_id = $1 and id = 'one'`, [collection, `a${RLO}b`]), 'unsafe_text');
    await refused(w.olive.run('update collections set title = $2 where id = $1', [collection, `a${RLO}b`]), 'unsafe_text');
    await refused(w.olive.run(`update collections set wording_done = 'www.evil.example' where id = $1`, [collection]), 'unsafe_text');
    await w.olive.run(`insert into items (collection_id, id, title, subtitle) values ($1, 'fine', 'Fine', 'Ten a.m.')`, [collection]);
    await w.olive.run(`update collections set title = 'Also fine' where id = $1`, [collection]);
    // Only the owner reads a private one.
    await w.olive.run(`update items set subtitle = 'www.example.com' where collection_id = $1 and id = 'one'`, [await collectionOf(w.lists.private)]);
  });

  test('where a recipe came from is for friends, not for strangers', async () => {
    const collection = await collectionOf(w.lists.public);
    const soup = { kind: 'recipe', ingredients: [{ name: 'onions' }], method: ['Fry.'] };
    const sourced = { ...soup, source: 'Auntie Jo Bloggs', sourceUrl: 'https://example.com/soup' };
    await w.olive.run(`update items set details = $2 where collection_id = $1 and id = 'one'`, [collection, JSON.stringify(sourced)]);
    const read = async (who: Actor) => (await who.rows('select id, details from shared_items($1)', [w.lists.public])).find((row) => row.id === 'one')?.details;
    expect(await read(w.sid)).toEqual(soup);
    expect(await w.sid.rows('select details from items where collection_id = $1', [collection])).toEqual([]);
    expect(await read(w.fern)).toEqual(sourced);
    expect(await w.fern.rows(`select details from items where collection_id = $1 and id = 'one'`, [collection])).toEqual([{ details: sourced }]);
    expect(await read(w.olive)).toEqual(sourced);
  });

  test('a bio cannot run backwards', async () => {
    for (const mark of ['\u202a', '\u202e', '\u2066', '\u2069']) await refused(w.olive.run('select update_profile($1)', [{ bio: `x${mark}y` }]), /check constraint/);
    await w.olive.run('select update_profile($1)', [{ bio: 'Walks, films.\nمرحبا' }]);
  });
});

describe('9: asking again after being turned down', () => {
  const ask = (who: Actor, whom: Actor) => who.value('select send_friend_request($1)', [whom.id]);
  const turnDown = (who: Actor, whom: Actor) => who.run('delete from friendships where requester_id = $1', [whom.id]);

  test('waits 30 days, for that person only, and says how long', async () => {
    await ask(w.sid, w.olive);
    await turnDown(w.olive, w.sid);
    await expect(ask(w.sid, w.olive)).rejects.toMatchObject({ message: 'asked_recently', detail: expect.stringMatching(/^\d+$/) });
    expect(await everyRow(w.olive, 'friendships')).toBe(1);
    expect(await ask(w.sid, w.gemma)).toBe('pending');
    await db.admin.run(`update private.declined_requests set declined_at = now() - interval '29 days'`);
    await refused(ask(w.sid, w.olive), 'asked_recently');
    await db.admin.run(`update private.declined_requests set declined_at = now() - interval '31 days'`);
    expect(await ask(w.sid, w.olive)).toBe('pending');
  });

  test('waits 7 days after taking a request back, by whichever way, and never less than the 30', async () => {
    const takeBack = () => w.sid.run('delete from friendships where addressee_id = $1', [w.olive.id]);
    const ago = (days: number) => db.admin.run(`update private.withdrawn_requests set withdrawn_at = now() - make_interval(days => $1)`, [days]);
    await ask(w.sid, w.olive);
    await takeBack();
    await expect(ask(w.sid, w.olive)).rejects.toMatchObject({ message: 'asked_recently', detail: expect.stringMatching(/^60\d{4}$/) });
    expect(await ask(w.sid, w.gemma)).toBe('pending');
    expect(await w.sid.value(`select export_my_data() -> 'friend_requests_i_took_back_lately'`)).toEqual([{ username: 'olive', taken_back_at: expect.any(String) }]);
    expect(await w.olive.value(`select export_my_data() -> 'friend_requests_i_took_back_lately'`)).toEqual([]);
    for (const who of [w.olive, w.sid]) await refused(who.rows('select * from private.withdrawn_requests'));
    await ago(6);
    await refused(ask(w.sid, w.olive), 'asked_recently');
    await ago(8);
    expect(await ask(w.sid, w.olive)).toBe('pending');
    // Blocking and unblocking takes it back too.
    await w.sid.run('select block_user($1)', [w.olive.id]);
    await w.sid.run('delete from blocks');
    await refused(ask(w.sid, w.olive), 'asked_recently');
    // She may ask, and that ends his wait.
    expect(await ask(w.olive, w.sid)).toBe('pending');
    await w.olive.run('delete from friendships where addressee_id = $1', [w.sid.id]);
    expect(await ask(w.sid, w.olive)).toBe('pending');
    await takeBack();
    await db.admin.run(`insert into private.declined_requests values ($1, $2, now() - interval '20 days')`, [w.sid.id, w.olive.id]);
    await ago(8);
    await refused(ask(w.sid, w.olive), 'asked_recently');
    await db.pg.exec('set role migrator; select private.run_retention(); reset role');
    expect(await db.admin.value('select count(*)::int from private.withdrawn_requests where requester_id = $1', [w.sid.id])).toBe(0);
  });

  test('does not hold for ending a friendship, or for whoever said no', async () => {
    await ask(w.sid, w.olive);
    await w.olive.run('select accept_friend_request($1)', [w.sid.id]);
    await turnDown(w.olive, w.sid);
    expect(await ask(w.sid, w.olive)).toBe('pending');
    await turnDown(w.olive, w.sid);
    expect(await ask(w.olive, w.sid)).toBe('pending');
    // She has asked, so the wait is over: he may answer, or ask later if she thinks better of it.
    await w.olive.run('delete from friendships where addressee_id = $1', [w.sid.id]);
    expect(await ask(w.sid, w.olive)).toBe('pending');
  });

  test('the record is nobody’s to read, is in the export of who made it, and goes with time or either account', async () => {
    const kept = () => db.admin.value('select count(*)::int from private.declined_requests');
    await ask(w.sid, w.olive);
    await turnDown(w.olive, w.sid);
    for (const who of [w.olive, w.sid]) await refused(who.rows('select * from private.declined_requests'));
    expect(await w.olive.value(`select export_my_data() -> 'friend_requests_i_turned_down_lately'`)).toEqual([{ username: 'sid', turned_down_at: expect.any(String) }]);
    expect(await w.sid.value(`select export_my_data() -> 'friend_requests_i_turned_down_lately'`)).toEqual([]);
    expect(await kept()).toBe(1);
    await db.admin.run(`update private.declined_requests set declined_at = now() - interval '31 days'`);
    await db.pg.exec('set role migrator; select private.run_retention(); reset role');
    expect(await kept()).toBe(0);
    await ask(w.sid, w.olive);
    await turnDown(w.olive, w.sid);
    await ask(w.gemma, w.olive);
    // Deleting an account with a request waiting is not turning it down.
    await w.olive.run(`select delete_my_account('olive')`);
    expect(await kept()).toBe(0);
  });
});

test('10: somebody only invited learns the group’s name, size and who asked, and nothing else', async () => {
  await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
  expect(await w.fern.rows('select * from groups')).toEqual([]);
  expect(await w.fern.rows('select * from my_groups()')).toEqual([
    { id: w.group, name: 'Sunday walkers', my_role: 'invited', member_count: 2, invited_by: w.olive.id },
  ]);
  await w.fern.run('select accept_group_invite($1)', [w.group]);
  expect(await w.fern.rows('select name, owner_id from groups')).toEqual([{ name: 'Sunday walkers', owner_id: w.olive.id }]);
});

test('11: somebody who has not finished signing up, and so not said they are 16, reads nobody’s list', async () => {
  const collection = await collectionOf(w.lists.public);
  for (const table of ['trackers', 'entries']) expect([table, await everyRow(w.newt, table)]).toEqual([table, 0]);
  expect(await w.newt.rows('select 1 from collections where id = $1', [collection])).toEqual([]);
  expect(await w.newt.rows('select 1 from items where collection_id = $1', [collection])).toEqual([]);
  await w.newt.run(`select complete_sign_up('newt', 'Newt', null, true, 'terms-1', 'privacy-1', '${w.invitation}')`);
  expect(await w.newt.rows('select id from shared_lists($1)', [w.olive.id])).toEqual([{ id: w.lists.public }]);
  expect(await w.newt.rows('select title from collections where id = $1', [collection])).toHaveLength(1);
});

test('11: nor anybody’s page, public or not, until they have finished', async () => {
  await w.olive.run(`update profiles set profile_visibility = 'public', bio = 'Hello' where id = $1`, [w.olive.id]);
  const seen = (who: Actor) => who.rows('select bio from profiles where id = $1', [w.olive.id]);
  expect(await seen(w.sid)).toEqual([{ bio: 'Hello' }]);
  expect(await everyRow(w.newt, 'profiles')).toBe(0);
  expect(await everyRow(w.newt, 'profile_interests')).toBe(0);
  // The app has its own copy of the topics to choose from.
  expect(await everyRow(w.newt, 'interests')).toBe(0);
  // What signing up needs: whether a name is free.
  expect(await w.newt.value(`select username_available('olive', '${w.invitation}')`)).toBe(false);
  await w.newt.run(`select complete_sign_up('newt', 'Newt', null, true, 'terms-1', 'privacy-1', '${w.invitation}')`);
  expect(await w.newt.value('select username from profiles where id = $1', [w.newt.id])).toBe('newt');
  expect(await seen(w.newt)).toEqual([{ bio: 'Hello' }]);
});

test('a friend reads a full list, and a full list is written to, without delay', async () => {
  const collection = await collectionOf(w.lists.friends);
  await w.olive.run(`insert into items (collection_id, id, title, subtitle) select $1, 'i' || n, 'Thing ' || n, 'Somewhere' from generate_series(1, 1990) n`, [collection]);
  const timed = async (work: () => Promise<unknown>) => {
    const from = Date.now();
    await work();
    return Date.now() - from;
  };
  // A query that asked about the list again for each of its items would take seconds.
  expect(await timed(() => w.fern.rows('select * from items where collection_id = $1', [collection]))).toBeLessThan(1500);
  expect(await timed(() => w.olive.run(`update items set title = 'New' where collection_id = $1 and id = 'i7'`, [collection]))).toBeLessThan(1500);
  expect(uuid(1)).toBe(w.olive.id);
});
