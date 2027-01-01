/**
 * What the second review of 31 December 2026 found, each as an attack that has to fail:
 * how much can be kept in the account, names that nobody knows, whose friend somebody is,
 * and asking without end. And that nobody who only uses the app comes near any of it.
 */
import { changedKeys, changesFor, ENTRY_FIELDS, ITEM_FIELDS, keyOf, LIST_FIELDS } from '@/services/sync/fields';
import type { Key, One } from '@/services/sync/types';

import { befriend, buildWorld, createList, refused, startDatabase, type Actor, type TestDatabase, type World } from './harness';
import { knownFields, listOf, Phone } from './sync.device';

let db: TestDatabase;
let w: World;
beforeAll(async () => {
  db = await startDatabase();
}, 60000);
beforeEach(async () => {
  w = await buildWorld(db);
});
afterAll(() => db.close());

const now = () => Date.now();
const send = (who: Actor, tracker: string, ...changes: unknown[]) => who.value('select sync_list($1, 0, $2)', [tracker, JSON.stringify(changes)]) as Promise<any>;
const reasons = (reply: any): string[] => reply.no.map((one: any) => `${one.k} ${one.i} ${one.why}`);
const NOBODY = '00000000-0000-0000-0000-000000000000';

describe('names of parts', () => {
  const picture = { id: 'p', width: 1, height: 1, crop: { x: 0, y: 0, size: 1 }, addedAt: '2026-12-31T10:00:00.000Z' };
  const full = (): One => ({
    list: {
      ...listOf('l', ['a', 'b']), sharedWith: 'Rachel',
      items: [{ id: 'a', title: 'A', subtitle: 'S', group: 'G', tags: ['t'], facts: { looked: 'subtitle' }, details: {} as never, lat: 1, lng: 1 }, { id: 'b', title: 'B' }],
    },
    tracker: {
      collectionId: 'l', queue: ['b'], ratings: { loved: ['a'], liked: [], meh: [] }, customItems: [], lookBack: true, shortlist: ['b'], shortlistedAt: { b: '2026-12-31' },
      target: { finishBy: '2027-01-01', setOn: '2026-12-31' }, rounds: [] as never,
      entries: {
        a: {
          itemId: 'a', status: 'done', doneAt: '2026-12-31T10:00:00.000Z', sentiment: 'loved', note: 'N', pictures: [picture], pictureOffered: true, copied: ['pictures'],
          letterboxd: { times: 1 }, visits: [{ id: 'v', at: '2026-12-31T10:00:00.000Z', note: 'V', picture }],
        },
        b: { itemId: 'b', status: 'todo', due: { on: '2027-01-01' } },
      },
    },
    meta: { origin: 'own', visibility: 'groups', archived: true, sync: { id: 't', at: 1, dirty: {}, pin: 1 } },
  });
  const with_ = (one: One, id: string, entry: object | undefined): One =>
    ({ ...one, tracker: { ...one.tracker, entries: { ...one.tracker.entries, [id]: entry as never } } });

  test('everything the app can send is known to the database, and nothing else is', async () => {
    const one = full();
    const [a, visit] = [one.tracker.entries.a!, one.tracker.entries.a!.visits![0]!];
    const sent: Record<string, Set<string>> = {};
    const collect = (now: One, keys: Iterable<Key>) => {
      for (const { k, f } of changesFor(now, {}, keys)) for (const name of Object.keys(f)) (sent[k] ??= new Set()).add(name);
    };
    collect(one, changedKeys(null, one));
    collect(one, [...Object.keys(LIST_FIELDS).map((name) => `${name}:`), ...Object.keys(ENTRY_FIELDS).map((name) => `${name}:a`), ...Object.keys(ITEM_FIELDS).map((name) => keyOf('item', name, 'a'))]);
    // Something of each other kind of change: gone, moved, an example, somebody else's made one's own, a visit altered and taken off.
    collect(one, changedKeys({ ...one, list: { ...one.list, items: [...one.list.items, { id: 'c', title: 'C' }] } }, one));
    collect(one, changedKeys({ ...one, tracker: { ...one.tracker, queue: [] } }, one));
    collect(one, changedKeys(with_(one, 'a', { ...a, from: 'example' }), one));
    collect(one, changedKeys(with_(one, 'a', { ...a, from: 'shared' }), one));
    collect(one, changedKeys(with_(one, 'a', { ...a, visits: [{ ...visit, at: '2026-12-30T10:00:00.000Z', note: 'W' }, { ...visit, id: 'gone' }] }), one));

    const known = await knownFields(db);
    const sorted = (names: Iterable<string>) => [...names].sort();
    expect(Object.fromEntries(Object.entries(sent).map(([k, names]) => [k, sorted(names)])))
      .toEqual(Object.fromEntries(Object.entries(known).map(([k, names]) => [k, sorted(names)])));
  });

  test('one that is made up is kept nowhere, whatever it comes with', async () => {
    const stamps = () => db.admin.rows(`select kind, id, stamps from private.sync_things where tracker_id = $1 and stamps <> '{}' order by kind, id`, [w.lists.group]);
    const before = await stamps();
    const junk = 'j'.repeat(2_000_000);
    const kinds: [string, string][] = [['list', ''], ['me', ''], ['item', 'one'], ['own', 'one'], ['entry', 'one'], ['note', 'one'], ['visit', 'one/x']];
    // By itself it is refused by name, and with something that is known it is passed over.
    expect(reasons(await send(w.gemma, w.lists.group, ...kinds.map(([k, i]) => ({ k, i, s: now(), f: { [`${junk.slice(0, 1000)}${k}`]: 1 } })))))
      .toEqual(kinds.map(([k, i]) => `${k} ${i} not_valid`));
    expect(await stamps()).toEqual(before);
    expect((await send(w.gemma, w.lists.group, { k: 'item', i: 'one', s: now(), f: { [junk]: 1, '*': 1, title: 'Renamed' } })).no).toEqual([]);
    const [row] = (await stamps()).filter(({ kind }) => kind === 'item');
    expect(Object.keys(row!.stamps)).toEqual(['title']);
    expect(JSON.stringify(await send(w.olive, w.lists.group)).length).toBeLessThan(5000);
  });

  test('nor is one sent to the rest of the group with a ready-made list', async () => {
    await w.gemma.value('select put_ready_made_in_group($1, $2, $3, $4, $5, $6, $7, $8)',
      [w.group, 'pubs', 'Pubs', 'set', 'plain', false, '{"done":"a","todo":"b","noun":"c"}', '[{"id":"a","title":"A"}]']);
    const list = await db.admin.value(`select t.id from trackers t join collections c on c.id = t.collection_id where t.group_id = $1 and c.ready_made_id = 'pubs'`, [w.group]);
    await send(w.gemma, list, { k: 'item', i: 'a', s: now(), f: { 'say hello to everybody': 1, '*': 1, tags: ['x'] } });
    expect((await send(w.olive, list)).i).toMatchObject([{ id: 'a', ed: ['tags'] }]);
  });

  test('“everything” cannot be said by a device, so nobody’s waiting change is dropped by it', async () => {
    expect(reasons(await send(w.gemma, w.lists.group, { k: 'item', i: 'two', s: now() + 1e9, f: { '*': 1 } }))).toEqual(['item two not_valid']);
    const reply = await send(w.olive, w.lists.group, { k: 'item', i: 'two', s: now() - 5000, f: { title: 'Said earlier' } });
    expect(reply.no).toEqual([]);
    expect(await w.gemma.value(`select i.title from items i join trackers t on t.collection_id = i.collection_id where t.id = $1 and i.id = 'two'`, [w.lists.group])).toBe('Said earlier');
  });

  test('a change about something there cannot be leaves nothing behind', async () => {
    const rows = () => db.admin.value(`select count(*)::int from private.sync_things where tracker_id = $1`, [w.lists.group]);
    const before = await rows();
    const long = 'z'.repeat(150);
    expect(reasons(await send(w.gemma, w.lists.group,
      { k: 'list', i: 'one', s: now(), f: { title: 'x' } }, { k: 'me', i: 'junk', s: now(), f: { pin: 1 } }, { k: 'item', i: 'one/x', s: now(), f: { title: 'x' } },
      { k: 'entry', i: 'one/x', s: now(), f: { short: true } }, { k: 'note', i: 'one/x', s: now(), f: { note: { t: 'x' } } }, { k: 'visit', i: 'one', s: now(), f: { note: 'x' } },
      { k: 'visit', i: 'one/a b', s: now(), f: { note: 'x' } }, { k: 'visit', i: `one/${long}${long}`, s: now(), f: { gone: true } })).map((one) => one.split(' ').at(-1)))
      .toEqual(Array(8).fill('not_valid'));
    expect(await rows()).toBe(before);
  });

  test('the table itself holds no more than the names there are', async () => {
    const put = (id: string, stamps: object) =>
      db.admin.run(`insert into private.sync_things (tracker_id, person, kind, id, version, stamps) values ($1, $2, 'item', $3, 1, $4)`, [w.lists.group, NOBODY, id, JSON.stringify(stamps)]);
    for (const [kind, names] of Object.entries(await knownFields(db))) await put(`all-${kind}`, Object.fromEntries(names.map((name) => [name, 1_767_139_200_000])));
    await refused(put('more', Object.fromEntries(Array.from({ length: 60 }, (_, n) => [`name${n}`, 1_767_139_200_000]))), /sync_things_stamps_check/);
    await refused(put('not an id', {}), /sync_things_id_check/);
  });
});

describe('how much is kept', () => {
  const tooMuch = 'x'.repeat(5800);
  /** As if it had been sent, for what would take hours to send. */
  const fillOwn = (who: Actor, tracker: string, rows: number) => db.admin.run(
    `insert into private.sync_own (user_id, tracker_id, id, data) select $1, $2, 'two/' || n, jsonb_build_object('pic', repeat('x', 5800)) from generate_series(1, $3::int) n`, [who.id, tracker, rows]);
  const fillRows = (tracker: string, person: string, kind: string, rows: number, gone: number | null) => db.admin.run(
    `insert into private.sync_things (tracker_id, person, kind, id, version, gone) select $1, $2, $3, 'filler-' || n, 1, $5 from generate_series(1, $4::int) n`, [tracker, person, kind, rows, gone]);
  const own = (i: string, f: object, s = now()) => ({ k: 'own', i, s, f });

  test('for one person’s devices on one list: to a point, said by name, and making it smaller is let through', async () => {
    const list = await createList(w.sid, 'Sid list');
    let kept = 0;
    let refusedOnes = 0;
    for (let call = 0; call < 3; call += 1) {
      const reply = await send(w.sid, list, ...Array.from({ length: 100 }, (_, n) => own(`one/${call}-${n}`, { pic: tooMuch })));
      kept += 100 - reply.no.length;
      refusedOnes += reply.no.length;
      expect(new Set(reply.no.map((one: any) => one.why))).toEqual(new Set(reply.no.length > 0 ? ['too_much_kept'] : []));
    }
    expect(kept + refusedOnes).toBe(300);
    const bytes = () => db.admin.value(`select sum(octet_length(data::text))::int from private.sync_own where user_id = $1`, [w.sid.id]);
    expect(await bytes()).toBeLessThanOrEqual(1_000_000);
    expect(await bytes()).toBeGreaterThan(990_000);
    // What was refused left nothing, and an ordinary thing on the same list is not in its way.
    expect(await db.admin.value(`select count(*)::int from private.sync_things where tracker_id = $1 and kind = 'own'`, [list])).toBe(kept);
    expect((await send(w.sid, list, own('one/0-0', { pic: null }, now() + 5), { k: 'entry', i: 'one', s: now(), f: { short: true } })).no).toEqual([]);
    expect((await send(w.sid, list, own('two', { pics: ['one'] }))).no).toEqual([]);
    // Nor is anybody else, on a list they share.
    await fillOwn(w.gemma, w.lists.group, 172);
    expect(reasons(await send(w.gemma, w.lists.group, own('one', { pics: [tooMuch] })))).toEqual(['own one too_much_kept']);
    expect((await send(w.olive, w.lists.group, own('one', { pics: [tooMuch] }))).no).toEqual([]);
  });

  test('for one person’s devices on all their lists', async () => {
    const lists = await Promise.all(Array.from({ length: 21 }, (_, n) => createList(w.sid, `List ${n}`)));
    for (const list of lists.slice(1)) await fillOwn(w.sid, list, 171);
    const reply = await send(w.sid, lists[0]!, ...Array.from({ length: 60 }, (_, n) => own(`one/${n}`, { pic: tooMuch })));
    expect(reply.no.length).toBeGreaterThan(0);
    expect(reply.no.length).toBeLessThan(60);
    expect(await db.admin.value(`select sum(octet_length(data::text))::int from private.sync_own where user_id = $1`, [w.sid.id])).toBeLessThanOrEqual(20_000_000);
  });

  test('of visits, those that are gone among them, on one list and on all', async () => {
    const [first, second] = [await createList(w.sid, 'First'), await createList(w.sid, 'Second')];
    await fillRows(first, w.sid.id, 'visit', 39_999, 1);
    await w.sid.run(`insert into entries (tracker_id, item_id, status) values ($1, 'one', 'done')`, [first]);
    const visit = (i: string) => ({ k: 'visit', i, s: now(), f: { new: true, at: '2026-01-01T00:00:00.000Z', note: null } });
    expect(reasons(await send(w.sid, first, visit('one/a'), visit('one/b')))).toEqual(['visit one/b too_many_visits']);
    // The other way in has the same end to it.
    await refused(w.sid.run(`insert into entry_visits (tracker_id, item_id, id, visited_at) values ($1, 'one', 'c', now())`, [first]), 'too_many_visits');
    // One that is there can be altered and taken off.
    expect((await send(w.sid, first, { k: 'visit', i: 'one/a', s: now() + 5, f: { gone: true } })).no).toEqual([]);
    expect((await send(w.sid, second, visit('one/a'))).no).toEqual([]);
    for (let n = 0; n < 2; n += 1) await fillRows(await createList(w.sid, `More ${n}`), w.sid.id, 'visit', 30_000, 1);
    expect(reasons(await send(w.sid, second, visit('one/b'), { k: 'note', i: 'one', s: now(), f: { note: { t: 'x' } } }))).toEqual(['visit one/b too_many_visits', 'note one too_much_kept']);
  }, 120_000);

  test('of things added and taken off again', async () => {
    const list = await createList(w.sid, 'Churn');
    // As it is done: a few hundred on, and off again.
    const ids = Array.from({ length: 400 }, (_, n) => `t${n}`);
    expect((await send(w.sid, list, ...ids.map((i) => ({ k: 'item', i, s: now(), f: { new: true, title: i } })))).no).toEqual([]);
    expect((await send(w.sid, list, ...ids.map((i) => ({ k: 'item', i, s: now() + 5, f: { gone: true } })))).no).toEqual([]);
    const count = () => db.admin.value(`select count(*)::int from private.sync_things where tracker_id = $1 and kind = 'item'`, [list]);
    await fillRows(list, NOBODY, 'item', 19_999 - (await count()), 1);
    expect((await send(w.sid, list, { k: 'item', i: 'last', s: now(), f: { new: true, title: 'x' } })).no).toEqual([]);
    expect(await count()).toBe(20_000);
    expect(reasons(await send(w.sid, list, { k: 'item', i: 'over', s: now(), f: { new: true, title: 'x' } }, { k: 'item', i: 'never-here', s: now(), f: { gone: true } })))
      .toEqual(['item over too_many_removed', 'item never-here too_many_removed']);
    const collection = await db.admin.value('select collection_id from trackers where id = $1', [list]);
    await refused(w.sid.run(`insert into items (collection_id, id, title) values ($1, 'over', 'x')`, [collection]), 'too_many_removed');
    expect(await count()).toBe(20_000);
    // Taking off and altering are never refused.
    expect((await send(w.sid, list, { k: 'item', i: 'last', s: now() + 5, f: { title: 'y' } }, { k: 'item', i: 'one', s: now() + 5, f: { gone: true } })).no).toEqual([]);
    // Another list has its own room, until all of theirs together have none.
    const next = await createList(w.sid, 'Next');
    expect((await send(w.sid, next, { k: 'item', i: 'new', s: now(), f: { new: true, title: 'x' } })).no).toEqual([]);
    for (let n = 0; n < 5; n += 1) await fillRows(await createList(w.sid, `Old ${n}`), NOBODY, 'item', 16_500, 1);
    expect(reasons(await send(w.sid, next, { k: 'item', i: 'newer', s: now(), f: { new: true, title: 'x' } }))).toEqual(['item newer too_many_removed']);
    expect((await send(w.gemma, w.lists.group, { k: 'item', i: 'theirs', s: now(), f: { new: true, title: 'x' } })).no).toEqual([]);
  }, 120_000);
});

describe('whose friend somebody is', () => {
  const suggested = (who: Actor) => who.rows('select username, mutual_friend_ids, mutual_unnamed from friend_suggestions()');

  test('is not said of a person who shows that to friends only, who is suggested all the same', async () => {
    await befriend(w.sid, w.fern);
    await w.olive.run(`select update_profile('{"profileVisibility":"friends"}')`);
    expect(await suggested(w.sid)).toEqual([{ username: 'olive', mutual_friend_ids: [], mutual_unnamed: true }]);
    expect(JSON.stringify(await w.sid.rows('select * from friend_suggestions()'))).not.toContain(w.fern.id);
    expect(await w.sid.rows('select * from mutual_friends($1)', [w.olive.id])).toEqual([]);
    await w.olive.run(`select update_profile('{"profileVisibility":"public"}')`);
    expect(await suggested(w.sid)).toEqual([{ username: 'olive', mutual_friend_ids: [w.fern.id], mutual_unnamed: false }]);
    await w.olive.run(`select update_profile('{"profileVisibility":"private"}')`);
    expect(await suggested(w.sid)).toEqual([]);
  });

  test('nor is how many there are, by the order they come in', async () => {
    // Olive has two friends in common with Sid and Blake one; by name Blake is first.
    await w.olive.run(`select update_profile('{"profileVisibility":"friends"}')`);
    await w.blake.run(`select update_profile('{"profileVisibility":"friends"}')`);
    await db.admin.run('delete from blocks');
    for (const [a, b] of [[w.sid, w.fern], [w.sid, w.gemma], [w.olive, w.gemma], [w.blake, w.gemma]] as const) await befriend(a, b);
    expect((await suggested(w.sid)).map(({ username }) => username)).toEqual(['blake', 'olive']);
  });
});

describe('asking without end', () => {
  const used = (who: Actor, action: string) => db.admin.value('select used from private.rate_counts where user_id = $1 and action = $2', [who.id, action]);
  const spend = (who: Actor, action: string, times: number, ago = '0 minutes') => db.admin.run(
    `insert into private.rate_counts (user_id, action, used, since) values ($1, $2, $3, now() - $4::interval)
     on conflict (user_id, action) do update set used = excluded.used, since = excluded.since`, [who.id, action, times, ago]);
  const poll = (who: Actor, list: string) => who.value('select sync_list($1, 1000000, null)', [list]);

  test('three devices sending as fast as they do for ten minutes, and asking every 20 seconds, are never told to wait', async () => {
    const list = await createList(w.sid, 'Busy');
    const calls = 3 * ((10 * 60) / 1.5 + (10 * 60) / 20);
    for (let n = 0; n < calls; n += 1) await poll(w.sid, list);
    expect(await used(w.sid, 'sync_list')).toBe(calls);
    expect(calls).toBeLessThan(3000 / 2);
  }, 120_000);

  test('sync_list has an end, says how long to wait, and begins again after it', async () => {
    const list = await createList(w.sid, 'Busy');
    await spend(w.sid, 'sync_list', 3000, '4 minutes');
    const error = await poll(w.sid, list).then(() => null, (reason) => reason);
    expect(error).toMatchObject({ message: 'too_many_requests' });
    expect(Number(error.detail)).toBeGreaterThan(355);
    expect(Number(error.detail)).toBeLessThanOrEqual(360);
    // Not through a list that is not there either, and nobody else is held up.
    await refused(poll(w.sid, w.lists.private), 'too_many_requests');
    await poll(w.olive, w.lists.private);
    await spend(w.sid, 'sync_list', 3000, '10 minutes');
    await poll(w.sid, list);
    expect(await used(w.sid, 'sync_list')).toBe(1);
  });

  test('a device that is told to wait keeps everything, and sends it afterwards', async () => {
    const phone = new Phone(db, w.sid.id);
    phone.make(listOf('l', ['a', 'b']));
    expect(await phone.sync()).toBe(true);
    phone.note('l', 'a', 'Written meanwhile');
    phone.tick('l', 'b');
    const waiting = phone.waiting();
    expect(waiting.length).toBeGreaterThan(0);
    for (const action of ['sync_list', 'sync_look']) {
      await spend(w.sid, action, 3000);
      expect(await phone.sync()).toBe(false);
      expect(phone.waiting()).toEqual(waiting);
      expect(phone.engine.refused()).toEqual([]);
      await spend(w.sid, action, 3000, '11 minutes');
    }
    for (let n = 0; n < 3; n += 1) expect(await phone.sync()).toBe(true);
    expect(phone.waiting()).toEqual([]);
    expect(await w.sid.value('select body from entry_notes')).toBe('Written meanwhile');
  });

  test('every question a screen asks has one', async () => {
    const list = w.lists.group;
    const questions: [string, string, unknown[]][] = [
      ['sync_look', 'sync_look(null, $1)', ['{}']],
      ['my_connections', 'my_connections()', []],
      ['friend_suggestions', 'friend_suggestions()', []],
      ['person_profile', 'person_profile($1)', [w.fern.id]],
      ['their_list', 'their_list($1, $2)', [w.fern.id, 'films']],
      ['friends_with_list', 'friends_with_list($1)', ['films']],
      ['groups_in_full', 'groups_in_full()', []],
      ['group_people', 'group_people($1)', [w.group]],
      ['group_list_in_full', 'group_list_in_full($1)', [list]],
      ['people_in', 'people_in($1)', [[w.group]]],
      ['friends_activity', 'friends_activity()', []],
      ['community_page', 'community_page()', []],
      ['comments_on', 'comments_on(p_ready_made => $1)', ['films']],
    ];
    for (const [name, call, args] of questions) {
      // There is no such list of hers, and an error takes its own count back.
      if (name === 'their_list') await refused(w.olive.run(`select * from ${call}`, args), 'list_not_found');
      else {
        await w.olive.rows(`select * from ${call}`, args);
        expect([name, await used(w.olive, name)]).toEqual([name, 1]);
      }
      await spend(w.olive, name, 3000);
      await refused(w.olive.run(`select * from ${call}`, args), 'too_many_requests');
    }
    // One written since and left out is found here: whatever 0018 gives a screen to read is on the list above.
    const readers = (await db.admin.rows(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosrc ~ 'private.reading\\('`)).map((row) => row.proname);
    expect(readers.sort()).toEqual(questions.map(([name]) => name).filter((name) => name !== 'sync_look').sort());
  });

  test('the counts are the person’s own: in their copy of everything, out of reach, and gone with them', async () => {
    await w.sid.value('select groups_in_full()');
    expect((await w.sid.value('select export_my_data()') as any).how_often_i_asked_lately).toMatchObject([{ action: 'groups_in_full', used: 1 }]);
    await refused(w.sid.run('select * from private.rate_counts'));
    await refused(w.sid.run('delete from private.rate_counts'));
    await w.sid.run(`select delete_my_account('sid')`);
    expect(await db.admin.rows('select 1 from private.rate_counts where user_id = $1', [w.sid.id])).toEqual([]);
  });

  test('times are kept two days, and those of a new username as long as its limit looks back', async () => {
    await db.admin.run('delete from private.rate_events');
    const put = (action: string, ago: string) => db.admin.run(`insert into private.rate_events (user_id, action, created_at) values ($1, $2, now() - $3::interval)`, [w.sid.id, action, ago]);
    for (const [action, ago] of [['search', '3 days'], ['report', '23 hours'], ['username', '29 days'], ['username', '32 days']] as const) await put(action, ago);
    await spend(w.sid, 'sync_list', 5, '3 days');
    await spend(w.sid, 'sync_look', 5, '1 hour');
    await db.pg.exec('set role migrator; select private.run_retention(); reset role');
    expect(await db.admin.rows('select action from private.rate_events order by action')).toEqual([{ action: 'report' }, { action: 'username' }]);
    expect(await db.admin.rows('select action from private.rate_counts')).toEqual([{ action: 'sync_look' }]);
    // No other limit looks back further than that, or it would forget: 0006 to 0019 say how far each does.
    const far = (await db.admin.rows(`select distinct m[1] as action, m[2] as window from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
      regexp_matches(p.prosrc, 'rate_(?:limit|check)\\([^,]+, ''([a-z_]+)'', \\d+, interval ''([^'']+)''', 'g') m where n.nspname = 'private'`));
    expect(far.length).toBeGreaterThan(8);
    expect(far.filter((one) => !/^1 (minute|hour|day)$/.test(one.window))).toEqual([{ action: 'username', window: '30 days' }]);
  });
});
