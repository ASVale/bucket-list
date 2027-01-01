/**
 * What the screens ask (0018), asked by people who should not be told: a visitor, somebody
 * who never finished signing up, a stranger, somebody blocked, and a former member.
 * `adapter.dbtest.ts` has what the right people are told.
 */
import { addPerson, befriend, buildWorld, createList, NOBODY, refused, startDatabase, uuid, type Actor, type TestDatabase, type World } from './harness';

let db: TestDatabase;
let w: World;

beforeAll(async () => { db = await startDatabase(); });
afterAll(() => db.close());
beforeEach(async () => { w = await buildWorld(db); });

const ITEMS = JSON.stringify([{ id: 'heat', title: 'Heat' }, { id: 'ran', title: 'Ran' }]);
const PUT = `select put_ready_made_in_group($1, 'films', 'Films', 'set', 'plain', false, '{"done":"seen","todo":"to see","noun":"film"}', $2)`;
const OLIVE = /OLIVE|Olive|olive|Sunday/;

/** Every question of 0018, with ids that Olive or her group own. */
const questions = (): Record<string, [sql: string, params: unknown[]]> => ({
  show_rewards: [`select show_rewards(3, '[]')`, []],
  my_connections: ['select * from my_connections()', []],
  person_profile: ['select person_profile($1)', [w.olive.id]],
  their_list: ['select their_list($1, $2)', [w.olive.id, w.lists.public]],
  friends_with_list: ['select friends_with_list($1)', [w.lists.public]],
  friends_with_item: [`select friends_with_list($1, 'one')`, [w.lists.public]],
  groups_in_full: ['select groups_in_full()', []],
  group_people: ['select group_people($1)', [w.group]],
  group_list_in_full: ['select group_list_in_full($1)', [w.lists.group]],
  put_ready_made_in_group: [PUT, [w.group, ITEMS]],
  take_community_list: ['select take_community_list($1)', [w.community]],
  people_in: ['select people_in($1)', [[w.group]]],
  friends_activity: ['select friends_activity()', []],
});
const words = async (who: Actor, sql: string, params: unknown[] = []) => JSON.stringify(await who.rows(sql, params));

describe('nobody is told anything', () => {
  test('without signing in', async () => {
    for (const [sql, params] of Object.values(questions())) await refused(db.anon.run(sql, params), /permission denied/);
    for (const sql of ['select my_profile()', 'select community_page()', `select comments_on(p_ready_made => 'films')`]) {
      await refused(db.anon.run(sql), /permission denied/);
    }
  });

  test('before the account is finished', async () => {
    for (const [name, [sql, params]] of Object.entries(questions())) {
      await expect(w.newt.run(sql, params).then(() => name)).rejects.toThrow(/not_signed_in/);
    }
    await w.fern.run(`insert into comments (ready_made_id, body) values ('films', 'FERN-SAYS')`);
    expect(await w.newt.value('select my_profile()')).toBeNull();
    expect(await w.newt.value('select community_page()')).toEqual([]);
    expect(await w.newt.value('select community_page(p_id => $1)', [w.community])).toEqual([]);
    expect(await w.newt.value(`select comments_on(p_ready_made => 'films')`)).toEqual([]);
    await refused(w.newt.run(`select comments_on(p_community => $1)`, [w.community]), /list_not_found/);
    await refused(w.newt.run(`insert into comments (ready_made_id, body) values ('films', 'Hello')`));
    await refused(w.newt.run(`insert into reports (ready_made_id, reason) values ('films', 'spam')`));
  });

  test('by the functions behind them, which the app cannot call', async () => {
    for (const sql of [
      `select private.card('${w.olive.id}')`, `select private.names_of('${NOBODY}')`, `select private.origin_of('films')`,
      `select * from private.their_lists('${w.olive.id}', null)`, `select private.ready_made_origin('films')`,
    ]) await refused(w.fern.run(sql), /permission denied/);
  });
});

describe('a stranger', () => {
  test('gets a card and what is for everybody', async () => {
    const seen = await words(w.sid, 'select person_profile($1)', [w.olive.id]);
    expect(seen).toContain('OLIVE-PUBLIC');
    expect(seen).not.toMatch(/OLIVE-(BIO|FRIENDS|PRIVATE|GROUP|NOTE)|interests":\["|level|badges/);
    const list = await words(w.sid, 'select their_list($1, $2)', [w.olive.id, w.lists.public]);
    expect(list).toContain('Item one');
    expect(list).not.toMatch(/NOTE|due/);
  });

  test('finds no list that is not for them, by any of its names', async () => {
    for (const list of [w.lists.private, w.lists.friends, w.lists.group]) {
      const origin = await db.admin.value('select c.origin_id from trackers t join collections c on c.id = t.collection_id where t.id = $1', [list]);
      for (const name of [list, origin]) {
        await refused(w.sid.run('select their_list($1, $2)', [w.olive.id, name]), /list_not_found/);
        expect(await w.sid.value('select friends_with_list($1)', [name])).toEqual([]);
        expect(await w.sid.value(`select friends_with_list($1, 'one')`, [name])).toEqual([]);
      }
      await refused(w.sid.run(`select comments_on(p_tracker => $1, p_item => 'one')`, [list]), /list_not_found/);
    }
    // A friend finds one, and never the private one or the group's.
    expect(await words(w.fern, 'select their_list($1, $2)', [w.olive.id, w.lists.friends])).toContain('OLIVE-FRIENDS');
    for (const list of [w.lists.private, w.lists.group]) await refused(w.fern.run('select their_list($1, $2)', [w.olive.id, list]), /list_not_found/);
  });

  test('finds no group: not its people, its lists, or who is in it', async () => {
    expect(await w.sid.value('select groups_in_full()')).toEqual([]);
    expect(await w.sid.value('select groups_in_full($1)', [w.group])).toEqual([]);
    expect(await w.sid.value('select people_in($1)', [[w.group]])).toEqual([]);
    await refused(w.sid.run('select group_people($1)', [w.group]), /group_not_found/);
    await refused(w.sid.run('select group_people(null)'), /group_not_found/);
    await refused(w.sid.run('select group_list_in_full($1)', [w.lists.group]), /list_not_found/);
    // Nor is one of somebody's own taken for a group's.
    await refused(w.olive.run('select group_list_in_full($1)', [w.lists.private]), /list_not_found/);
    await refused(w.sid.run(PUT, [w.group, ITEMS]), /group_not_found/);
    expect(await w.sid.value('select friends_activity()')).toEqual([]);
  });

  test('who is only invited sees the name and who asked, and nothing inside', async () => {
    await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
    const [seen] = await w.fern.value('select groups_in_full()');
    expect(seen).toMatchObject({ name: 'Sunday walkers', myRole: 'invited', lists: [], invitedBy: { username: 'olive' } });
    await refused(w.fern.run('select group_people($1)', [w.group]), /group_not_found/);
    await refused(w.fern.run('select group_list_in_full($1)', [w.lists.group]), /list_not_found/);
    await refused(w.fern.run(PUT, [w.group, ITEMS]), /group_not_found/);
    expect(await w.fern.value('select people_in($1)', [[w.group]])).toEqual([]);
  });

  test('cannot take a list that was never published, or is no longer', async () => {
    const unpublished = await db.admin.value('select collection_id from trackers where id = $1', [w.lists.private]);
    await refused(w.sid.run('select take_community_list($1)', [unpublished]), /list_not_found/);
    await refused(w.sid.run('select take_community_list($1)', [NOBODY]), /list_not_found/);
    await w.olive.run('select unpublish_list($1)', [w.community]);
    await refused(w.sid.run('select take_community_list($1)', [w.community]), /list_not_found/);
    expect(await w.sid.value('select community_page(p_id => $1)', [w.community])).toEqual([]);
    await refused(w.sid.run('select comments_on(p_community => $1)', [w.community]), /list_not_found/);
  });

  test('is not told how many took a list, or whose copy it is', async () => {
    await w.sid.run('select take_community_list($1)', [w.community]);
    const [seen] = await w.fern.value('select community_page(p_id => $1)', [w.community]);
    expect(seen).toMatchObject({ taken: null, tracker: null });
    expect((await w.olive.value('select community_page(p_id => $1)', [w.community]))[0]).toMatchObject({ taken: 1, tracker: w.lists.public });
  });
});

describe('somebody blocked', () => {
  test('finds nobody and nothing of theirs, wherever they look', async () => {
    await w.olive.run(`insert into comments (ready_made_id, body) values ('films', 'OLIVE-SAYS')`);
    await w.olive.run(`insert into comments (community_list_id, body) values ($1, 'OLIVE-SAYS')`, [w.official]);
    await refused(w.blake.run('select person_profile($1)', [w.olive.id]), /user_not_found/);
    for (const list of Object.values(w.lists)) await refused(w.blake.run('select their_list($1, $2)', [w.olive.id, list]), /list_not_found/);
    await refused(w.blake.run('select take_community_list($1)', [w.community]), /list_not_found/);
    await refused(w.blake.run('select comments_on(p_community => $1)', [w.community]), /list_not_found/);
    for (const sql of [
      'select * from my_connections()', 'select community_page()', 'select friends_activity()',
      `select comments_on(p_ready_made => 'films')`, `select comments_on(p_community => '${w.official}')`,
      `select friends_with_list('${w.lists.public}')`,
    ]) expect(await words(w.blake, sql)).not.toMatch(OLIVE);
  });

  test('and in the same group is nobody in particular, both ways', async () => {
    await w.gemma.run('insert into entries (tracker_id, item_id, status) values ($1, $2, $3)', [w.lists.group, 'three', 'done']);
    await w.gemma.run(`insert into comments (tracker_id, item_id, body) values ($1, 'three', 'GEMMA-SAYS')`, [w.lists.group]);
    await w.gemma.run('select block_user($1)', [w.olive.id]);
    for (const [who, other] of [[w.gemma, w.olive], [w.olive, w.gemma]] as const) {
      const groups = await words(who, 'select groups_in_full()');
      const list = await words(who, 'select group_list_in_full($1)', [w.lists.group]);
      const people = await words(who, 'select group_people($1)', [w.group]);
      const readers = await words(who, 'select people_in($1)', [[w.group]]);
      for (const seen of [groups, list, people, readers]) expect(seen).not.toContain(other.id);
      expect(groups).not.toContain(who === w.olive ? 'GEMMA-SAYS' : 'OLIVE-NOTE');
      // The ticks stay.
      expect((await who.value('select group_list_in_full($1)', [w.lists.group])).ticks).toHaveLength(2);
    }
  });

  test('who invited somebody is not shown to them', async () => {
    await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
    await w.fern.run('select block_user($1)', [w.olive.id]);
    expect(await w.fern.value('select groups_in_full()')).toEqual([]);
  });
});

describe('somebody who has left a group', () => {
  test('sees nothing of it from then on, and is not shown in it', async () => {
    await w.gemma.run(`insert into entries (tracker_id, item_id, status) values ($1, 'three', 'done')`, [w.lists.group]);
    expect(await w.gemma.value('select groups_in_full()')).toHaveLength(1);
    await w.gemma.run('select leave_group($1)', [w.group]);
    expect(await w.gemma.value('select groups_in_full($1)', [w.group])).toEqual([]);
    await refused(w.gemma.run('select group_people($1)', [w.group]), /group_not_found/);
    await refused(w.gemma.run('select group_list_in_full($1)', [w.lists.group]), /list_not_found/);
    await refused(w.gemma.run(PUT, [w.group, ITEMS]), /group_not_found/);
    await refused(w.gemma.run(`select comments_on(p_tracker => $1, p_item => 'one')`, [w.lists.group]), /list_not_found/);
    expect(await w.gemma.value('select people_in($1)', [[w.group]])).toEqual([]);
    // What they ticked stays, by nobody.
    const seen = await w.olive.value('select group_list_in_full($1)', [w.lists.group]);
    expect(seen.ticks.find((tick: { itemId: string }) => tick.itemId === 'three')).toMatchObject({ by: null });
    expect(JSON.stringify(seen)).not.toContain(w.gemma.id);
    expect((await words(w.olive, 'select groups_in_full()'))).not.toContain(w.gemma.id);
  });
});

describe('a friend', () => {
  test('is told of nothing by somebody who keeps their activity to themselves', async () => {
    await w.olive.run(`select show_rewards(5, '[{"badgeId":"regular","tier":2,"at":"2026-12-01T10:00:00Z"}]')`);
    expect((await w.fern.value('select person_profile($1)', [w.olive.id])).badges).toEqual([{ badgeId: 'regular', tier: 2, at: expect.any(String) }]);
    expect(await w.fern.value('select friends_activity()')).not.toEqual([]);
    await w.olive.run(`select update_profile('{"shareActivity":false}')`);
    expect((await w.fern.value('select person_profile($1)', [w.olive.id])).badges).toEqual([{ badgeId: 'regular', tier: 2 }]);
    expect(await w.fern.value('select friends_activity()')).toEqual([]);
  });

  test('never reads a private or a group’s list in the feed, or a note', async () => {
    expect(await words(w.fern, 'select friends_activity()')).not.toMatch(/OLIVE-(PRIVATE|GROUP|NOTE)|due/);
  });

  test('is one no longer once parted', async () => {
    await w.fern.run('delete from friendships where $1 in (requester_id, addressee_id)', [w.olive.id]);
    expect(await w.fern.value('select friends_activity()')).toEqual([]);
    expect(await w.fern.value('select person_profile($1)', [w.olive.id])).toMatchObject({ access: 'card', bio: '', standing: 'none' });
    await refused(w.fern.run('select their_list($1, $2)', [w.olive.id, w.lists.friends]), /list_not_found/);
  });

  test('of a friend is named only where both can be seen', async () => {
    await befriend(w.sid, w.fern);
    expect(await words(w.sid, 'select person_profile($1)', [w.olive.id])).not.toContain('fern');
    await w.olive.run(`select update_profile('{"profileVisibility":"public"}')`);
    expect((await w.sid.value('select person_profile($1)', [w.olive.id])).mutualFriends).toEqual([expect.objectContaining({ username: 'fern' })]);
  });
});

describe('what can be sent', () => {
  test('of rewards is a level and four badges, and nothing else', async () => {
    const show = (level: unknown, badges: unknown) => w.olive.run('select show_rewards($1, $2)', [level, JSON.stringify(badges)]);
    await refused(show(1, { badgeId: 'x' }), /invalid_rewards/);
    await refused(show(1, null), /invalid_rewards/);
    await refused(show(1, Array(5).fill({ badgeId: 'x', tier: 1 })), /invalid_rewards/);
    await refused(show(1, [{ badgeId: '<b>', tier: 1 }]), /invalid_rewards/);
    await refused(show(1, [{ badgeId: 'x', tier: 1000 }]), /invalid_rewards/);
    await refused(show(1, [{ badgeId: 'x', tier: 1, at: 'soon' }]), /invalid_rewards/);
    await refused(show(1, ['x']), /invalid_rewards/);
    await refused(show(0, []), /shown_level/);
    await show(2, [{ badgeId: 'x', tier: 1, message: 'Rude words' }]);
    expect(await words(w.fern, 'select person_profile($1)', [w.olive.id])).not.toContain('Rude');
    await refused(w.olive.run(`update account_private set shown_level = 999`), /permission denied/);
    for (let i = 0; i < 59; i += 1) await show(2, []);
    await refused(show(2, []), /too_many_requests/);
  });

  test('about a ready-made list has an id that could be one, and is one thing at a time', async () => {
    await refused(w.fern.run(`insert into comments (ready_made_id, body) values ('<b>Films</b>', 'Hello')`), /check constraint/);
    await refused(w.fern.run(`insert into comments (ready_made_id, community_list_id, body) values ('films', $1, 'Hello')`, [w.community]), /comments_one_place/);
    await refused(w.fern.run(`insert into reports (ready_made_id, reported_user_id, reason) values ('films', $1, 'spam')`, [w.olive.id]), /report_needs_one_target/);
    await w.fern.run(`insert into reports (ready_made_id, reason) values ('films', 'spam')`);
    await refused(w.fern.run(`insert into reports (ready_made_id, reason) values ('films', 'spam')`), /duplicate key/);
    expect(await w.sid.rows('select ready_made_id from reports')).toEqual([]);
  });

  test('to a group as ready-made is checked like any other list, and made once', async () => {
    const put = (group: string, items: unknown, title: string | null = 'Films') => w.gemma.value(
      `select put_ready_made_in_group($1, 'films', $3, 'set', 'plain', false, '{}', $2)`, [group, JSON.stringify(items), title]);
    await refused(put(w.group, 'not a list'), /invalid_items/);
    await refused(put(w.group, [{ id: 'x', title: '' }]), /check constraint/);
    await refused(put(w.group, [{ id: 'x', title: 'X' }], null), /null value/);
    await refused(put(w.group, Array.from({ length: 2001 }, (_, i) => ({ id: `i${i}`, title: 'X' }))), /too_many_items/);
    const made = await put(w.group, [{ id: 'x', title: 'X' }]);
    expect(made.added).toBe(true);
    expect(await put(w.group, [{ id: 'y', title: 'Y' }], 'Other')).toEqual({ tracker: made.tracker, added: false });
    expect((await w.olive.value('select group_list_in_full($1)', [made.tracker])).items).toHaveLength(1);
  });

  test('cannot say which ready-made list a list of one’s own is, but through the functions', async () => {
    await refused(w.sid.run(`insert into collections (title, kind, form_id, ready_made_id) values ('X', 'set', 'plain', 'films')`));
    await refused(w.olive.run(`update collections set ready_made_id = 'films' where id = $1`, [w.community]));
    await refused(w.olive.run(`update collections set origin_id = $1`, [NOBODY]));
  });

  test('as a limit is never more than fifty and one', async () => {
    const lone = await addPerson(db, 50, 'lone_one');
    await db.admin.run(`insert into comments (author_id, ready_made_id, body, created_at)
      select $1, 'films', 'Number ' || n, now() - n * interval '1 minute' from generate_series(1, 60) n`, [lone.id]);
    expect(await w.sid.value(`select comments_on(p_ready_made => 'films', p_limit => 1000)`)).toHaveLength(51);
    expect(await w.sid.value(`select comments_on(p_ready_made => 'films', p_limit => -1)`)).toHaveLength(1);
  });

  test('to compare is only somebody else, and an unknown name is nobody', async () => {
    await refused(w.olive.run('select their_list($1, $2)', [w.olive.id, w.lists.public]), /list_not_found/);
    await refused(w.olive.run('select person_profile($1)', [uuid(777)]), /user_not_found/);
    await refused(w.olive.run('select person_profile(null)'), /user_not_found/);
    expect(await w.olive.value('select friends_with_list(null)')).toEqual([]);
  });
});

test('a community list is taken once, and one I published is my own', async () => {
  const first = await w.sid.value(`select take_community_list($1, 'end-credits')`, [w.community]);
  expect(await w.sid.value('select take_community_list($1)', [w.community])).toEqual({ tracker: first.tracker, added: false });
  expect(await w.olive.value('select take_community_list($1)', [w.community])).toEqual({ tracker: w.lists.public, added: false });
  // The style is that of the copy: the one it was made from is as it was.
  expect((await w.sid.value('select community_page(p_id => $1)', [w.community]))[0].formId).toBe('plain');
  expect(await createList(w.sid, 'Mine')).toEqual(expect.any(String));
});
