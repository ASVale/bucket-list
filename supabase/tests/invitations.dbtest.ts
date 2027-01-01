/** Nobody has an account without an invitation (0017), and what an invitation does and gives away. */
import { befriend, buildWorld, foundersCode, NOBODY, refused, startDatabase, uuid, type Actor, type Row, type TestDatabase, type World } from './harness';

let db: TestDatabase;
let w: World;

beforeAll(async () => { db = await startDatabase(); });
afterAll(() => db.close());
beforeEach(async () => { w = await buildWorld(db); });

const make = async (who: Actor, group: string | null = null): Promise<Row> =>
  (await who.rows('select * from make_invitation($1)', [group]))[0]!;
const look = (who: Actor, code: string | null) => who.rows('select * from look_at_invitation($1)', [code]);
const signUp = (who: Actor, code: string | null, name = 'newcomer') =>
  who.value(`select complete_sign_up($1, 'New', null, true, 'terms-1', 'privacy-1', $2)`, [name, code]);
const accept = async (who: Actor, code: string) => (await who.rows('select * from accept_invitation($1)', [code]))[0];
const friends = async (one: Actor, other: Actor) => (await db.admin.value(
  `select count(*)::int from friendships where status = 'accepted' and $1 in (requester_id, addressee_id) and $2 in (requester_id, addressee_id)`,
  [one.id, other.id],
)) === 1;
const age = (id: string, days: number) =>
  db.admin.run(`update private.invitations set created_at = created_at - $2 * interval '1 day', expires_at = expires_at - $2 * interval '1 day' where id = $1`, [id, days]);
const signedIn = async (n: number): Promise<Actor> => {
  await db.admin.run('insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())', [uuid(n), `p${n}@example.test`]);
  return db.user(uuid(n));
};

describe('signing up', () => {
  test('makes the two friends, and spends it', async () => {
    const { code } = await make(w.olive);
    expect(await signUp(w.newt, code)).toBe('ok');
    expect(await friends(w.olive, w.newt)).toBe(true);
    expect(await db.admin.rows('select used_by from private.invitations where used_by = $1', [w.newt.id])).toHaveLength(1);
    expect(await look(db.anon, code)).toEqual([]);
  });

  test('is refused with no code, a made-up one, or something that is no code at all', async () => {
    await refused(signUp(w.newt, null), 'invitation_needed');
    await refused(w.newt.run(`select complete_sign_up('newt', 'Newt', null, true, 'x', 'x')`), 'invitation_needed');
    for (const code of ['', 'x', '0'.repeat(40), 'f'.repeat(41), `${w.invitation} `, w.invitation.toUpperCase().replace(/[0-9]/g, 'A'), `' or true --`, '%']) {
      await refused(signUp(w.newt, code), 'invitation_not_valid');
    }
    expect(await db.admin.rows('select 1 from profiles where id = $1', [w.newt.id])).toEqual([]);
  });

  test('is refused with what is kept in the database instead of the code', async () => {
    const { id } = await make(w.olive);
    const hash = await db.admin.value('select code_hash from private.invitations where id = $1', [id]);
    await refused(signUp(w.newt, hash), 'invitation_not_valid');
    await refused(signUp(w.newt, hash.slice(0, 40)), 'invitation_not_valid');
  });

  test('is refused with one that has been used', async () => {
    const { code } = await make(w.olive);
    const other = await signedIn(7);
    expect(await signUp(other, code, 'first_one')).toBe('ok');
    await refused(signUp(w.newt, code), 'invitation_not_valid');
    expect(await friends(w.olive, w.newt)).toBe(false);
  });

  test('is refused after 14 days, and not a day before', async () => {
    const { id, code } = await make(w.olive);
    await age(id, 13);
    expect(await look(db.anon, code)).toHaveLength(1);
    await age(id, 1);
    expect(await look(db.anon, code)).toEqual([]);
    await refused(signUp(w.newt, code), 'invitation_not_valid');
  });

  test('is refused with one that was withdrawn', async () => {
    const { id, code } = await make(w.olive);
    await refused(w.fern.run('select withdraw_invitation($1)', [id]), 'invitation_not_found');
    await w.olive.run('select withdraw_invitation($1)', [id]);
    await refused(signUp(w.newt, code), 'invitation_not_valid');
    expect(await look(db.anon, code)).toEqual([]);
    await refused(w.olive.run('select withdraw_invitation($1)', [id]), 'invitation_not_found');
  });

  test('two people using the same one: one gets in', async () => {
    const { code } = await make(w.olive);
    const other = await signedIn(7);
    const answers = await Promise.allSettled([signUp(w.newt, code, 'one_of_two'), signUp(other, code, 'two_of_two')]);
    expect(answers.map((a) => a.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(await db.admin.rows(`select 1 from profiles where username in ('one_of_two', 'two_of_two')`)).toHaveLength(1);
    // This database has one connection, so they queued. On a real one it is the lock that makes them.
    const source = await db.admin.value(`select prosrc from pg_proc where proname = 'open_invitation'`);
    expect(source).toMatch(/used_at is null and i\.expires_at > now\(\)\s+for update/);
    for (const name of ['complete_sign_up', 'accept_invitation']) {
      expect(await db.admin.value('select prosrc from pg_proc where proname = $1 and prosecdef', [name])).toContain(', true)');
    }
  });

  test('a username that is taken, or a detail that is wrong, does not spend it', async () => {
    const { code } = await make(w.olive);
    expect(await signUp(w.newt, code, 'olive')).toBe('username_unavailable');
    await refused(w.newt.run(`select complete_sign_up('newt', '', null, true, 'x', 'x', $1)`, [code]), /check constraint/);
    await refused(w.newt.run(`select complete_sign_up('newt', 'Newt', null, false, 'x', 'x', $1)`, [code]), 'age_not_confirmed');
    expect(await friends(w.olive, w.newt)).toBe(false);
    expect(await signUp(w.newt, code)).toBe('ok');
  });

  test('somebody who has an account cannot make a second with one', async () => {
    const { code } = await make(w.olive);
    await refused(signUp(w.sid, code), 'already_signed_up');
    expect(await look(db.anon, code)).toHaveLength(1);
  });

  test('is refused once whoever made it has deleted their account', async () => {
    const { code } = await make(w.olive);
    await w.olive.run(`select delete_my_account('olive')`);
    await refused(signUp(w.newt, code), 'invitation_not_valid');
  });
});

describe('signed in with Google, and no account', () => {
  test('reads nothing and does nothing', async () => {
    const tables = await db.admin.rows(`select c.oid::regclass::text as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname in ('public', 'private') and c.relkind in ('r', 'p', 'v')`);
    expect(tables.length).toBeGreaterThan(20);
    for (const { name } of tables) {
      const seen = await w.newt.rows(`select 1 from ${name}`).then((rows) => rows.length, () => 0);
      expect([name, seen]).toEqual([name, 0]);
    }
    await refused(w.newt.run('select * from make_invitation()'), 'not_signed_in');
    await refused(w.newt.run('select withdraw_invitation($1)', [NOBODY]), 'not_signed_in');
    await refused(accept(w.newt, w.invitation), 'not_signed_in');
    await refused(w.newt.run('select export_my_data()'), 'not_signed_in');
    expect(await w.newt.rows('select * from my_invitations()')).toEqual([]);
  });

  test('is asked for a finished account by every table there is', async () => {
    // Fails when a new table is made without the line that 0017 gives the others.
    expect(await db.admin.rows(`select c.relname from pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p') and not exists (
        select 1 from pg_policy p where p.polrelid = c.oid and p.polname = 'members_only' and not p.polpermissive)`)).toEqual([]);
  });

  test('cannot ask which usernames are taken without an invitation, and can with one', async () => {
    for (const code of [null, '0'.repeat(40)]) {
      await refused(w.newt.run(`select username_available('olive', $1)`, [code]), 'invitation_needed');
    }
    expect(await w.newt.value(`select username_available('olive', $1)`, [w.invitation])).toBe(false);
    expect(await w.newt.value(`select username_available('newt', $1)`, [w.invitation])).toBe(true);
    expect(await w.olive.value(`select username_available('nobody_yet')`)).toBe(true);
  });
});

describe('opening the link', () => {
  test('says who by name and nothing else, signed in or not', async () => {
    const { code } = await make(w.olive);
    const { code: toGroup } = await make(w.olive, w.group);
    expect(await look(db.anon, code)).toEqual([{ invited_by: 'Olive', to_group: false, yours: false }]);
    expect(await look(db.anon, toGroup)).toEqual([{ invited_by: 'Olive', to_group: true, yours: false }]);
    expect(await look(w.sid, code)).toEqual([{ invited_by: 'Olive', to_group: false, yours: false }]);
    expect(await look(w.olive, code)).toEqual([{ invited_by: 'Olive', to_group: false, yours: true }]);
    expect(await look(db.anon, w.invitation)).toEqual([{ invited_by: null, to_group: false, yours: false }]);
  });

  test('says nothing about a code that is not good, whatever is wrong with it', async () => {
    for (const code of [null, '', '0'.repeat(40), '%', 'olive']) expect(await look(db.anon, code)).toEqual([]);
  });

  test('says nothing to somebody the inviter has blocked, or who has blocked them', async () => {
    const { code } = await make(w.olive);
    const { code: fromBlake } = await make(w.blake);
    expect(await look(w.blake, code)).toEqual([]);
    expect(await look(w.olive, fromBlake)).toEqual([]);
  });

  test('a visitor can use nothing else of it', async () => {
    const { id, code } = await make(w.olive);
    for (const sql of [
      'select * from make_invitation()', 'select * from my_invitations()', `select withdraw_invitation('${id}')`,
      `select * from accept_invitation('${code}')`, `select username_available('olive', '${code}')`,
      `select complete_sign_up('a_b', 'A', null, true, 'x', 'x', '${code}')`, 'select * from private.invitations',
      'select private.make_founder_invitation()', `select private.open_invitation('${code}', false)`, 'select private.new_code()',
    ]) await refused(db.anon.run(sql), /permission denied/);
  });
});

describe('making them', () => {
  test('the code is long, different each time, and kept only as a hash', async () => {
    const codes = new Set<string>();
    for (let n = 0; n < 10; n += 1) codes.add((await make(w.olive)).code);
    expect(codes.size).toBe(10);
    for (const code of codes) expect(code).toMatch(/^[0-9a-f]{40}$/);
    const kept = JSON.stringify(await db.admin.rows('select * from private.invitations'));
    for (const code of codes) expect(kept).not.toContain(`"${code}"`);
    const exported = JSON.stringify(await w.olive.value('select export_my_data()'));
    for (const code of codes) expect(exported).not.toContain(code);
  });

  test('ten open at once: another when one is used, withdrawn or has run out', async () => {
    const made: Row[] = [];
    for (let n = 0; n < 10; n += 1) made.push(await make(w.olive));
    expect(await w.olive.rows('select * from my_invitations()')).toHaveLength(10);
    await refused(make(w.olive), 'too_many_invitations');
    await w.olive.run('select withdraw_invitation($1)', [made[0]!.id]);
    await make(w.olive);
    await refused(make(w.olive), 'too_many_invitations');
    await signUp(w.newt, made[1]!.code);
    await make(w.olive);
    await age(made[2]!.id, 14);
    await make(w.olive);
    await refused(make(w.olive), 'too_many_invitations');
    await make(w.sid);
  });

  test('30 in a day, however many are withdrawn', async () => {
    for (let n = 0; n < 30; n += 1) await w.olive.run('select withdraw_invitation($1)', [(await make(w.olive)).id]);
    await refused(make(w.olive), 'too_many_requests');
  });

  test('each person sees their own', async () => {
    const { id } = await make(w.olive, w.group);
    expect(await w.olive.rows('select id, group_id, group_name from my_invitations()')).toEqual([{ id, group_id: w.group, group_name: 'Sunday walkers' }]);
    expect(await w.fern.rows('select * from my_invitations()')).toEqual([]);
    for (const who of [w.olive, w.fern]) await refused(who.run('select * from private.invitations'), /permission denied/);
  });

  test('the founder’s can be made by nobody the app acts for, and only one is good at a time', async () => {
    for (const who of [w.olive, w.newt, db.anon, db.service]) {
      await refused(who.run('select private.make_founder_invitation()'), /permission denied/);
    }
    const first = await foundersCode(db);
    const second = await foundersCode(db);
    await refused(signUp(w.newt, first), 'invitation_not_valid');
    expect(await signUp(w.newt, second)).toBe('ok');
    expect(await db.admin.rows('select 1 from friendships where $1 in (requester_id, addressee_id)', [w.newt.id])).toEqual([]);
  });
});

describe('into a group', () => {
  const askedInto = (who: Actor) => who.rows(`select id from my_groups() where my_role = 'invited'`);

  test('puts the group’s invitation in front of them, and does not put them in it', async () => {
    const { code } = await make(w.olive, w.group);
    await signUp(w.newt, code);
    expect(await askedInto(w.newt)).toEqual([{ id: w.group }]);
    expect(await w.newt.rows('select 1 from group_members where group_id = $1', [w.group])).toEqual([]);
    await w.newt.run('select accept_group_invite($1)', [w.group]);
    expect(await w.newt.rows('select user_id from group_members where group_id = $1', [w.group])).not.toEqual([]);
  });

  test('only from somebody who is in it, when it is made and when it is used', async () => {
    await refused(make(w.sid, w.group), 'group_not_found');
    await refused(make(w.sid, NOBODY), 'group_not_found');
    const { code } = await make(w.gemma, w.group);
    await w.gemma.run('select leave_group($1)', [w.group]);
    expect(await look(db.anon, code)).toEqual([{ invited_by: 'Gemma', to_group: false, yours: false }]);
    await signUp(w.newt, code);
    expect(await friends(w.gemma, w.newt)).toBe(true);
    expect(await askedInto(w.newt)).toEqual([]);
  });

  test('still makes them friends when the group has gone', async () => {
    const { code } = await make(w.gemma, w.group);
    await db.admin.run('delete from groups where id = $1', [w.group]);
    await signUp(w.newt, code);
    expect(await friends(w.gemma, w.newt)).toBe(true);
  });
});

describe('with an account already', () => {
  test('makes the two friends, whatever was said before', async () => {
    await w.olive.run('select send_friend_request($1)', [w.sid.id]);
    const { code } = await make(w.olive);
    expect(await accept(w.sid, code)).toEqual({ friend_id: w.olive.id, group_id: null });
    expect(await friends(w.olive, w.sid)).toBe(true);
    await refused(accept(w.gemma, code), 'invitation_not_valid');
  });

  test('is not spent by a friend, or by whoever made it', async () => {
    const { code } = await make(w.olive);
    expect(await accept(w.fern, code)).toEqual({ friend_id: w.olive.id, group_id: null });
    await refused(accept(w.olive, code), 'own_invitation');
    expect(await signUp(w.newt, code)).toBe('ok');
  });

  test('asks a friend into the group', async () => {
    const { code } = await make(w.olive, w.group);
    expect(await accept(w.fern, code)).toEqual({ friend_id: w.olive.id, group_id: w.group });
    expect(await w.fern.rows(`select id from my_groups() where my_role = 'invited'`)).toEqual([{ id: w.group }]);
  });

  test('is no way round a block, in either direction', async () => {
    const { code } = await make(w.olive, w.group);
    await refused(accept(w.blake, code), 'invitation_not_valid');
    const { code: fromBlake } = await make(w.blake);
    await refused(accept(w.olive, fromBlake), 'invitation_not_valid');
    expect(await friends(w.olive, w.blake)).toBe(false);
    expect(await db.admin.rows('select 1 from group_invites where invitee_id = $1', [w.blake.id])).toEqual([]);
    expect(await look(db.anon, code)).toHaveLength(1);
  });

  test('a founder’s is no use to them', async () => {
    await refused(accept(w.sid, w.invitation), 'invitation_not_valid');
  });

  test('works between two people whose friendship ended', async () => {
    await befriend(w.sid, w.gemma);
    await w.sid.run('delete from friendships where requester_id = $1', [w.sid.id]);
    await accept(w.gemma, (await make(w.sid)).code);
    expect(await friends(w.sid, w.gemma)).toBe(true);
  });
});

describe('the hook before a sign-in is kept', () => {
  const ask = async () => {
    await db.pg.exec('set role supabase_auth_admin');
    try {
      return (await db.pg.query<Row>(`select private.only_invited('{"user":{"email":"a@example.test"}}'::jsonb) as answer`)).rows[0]!.answer;
    } finally {
      await db.pg.exec('reset role');
    }
  };
  const no = { error: { http_code: 403, message: 'invitation_needed' } };

  test('lets somebody through only while a good invitation is on its way to Google', async () => {
    const { id, code } = await make(w.olive);
    expect(await ask()).toEqual(no);
    expect(await db.anon.value('select begin_sign_up($1)', ['0'.repeat(40)])).toBe(false);
    expect(await ask()).toEqual(no);
    expect(await db.anon.value('select begin_sign_up($1)', [code])).toBe(true);
    expect(await ask()).toEqual({});
    await db.admin.run(`update private.invitations set begun_at = now() - interval '16 minutes' where id = $1`, [id]);
    expect(await ask()).toEqual(no);
  });

  test('is for the sign-in system alone', async () => {
    for (const who of [w.olive, w.newt, db.anon]) await refused(who.run(`select private.only_invited('{}')`), /permission denied/);
  });
});

test('the export has the invitations and what Google passed on, and no name of who came by them', async () => {
  await db.admin.run(`update auth.users set raw_user_meta_data = '{"full_name":"Olive O"}' where id = $1`, [w.olive.id]);
  const { code } = await make(w.olive, w.group);
  await signUp(w.newt, code);
  const data = await w.olive.value('select export_my_data()');
  expect(data.passed_on_by_google).toEqual({ full_name: 'Olive O' });
  expect(data.invitations_i_made).toMatchObject([{ for_group: 'Sunday walkers' }]);
  expect(data.notes).toBeDefined();
  expect(JSON.stringify(data.invitations_i_made)).not.toContain(w.newt.id);
  expect((await w.newt.value('select export_my_data()')).invitation_i_used.used_at).toBeTruthy();
});

test('retention clears them 30 days after they were used or ran out', async () => {
  const open = await make(w.olive);
  const old = await make(w.olive);
  await age(old.id, 45);
  await db.pg.exec('set role migrator; select private.run_retention(); reset role');
  const left = (await db.admin.rows('select id from private.invitations where inviter_id = $1', [w.olive.id])).map((row) => row.id);
  expect(left).toEqual([open.id]);
});
