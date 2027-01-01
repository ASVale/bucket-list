/** Export, account deletion, retention, and a blunt attack on every table. */
import { buildWorld, refused, startDatabase, uuid, type Actor, type Row, type TestDatabase, type World } from './harness';

let db: TestDatabase;
let w: World;
beforeAll(async () => {
  db = await startDatabase();
}, 60000);
beforeEach(async () => {
  w = await buildWorld(db);
});
afterAll(() => db.close());

async function tables(): Promise<string[]> {
  return (
    await db.admin.rows(`select n.nspname || '.' || c.relname as name from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname in ('public', 'private', 'auth') and c.relkind = 'r' order by 1`)
  ).map((row) => row.name);
}

/** Every row in the database that mentions some text, anywhere in it. */
async function mentions(text: string): Promise<string[]> {
  const found: string[] = [];
  for (const table of await tables()) {
    for (const row of await db.admin.rows(`select t::text as row from ${table} t where t::text ilike '%' || $1 || '%'`, [text])) {
      found.push(`${table}: ${row.row}`);
    }
  }
  return found;
}

/** Gives Olive a trace in every table that can hold one. */
async function leaveTracesEverywhere() {
  await db.admin.run('insert into auth.sessions (user_id) values ($1)', [w.olive.id]);
  await w.sid.run(`select update_profile('{"profileVisibility":"public"}')`);
  const sids = await w.sid.value(`select create_list('SID-LIST', 'set', 'plain', p_items => '[{"id":"a","title":"SID-ITEM"}]')`);
  await w.sid.run(`update trackers set visibility = 'public' where id = $1`, [sids]);
  await w.sid.run(`insert into entry_notes (tracker_id, item_id, body) values ($1, 'a', 'SID-NOTE')`, [sids]);
  const published = await w.sid.value('select publish_list($1)', [sids]);
  await w.olive.run(`insert into comments (tracker_id, item_id, body) values ($1, 'a', 'OLIVE-COMMENT-1')`, [sids]);
  await w.olive.run(`insert into comments (community_list_id, body) values ($1, 'OLIVE-COMMENT-2')`, [published]);
  await w.sid.run(`insert into comments (community_list_id, body) values ($1, 'SID-COMMENT')`, [w.community]);
  await w.olive.run('select save_community_list($1)', [published]);
  await w.sid.run('select save_community_list($1)', [w.community]);
  await w.olive.run('select send_friend_request($1)', [w.sid.id]);
  await w.gemma.run('select block_user($1)', [w.sid.id]);
  await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
  await w.olive.run(`insert into items (collection_id, id, title) select collection_id, 'added', 'Added by Olive' from trackers where id = $1`, [w.lists.group]);
  await w.gemma.run(`insert into entry_notes (tracker_id, item_id, body) values ($1, 'one', 'GEMMA-NOTE')`, [w.lists.group]);
  // Reports by her and about her.
  await w.olive.run(`insert into reports (reported_user_id, reason, details) values ($1, 'unkind', 'OLIVE-REPORT')`, [w.blake.id]);
  await w.fern.run(`insert into reports (reported_user_id, reason, details) values ($1, 'spam', 'About olive')`, [w.olive.id]);
  return { sids, published };
}

describe('export my data', () => {
  test('holds everything about me', async () => {
    const { published } = await leaveTracesEverywhere();
    const data = await w.olive.value('select export_my_data()');
    const text = JSON.stringify(data);
    expect(data.account.email).toBe('olive@example.test');
    expect(data.profile).toMatchObject({ username: 'olive', bio: 'OLIVE-BIO' });
    expect(data.private_settings).toMatchObject({
      age_confirmed: true,
      share_activity: true,
      terms_version: 'terms-1',
      terms_accepted_at: expect.any(String),
      privacy_version: 'privacy-1',
      privacy_accepted_at: expect.any(String),
    });
    expect(data.interests).toEqual(['films']);
    expect(data.friends.map((f: Row) => `${f.username} ${f.status}`).sort()).toEqual(['fern accepted', 'sid pending']);
    expect(data.blocked_by_me).toMatchObject([{ username: 'blake' }]);
    expect(data.groups).toMatchObject([{ name: 'Sunday walkers', owned_by_me: true }]);
    expect(data.group_invitations).toHaveLength(1);
    expect(data.lists).toHaveLength(4);
    expect(data.published_lists).toHaveLength(1);
    expect(data.ticks_on_group_lists).toMatchObject([{ list: 'OLIVE-GROUP', item: 'Item one' }]);
    expect(data.items_added_to_group_lists.length).toBeGreaterThan(0);
    expect(data.notes).toHaveLength(4);
    for (const kind of ['private', 'friends', 'public', 'group']) expect(text).toContain(`OLIVE-NOTE-${kind}`);
    expect(data.comments.map((c: Row) => c.body)).toEqual(['OLIVE-COMMENT-1', 'OLIVE-COMMENT-2']);
    expect(data.saved_community_lists).toMatchObject([{ collection_id: published }]);
    expect(data.activity.length).toBeGreaterThan(0);
    expect(data.rewards).toMatchObject([{ ref: 'groundhopper' }]);
    expect(data.reports_i_made).toMatchObject([{ details: 'OLIVE-REPORT' }]);
    expect(data.recent_actions_counted_for_rate_limits.length).toBeGreaterThan(0);
  });

  test('mentions every table that points at a person', async () => {
    // Fails when a new table holding personal data is not added to the export.
    const pointing = (
      await db.admin.rows(`select distinct c.conrelid::regclass::text as name from pg_constraint c
        where c.contype = 'f' and c.confrelid = 'public.profiles'::regclass`)
    ).map((row) => row.name);
    const source = await db.admin.value(`select string_agg(prosrc, ' ') from pg_proc where proname in ('export_my_data', 'export_without_devices', 'export_way_in') and prosecdef`);
    expect(pointing.length).toBeGreaterThan(12);
    expect(pointing.filter((name) => !source.includes(name.includes('.') ? name : `public.${name}`))).toEqual([]);
  });

  test('holds nothing written by anybody else, and nobody’s ids or emails', async () => {
    await leaveTracesEverywhere();
    const text = JSON.stringify(await w.olive.value('select export_my_data()'));
    expect(text).not.toMatch(/SID-NOTE|SID-COMMENT|GEMMA-NOTE|About olive/);
    for (const other of [w.fern, w.sid, w.blake, w.gemma, w.newt]) expect(text).not.toContain(other.id);
    expect(text.match(/[a-z]+@example\.test/g)).toEqual(['olive@example.test']);
    // Nor does it say that somebody has blocked you.
    const blakes = JSON.stringify(await w.blake.value('select export_my_data()'));
    expect(blakes).not.toMatch(/olive/i);
  });

  test('is for a signed-in person about themselves only', async () => {
    await refused(db.anon.run('select export_my_data()'));
    await refused(w.newt.run('select export_my_data()'), 'not_signed_in');
  });
});

describe('delete my account', () => {
  test('leaves no trace of the person in any table', async () => {
    const { sids, published } = await leaveTracesEverywhere();
    expect((await mentions(w.olive.id)).length).toBeGreaterThan(20);
    await w.olive.run(`select delete_my_account('olive')`);
    expect(await mentions(w.olive.id)).toEqual([]);
    expect(await mentions('olive@example.test')).toEqual([]);
    expect(await mentions('OLIVE-NOTE')).toEqual([]);
    expect(await mentions('OLIVE-COMMENT')).toEqual([]);
    expect(await mentions('OLIVE-REPORT')).toEqual([]);
    expect(await mentions('About olive')).toEqual([]);
    expect(await mentions('OLIVE-BIO')).toEqual([]);
    expect(await mentions('OLIVE-PRIVATE')).toEqual([]);

    // Other people's things are untouched.
    expect(await w.sid.rows('select 1 from entry_notes where tracker_id = $1', [sids])).toHaveLength(1);
    expect(await w.gemma.rows(`select 1 from collections where id = $1`, [published])).toEqual([]); // Gemma blocked Sid.
    expect(await w.fern.rows(`select 1 from collections where id = $1`, [published])).toHaveLength(1);
    // Sid keeps the copy he saved of her published list.
    expect(await w.sid.rows(`select 1 from collections where title = 'OLIVE-PUBLIC'`)).toHaveLength(1);
    // The group goes to Gemma, with its ticks but without the name on them.
    expect(await w.gemma.value('select owner_id from groups')).toBe(w.gemma.id);
    expect(
      await w.gemma.rows(`select status, done_by from entries where tracker_id = $1 and item_id = 'one'`, [w.lists.group]),
    ).toEqual([{ status: 'done', done_by: null }]);
    expect(await db.admin.rows('select status, details, evidence from reports')).toEqual([
      { status: 'open', details: null, evidence: null },
      { status: 'open', details: null, evidence: null },
    ]);
  });

  test('leaves no items or lists behind that belong to nobody', async () => {
    await w.olive.run(`select delete_my_account('olive')`);
    expect(
      await db.admin.rows(`select title from collections c where scope = 'personal'
        and not exists (select 1 from trackers t where t.collection_id = c.id)`),
    ).toEqual([]);
  });

  test('works the same when an administrator removes the sign-in from the dashboard', async () => {
    await leaveTracesEverywhere();
    await db.pg.exec(`set role supabase_auth_admin; delete from auth.users where id = '${w.olive.id}'; reset role`);
    expect(await mentions(w.olive.id)).toEqual([]);
    expect(await w.gemma.value('select owner_id from groups')).toBe(w.gemma.id);
  });

  test('needs the username typed correctly, and only ever deletes the caller', async () => {
    await refused(w.olive.run(`select delete_my_account('fern')`), 'confirmation_does_not_match');
    await refused(w.olive.run('select delete_my_account(null)'), 'confirmation_does_not_match');
    await refused(w.fern.run(`select delete_my_account('olive')`), 'confirmation_does_not_match');
    await refused(db.anon.run(`select delete_my_account('olive')`));
    expect(await db.admin.value('select count(*)::int from profiles')).toBe(5);
  });

  test('a sign-in token that outlives the account can write nothing and cannot sign up again', async () => {
    await w.olive.run(`select delete_my_account('olive')`);
    await refused(w.olive.run(`select create_list('x', 'set', 'plain')`), 'not_signed_in');
    await refused(w.olive.run(`select complete_sign_up('olive', 'Olive', null, true, 'x', 'x', '${w.invitation}')`), 'not_signed_in');
    await refused(w.olive.run('insert into comments (community_list_id, body) values ($1, $2)', [w.official, 'x']), /foreign key/);
    expect(await w.olive.rows('select * from trackers')).toEqual([]);
  });

  test('a group with nobody else in it is deleted, lists and all', async () => {
    await w.gemma.run('select leave_group($1)', [w.group]);
    await w.olive.run(`select delete_my_account('olive')`);
    expect(await db.admin.rows('select 1 from groups')).toEqual([]);
    // Gemma kept a copy of the list when she left, and that is all there is.
    const kept = await mentions('OLIVE-GROUP');
    expect(kept).toHaveLength(1);
    expect(await w.gemma.rows(`select title from collections where scope = 'personal'`)).toEqual([{ title: 'OLIVE-GROUP' }]);
  });
});

describe('giving up part way through signing up', () => {
  test('under 16: a no stores nothing, and abandoning leaves nothing behind', async () => {
    await db.admin.run('insert into auth.sessions (user_id) values ($1)', [w.newt.id]);
    await w.newt.run(`select username_available('young_one', '${w.invitation}')`);
    expect(await w.newt.value(`select complete_sign_up('olive', 'Newt', null, true, 'x', 'x', '${w.invitation}')`)).toBe('username_unavailable');
    await refused(w.newt.run(`select complete_sign_up('young_one', 'Newt', null, false, 'x', 'x', '${w.invitation}')`), 'age_not_confirmed');
    // The sign-in, its session, and the two questions counted.
    expect(await mentions(w.newt.id)).toHaveLength(4);
    const others = await db.admin.value('select count(*)::int from auth.users');

    await w.newt.run('select abandon_sign_up()');
    expect(await mentions(w.newt.id)).toEqual([]);
    expect(await mentions('newt@example.test')).toEqual([]);
    expect(await mentions('young_one')).toEqual([]);
    expect(await db.admin.value('select count(*)::int from auth.users')).toBe(others - 1);

    // The old token can do nothing more, and asking twice does no harm.
    await w.newt.run('select abandon_sign_up()');
    await refused(w.newt.run(`select complete_sign_up('young_one', 'Newt', null, true, 'x', 'x', '${w.invitation}')`), 'not_signed_in');
  });

  test('is refused for a finished account, which keeps everything', async () => {
    const before = await mentions(w.olive.id);
    await refused(w.olive.run('select abandon_sign_up()'), 'already_signed_up');
    expect(await mentions(w.olive.id)).toEqual(before);
    await refused(db.anon.run('select abandon_sign_up()'));
  });
});

test('retention removes what is no longer needed and keeps the rest', async () => {
  await db.admin.run(`update auth.users set created_at = now() - interval '31 days' where id in ($1, $2)`, [w.newt.id, w.olive.id]);
  await db.admin.run(`update private.rate_events set created_at = now() - interval '32 days' where user_id = $1`, [w.olive.id]);
  await db.admin.run(`update activity set created_at = now() - interval '13 months' where kind = 'earned'`);
  await db.pg.exec('set role migrator; select private.run_retention(); reset role');
  expect(await db.admin.rows('select 1 from auth.users where id = $1', [w.newt.id])).toEqual([]);
  expect(await db.admin.rows('select 1 from auth.users where id = $1', [w.olive.id])).toHaveLength(1);
  expect(await db.admin.rows('select 1 from private.rate_events where user_id = $1', [w.olive.id])).toEqual([]);
  expect(await db.admin.rows(`select 1 from activity where kind = 'earned'`)).toEqual([]);
  expect((await db.admin.rows('select 1 from activity')).length).toBeGreaterThan(0);
  await refused(w.sid.run('select private.run_retention()'));
});

test('text that looks like SQL is stored as text by every function that takes it', async () => {
  const nasty = `'); drop table public.profiles; --`;
  const list = await w.sid.value(
    `select create_list(p_title => $1, p_kind => 'set', p_form_id => 'plain', p_wording => $2, p_items => $3)`,
    [nasty, { done: nasty, todo: nasty, noun: nasty }, JSON.stringify([{ id: 'a', title: nasty, subtitle: nasty, tags: [nasty], facts: { x: nasty } }])],
  );
  expect(await w.sid.value(`select title from items where id = 'a' and title = $1`, [nasty])).toBe(nasty);
  await w.sid.run('select publish_list($1, p_description => $2)', [list, nasty]);
  await refused(w.sid.run('select publish_list($1, p_interests => $2)', [list, [nasty]]), /foreign key/);
  await w.sid.run('select create_group($1)', [nasty]);
  await w.sid.run('select update_profile($1)', [{ displayName: nasty, bio: nasty }]);
  expect(await w.sid.value('select update_profile($1)', [{ username: nasty }])).toBe('username_unavailable');
  expect(await w.sid.value('select username_available($1)', [nasty])).toBe(false);
  await refused(w.sid.run('select delete_my_account($1)', [nasty]), 'confirmation_does_not_match');
  await refused(w.sid.run('select update_profile($1)', [{ avatarId: nasty }]), /check constraint/);
  expect(await db.admin.value('select count(*)::int from profiles')).toBe(5);
});

describe('a careless or hostile write with no "where"', () => {
  // Postgres skips the read rules when a statement reads no column, so the
  // write rules have to stand on their own.
  const WRITES: [string, string][] = [
    ['profiles', `avatar_id = 'attack'`],
    ['account_private', `notification_settings = '{"attack":1}'`],
    ['groups', `name = 'attack'`],
    ['trackers', `rounds = '{"attack":1}'`],
    ['collections', `wording_noun = 'attack'`],
    ['items', `section = 'attack'`],
    ['entries', 'queue_position = 987654'],
    ['entry_notes', `body = 'attack'`],
    ['entry_visits', `body = 'attack'`],
    ['look_back_choices', 'look_back = true'],
    ['group_ratings', `sentiment = 'meh'`],
  ];

  test('covers every table the app can update', async () => {
    const updatable = await db.admin.rows(`select distinct table_name from information_schema.column_privileges
      where grantee = 'authenticated' and table_schema = 'public' and privilege_type = 'UPDATE' order by 1`);
    expect(updatable.map((row) => row.table_name)).toEqual(WRITES.map(([table]) => table).sort());
  });

  test('changes nothing of anybody else’s', async () => {
    const owners: Record<string, string> = {
      profiles: 'id = $1', account_private: 'user_id = $1', groups: 'owner_id = $1', trackers: 'owner_id = $1',
      collections: 'id in (select collection_id from trackers where owner_id = $1)',
      items: 'collection_id in (select collection_id from trackers where owner_id = $1)',
      entries: 'tracker_id in (select id from trackers where owner_id = $1)', entry_notes: 'author_id = $1',
      entry_visits: 'author_id = $1', look_back_choices: 'user_id = $1',
      group_ratings: 'user_id = $1',
    };
    await w.gemma.run(`insert into group_ratings (tracker_id, item_id, sentiment) values ($1, 'one', 'loved')`, [w.lists.group]);
    for (const [table, change] of WRITES) {
      await w.sid.run(`update ${table} set ${change}`);
      const total = await db.admin.value(`select count(*)::int from ${table} where ${change}`);
      const own = await db.admin.value(`select count(*)::int from ${table} where ${change} and ${owners[table]}`, [w.sid.id]);
      expect([table, total]).toEqual([table, own]);
    }
  });

  test('deletes nothing of anybody else’s', async () => {
    const deletable = await db.admin.rows(`select distinct table_name from information_schema.table_privileges
      where grantee = 'authenticated' and table_schema = 'public' and privilege_type = 'DELETE' order by 1`);
    expect(deletable.length).toBeGreaterThan(8);
    for (const { table_name: table } of deletable) {
      const count = () => db.admin.value(`select count(*)::int from ${table}`);
      const before = await count();
      expect([table, (await w.sid.run(`delete from ${table}`)).count, await count()]).toEqual([table, 0, before]);
    }
  });
});

describe('if somebody later grants the app full access to every table by mistake', () => {
  // Row-level security must hold on its own, without the column grants.
  beforeEach(() => db.pg.exec('begin; grant all on all tables in schema public to authenticated; commit'));
  afterEach(async () => {
    // Put the real permissions back by starting again.
    await db.close();
    db = await startDatabase();
  });

  /** All rows except those about the attacker, as text. */
  const others = async (me: Actor) => {
    const out: Record<string, string[]> = {};
    for (const table of (await tables()).filter((name) => name.startsWith('public.'))) {
      out[table] = (
        await db.admin.rows(`select t::text as row from ${table} t where t::text not like '%' || $1 || '%' order by 1`, [me.id])
      ).map((row) => row.row);
    }
    return out;
  };

  test('nobody can change or delete anybody else’s rows in any table', async () => {
    for (const attacker of [w.sid, w.blake, w.newt, w.fern]) {
      const before = await others(attacker);
      for (const table of Object.keys(before)) {
        const columns = await db.admin.rows(
          `select column_name from information_schema.columns
           where table_schema || '.' || table_name = $1 and is_generated = 'NEVER'`, [table]);
        for (const { column_name: column } of columns) {
          // Setting a column to itself passes every constraint, so only
          // security can stop it; xmin changes if it got through.
          const result = await attacker.run(`update ${table} set ${column} = ${column}`).catch(() => ({ count: 0 }));
          const own = await db.admin.value(
            `select count(*)::int from ${table} t where t::text like '%' || $1 || '%'`, [attacker.id]);
          expect([table, column, result.count <= own]).toEqual([table, column, true]);
        }
        await attacker.run(`delete from ${table}`).catch(() => undefined);
      }
      const after = await others(attacker);
      // Fern's friendship with Olive contains her id, so it is already left out.
      expect(after).toEqual(before);
    }
  });

  test('nobody can insert a row in somebody else’s name', async () => {
    const forgeries: [string, unknown[]][] = [
      [`insert into profiles (id, username, display_name) values ($1, 'forged', 'F')`, [uuid(6)]],
      [`insert into account_private (user_id, age_confirmed, terms_version, privacy_version) values ($1, true, 'x', 'x')`, [w.olive.id]],
      [`insert into profile_interests (user_id, interest_id) values ($1, 'walking')`, [w.olive.id]],
      [`insert into friendships (requester_id, addressee_id, status, accepted_at) values ($1, $2, 'accepted', now())`, [w.olive.id, w.sid.id]],
      [`insert into friendships (requester_id, addressee_id, status, accepted_at) values ($2, $1, 'accepted', now())`, [w.olive.id, w.sid.id]],
      ['insert into blocks (blocker_id, blocked_id) values ($1, $2)', [w.olive.id, w.fern.id]],
      [`insert into groups (name, owner_id) values ('x', $1)`, [w.olive.id]],
      ['insert into group_members (group_id, user_id) values ($1, $2)', [w.group, w.sid.id]],
      ['insert into group_invites (group_id, invitee_id, invited_by) values ($1, $2, $3)', [w.group, w.sid.id, w.olive.id]],
      [`insert into collections (scope, title, kind, form_id, is_official, source_name, licence) values ('community', 'x', 'set', 'plain', true, 'x', 'x')`, []],
      [`insert into trackers (collection_id, owner_id) values ($1, $2)`, [w.official, w.olive.id]],
      [`insert into items (collection_id, id, title, added_by) values ($1, 'z', 'z', $2)`, [w.community, w.olive.id]],
      [`insert into entry_notes (tracker_id, item_id, author_id, body) values ($1, 'one', $2, 'x')`, [w.lists.public, w.sid.id]],
      ['insert into community_saves (user_id, collection_id, tracker_id) values ($1, $2, $3)', [w.olive.id, w.official, w.lists.public]],
      [`insert into comments (author_id, community_list_id, body) values ($1, $2, 'x')`, [w.olive.id, w.community]],
      [`insert into activity (actor_id, kind) values ($1, 'earned')`, [w.olive.id]],
      [`insert into reports (reporter_id, reported_user_id, reason, target_kind) values ($1, $2, 'spam', 'user')`, [w.olive.id, w.fern.id]],
      [`insert into reward_events (user_id, kind, ref) values ($1, 'badge', 'x')`, [w.olive.id]],
    ];
    for (const [sql, params] of forgeries) await refused(w.sid.run(sql, params), /row-level security/);
  });

  test('a group member still cannot tick in somebody else’s name', async () => {
    await refused(
      w.gemma.run(`update entries set done_by = $2 where tracker_id = $1 and item_id = 'one' returning
        (select 1 / (done_by = $3)::int)`, [w.lists.group, w.gemma.id, w.gemma.id]),
      /division by zero/,
    );
    await w.gemma.run(`insert into entries (tracker_id, item_id, status, done_by) values ($1, 'three', 'done', $2)`, [w.lists.group, w.olive.id]);
    expect(await db.admin.value(`select done_by from entries where tracker_id = $1 and item_id = 'three'`, [w.lists.group])).toBe(w.gemma.id);
  });
});
