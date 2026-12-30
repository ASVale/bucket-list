/** The shortlist and later visits, attacked from every side. */
import { buildWorld, refused, startDatabase, type Actor, type TestDatabase, type World } from './harness';

let db: TestDatabase;
let w: World;
beforeAll(async () => {
  db = await startDatabase();
}, 60000);
beforeEach(async () => {
  w = await buildWorld(db);
});
afterAll(() => db.close());

const everyList = () => Object.values(w.lists);
const others = () => [w.fern, w.sid, w.blake, w.newt];

describe('the shortlist', () => {
  const choose = (who: Actor, list: string, item = 'two', on = true) =>
    who.run(
      `insert into entries (tracker_id, item_id, shortlisted) values ($1, $2, $3)
       on conflict (tracker_id, item_id) do update set shortlisted = excluded.shortlisted`,
      [list, item, on],
    );
  const chosen = (who: Actor, list: string) =>
    who.rows('select item_id from entries where tracker_id = $1 and shortlisted order by item_id', [list]);

  test('the owner chooses, and changes their mind', async () => {
    await choose(w.olive, w.lists.private);
    await choose(w.olive, w.lists.private, 'three');
    expect(await chosen(w.olive, w.lists.private)).toEqual([{ item_id: 'three' }, { item_id: 'two' }]);
    await choose(w.olive, w.lists.private, 'two', false);
    expect(await chosen(w.olive, w.lists.private)).toEqual([{ item_id: 'three' }]);
  });

  test('a group has one between them', async () => {
    await choose(w.gemma, w.lists.group);
    expect(await chosen(w.olive, w.lists.group)).toEqual([{ item_id: 'two' }]);
  });

  test('nobody else reads or writes it, however the list is shared', async () => {
    for (const list of everyList()) {
      await choose(w.olive, list);
      for (const who of others()) {
        expect(await chosen(who, list)).toEqual([]);
        await refused(choose(who, list, 'three'));
        expect((await who.run('update entries set shortlisted = false where tracker_id = $1', [list])).count).toBe(0);
      }
      await refused(w.sid.run(`insert into entries (tracker_id, item_id, shortlisted) values ($1, 'three', true)`, [list]));
      expect(await chosen(w.olive, list)).toEqual([{ item_id: 'two' }]);
    }
    await refused(db.anon.rows('select shortlisted from entries'));
  });

  test('ticking takes a thing off it, and nothing done can be put on', async () => {
    await choose(w.olive, w.lists.friends);
    await w.olive.run(`update entries set status = 'done' where tracker_id = $1 and item_id = 'two'`, [w.lists.friends]);
    await w.olive.run(`update entries set shortlisted = true where tracker_id = $1`, [w.lists.friends]);
    expect(await chosen(w.olive, w.lists.friends)).toEqual([]);
    expect(await w.fern.rows('select distinct shortlisted from entries where tracker_id = $1', [w.lists.friends])).toEqual([{ shortlisted: false }]);
    await w.olive.run(`update entries set status = 'todo', shortlisted = true where tracker_id = $1 and item_id = 'two'`, [w.lists.friends]);
    expect(await chosen(w.olive, w.lists.friends)).toEqual([{ item_id: 'two' }]);
  });
});

describe('going back', () => {
  const visit = (who: Actor, list: string, id = 'v1', body: string | null = 'AGAIN', item = 'one', at = '2026-05-01') =>
    who.run('insert into entry_visits (tracker_id, item_id, id, visited_at, body) values ($1, $2, $3, $4, $5)', [list, item, id, at, body]);
  const visits = (who: Actor, list: string) =>
    who.rows('select id, body from entry_visits where tracker_id = $1 order by visited_at, id', [list]);

  test('the owner writes, changes and removes visits', async () => {
    await visit(w.olive, w.lists.private);
    await visit(w.olive, w.lists.private, 'v2', null);
    await w.olive.run(`update entry_visits set body = 'Better', visited_at = '2026-06-01' where id = 'v1'`);
    expect(await visits(w.olive, w.lists.private)).toEqual([{ id: 'v2', body: null }, { id: 'v1', body: 'Better' }]);
    expect((await w.olive.run(`delete from entry_visits where id = 'v2'`)).count).toBe(1);
    expect(await visits(w.olive, w.lists.private)).toHaveLength(1);
  });

  test('friends, strangers and anyone blocked never read or write them, however the list is shared', async () => {
    for (const list of everyList()) {
      await visit(w.olive, list);
      for (const who of others()) {
        expect(await visits(who, list)).toEqual([]);
        await refused(visit(who, list, 'theirs'));
        expect((await who.run(`update entry_visits set body = 'x' where tracker_id = $1`, [list])).count).toBe(0);
        expect((await who.run('delete from entry_visits where tracker_id = $1', [list])).count).toBe(0);
      }
      expect(await visits(w.olive, list)).toEqual([{ id: 'v1', body: 'AGAIN' }]);
    }
    await refused(db.anon.rows('select * from entry_visits'));
  });

  test('members of a group each keep their own, and cannot see each other’s', async () => {
    await visit(w.olive, w.lists.group, 'v1', 'OLIVE');
    await visit(w.gemma, w.lists.group, 'v1', 'GEMMA');
    expect(await visits(w.olive, w.lists.group)).toEqual([{ id: 'v1', body: 'OLIVE' }]);
    expect(await visits(w.gemma, w.lists.group)).toEqual([{ id: 'v1', body: 'GEMMA' }]);
    await refused(w.gemma.run(
      `insert into entry_visits (tracker_id, item_id, id, visited_at, author_id) values ($1, 'one', 'v9', now(), $2)`,
      [w.lists.group, w.olive.id],
    ));
    await w.gemma.run('select leave_group($1)', [w.group]);
    await refused(visit(w.gemma, w.lists.group, 'v2'));
  });

  test('only to something done, on a day that has been, with a comment no longer than a note', async () => {
    const list = w.lists.private;
    await refused(visit(w.olive, list, 'v', 'x', 'two'), 'not_done_yet');
    await refused(visit(w.olive, list, 'v', 'x', 'nope'), 'not_done_yet');
    await refused(visit(w.olive, list, 'v', 'x', 'one', '2999-01-01'), 'visited_at_in_future');
    await refused(visit(w.olive, list, 'v', 'x', 'one', '1066-10-14'), /check constraint/);
    await refused(visit(w.olive, list, 'v', 'x'.repeat(2001)), /check constraint/);
    await refused(visit(w.olive, list, 'v', ''), /check constraint/);
    await refused(visit(w.olive, list, 'not an id'), /check constraint/);
    await visit(w.olive, list, 'v', 'x'.repeat(2000));
    await refused(w.olive.run(`update entry_visits set visited_at = '2999-01-01'`), 'visited_at_in_future');
    await refused(w.olive.run(`update entry_visits set tracker_id = $1`, [w.lists.public]), 'visit_cannot_move');
    await refused(w.olive.run(`update entry_visits set id = 'w'`), 'visit_cannot_move');
  });

  test('fifty to a thing and no more, and the fiftieth can still be sent again', async () => {
    const list = w.lists.private;
    const upsert = `insert into entry_visits (tracker_id, item_id, id, visited_at, body)
      select $1, 'one', 'v' || n, '2026-05-01', $4 from generate_series($2::int, $3::int) n
      on conflict (tracker_id, item_id, author_id, id) do update set body = excluded.body`;
    await w.olive.run(upsert, [list, 1, 50, 'x']);
    await refused(visit(w.olive, list, 'v51'), 'too_many_visits');
    await w.olive.run(upsert, [list, 50, 50, 'y']);
    expect(await w.olive.value(`select body from entry_visits where id = 'v50'`)).toBe('y');
    await w.olive.run(`delete from entry_visits where id = 'v1'`);
    await visit(w.olive, list, 'v51');
  });

  test('undoing the tick keeps them, and removing the item or the list does not', async () => {
    await visit(w.olive, w.lists.private);
    await w.olive.run(`update entries set status = 'todo' where tracker_id = $1`, [w.lists.private]);
    expect(await visits(w.olive, w.lists.private)).toHaveLength(1);
    await visit(w.olive, w.lists.public);
    await w.olive.run(`delete from items where id = 'one' and collection_id = (select collection_id from trackers where id = $1)`, [w.lists.private]);
    await w.olive.run('delete from trackers where id = $1', [w.lists.public]);
    expect(await db.admin.rows('select 1 from entry_visits')).toEqual([]);
  });

  test('never go with a list that is published or shared with a group', async () => {
    await visit(w.olive, w.lists.public, 'v1', 'SECRET-VISIT');
    const community = await w.olive.value(`select publish_list($1, p_description => 'x', p_interests => '{films}')`, [w.lists.public]);
    const shared = await w.olive.value('select share_list_with_group($1, $2)', [w.lists.public, w.group]);
    expect(await db.admin.rows('select 1 from entry_visits where tracker_id = $1', [shared])).toEqual([]);
    expect(await db.admin.rows(`select 1 from items i where i.collection_id = $1 and i::text like '%SECRET%'`, [community])).toEqual([]);
  });

  test('are in the person’s own export and nobody else’s, and go with the account', async () => {
    await visit(w.olive, w.lists.group, 'v1', 'OLIVE-VISIT');
    await visit(w.gemma, w.lists.group, 'v1', 'GEMMA-VISIT');
    const data = await w.olive.value('select export_my_data()');
    expect(data.visits).toMatchObject([{ item_id: 'one', body: 'OLIVE-VISIT' }]);
    expect(data.notes.length).toBeGreaterThan(0);
    expect(JSON.stringify(data)).not.toContain('GEMMA-VISIT');
    await w.olive.run(`select delete_my_account('olive')`);
    expect(await db.admin.rows('select body from entry_visits')).toEqual([{ body: 'GEMMA-VISIT' }]);
  });
});

describe('things kept at places', () => {
  const add = (id: string, lat: number | null, lng: number | null, facts: object = {}) =>
    w.olive.run(
      `insert into items (collection_id, id, title, tags, lat, lng, facts)
       select collection_id, $2, 'Padella', '{pasta,date night}', $3, $4, $5 from trackers where id = $1`,
      [w.lists.private, id, lat, lng, facts],
    );

  test('keep their tags, position and facts, in the export too', async () => {
    const facts = { placedBy: 'google', placeId: `ChIJ${'x'.repeat(296)}`, locatedOn: '2026-12-30', price: '££' };
    await add('padella', 51.505, -0.09, facts);
    const kept = { tags: ['pasta', 'date night'], lat: 51.505, lng: -0.09, facts };
    expect(await w.olive.rows(`select tags, lat, lng, facts from items where id = 'padella'`)).toEqual([kept]);
    expect(JSON.stringify(await w.olive.rows('select export_my_data() as data'))).toContain(facts.placeId);
  });

  test('are somewhere on earth, or nowhere', async () => {
    await add('nowhere', null, null);
    for (const [lat, lng] of [[91, 0], [-90.5, 0], [0, 181], [0, -181], [51, null], [null, 0]] as const) {
      await expect(add('off', lat, lng)).rejects.toThrow(/check constraint/);
    }
  });
});
