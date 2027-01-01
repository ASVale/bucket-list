/**
 * Rules about the shape of the database itself. These fail when a future
 * migration forgets something, whoever writes it.
 */
import { INTERESTS } from '../../src/core/social/interests';
import { startDatabase, type TestDatabase } from './harness';

let db: TestDatabase;
beforeAll(async () => {
  db = await startDatabase();
}, 60000);
afterAll(() => db.close());

const names = async (sql: string) => (await db.admin.rows(sql)).map((row) => Object.values(row).join(' '));

test('every table has row-level security switched on', async () => {
  expect(
    await names(`select n.nspname, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname in ('public', 'private') and c.relkind in ('r', 'p') and not c.relrowsecurity`),
  ).toEqual([]);
});

test('every table has at least one policy', async () => {
  expect(
    await names(`select n.nspname, c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname in ('public', 'private') and c.relkind in ('r', 'p')
        and not exists (select 1 from pg_policy p where p.polrelid = c.oid)`),
  ).toEqual([]);
});

test('the two checks above do notice a forgotten table', async () => {
  await db.admin.run('create table public.forgotten (id int)');
  expect(
    await names(`select c.relname from pg_class c where c.relname = 'forgotten' and not c.relrowsecurity
      and not exists (select 1 from pg_policy p where p.polrelid = c.oid)`),
  ).toEqual(['forgotten']);
  await db.admin.run('drop table public.forgotten');
});

test('every policy names the signed-in role, and nothing is open to all', async () => {
  expect(
    await names(`select tablename, policyname from pg_policies
      where schemaname in ('public', 'private') and roles <> '{authenticated}'`),
  ).toEqual([]);
  expect(await names(`select tablename from pg_policies where qual = 'true' or with_check = 'true'`)).toEqual([]);
});

test('a visitor who is not signed in has no permission on any table, nor any function but the two for opening an invitation', async () => {
  expect(
    await names(`select c.oid::regclass, p from pg_class c join pg_namespace n on n.oid = c.relnamespace,
      unnest(array['select','insert','update','delete','truncate','references','trigger']) p
      where n.nspname in ('public', 'private') and c.relkind in ('r', 'p', 'v')
        and has_table_privilege('anon', c.oid, p)`),
  ).toEqual([]);
  expect(
    await names(`select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'execute') order by n.nspname, p.proname`),
  ).toEqual([
    'private.begin_sign_up(text)', 'private.look_at_invitation(text)', 'begin_sign_up(text)', 'look_at_invitation(text)',
  ]);
});

test('tables created later start with no access for the app', async () => {
  await db.pg.exec('set role migrator; create table public.later (id int); create function public.later_fn() returns int language sql as $$ select 1 $$; reset role');
  expect(
    await db.admin.value(`select has_table_privilege('authenticated', 'public.later', 'select')
      or has_table_privilege('anon', 'public.later', 'select')
      or has_function_privilege('authenticated', 'public.later_fn()', 'execute')
      or has_function_privilege('anon', 'public.later_fn()', 'execute')`),
  ).toBe(false);
  await db.admin.run('drop table public.later');
  await db.admin.run('drop function public.later_fn()');
});

test('signed-in people can never empty a table or attach triggers', async () => {
  expect(
    await names(`select c.relname, p from pg_class c join pg_namespace n on n.oid = c.relnamespace,
      unnest(array['truncate','references','trigger']) p
      where n.nspname in ('public', 'private') and c.relkind = 'r'
        and has_table_privilege('authenticated', c.oid, p)`),
  ).toEqual([]);
});

test('the columns that say who, whose and how many cannot be written by the app', async () => {
  expect(
    await names(`select table_name, column_name, privilege_type from information_schema.column_privileges
      where grantee = 'authenticated' and table_schema = 'public' and privilege_type in ('INSERT', 'UPDATE')
        and column_name in ('user_id', 'owner_id', 'group_id', 'author_id', 'added_by', 'done_by', 'reporter_id',
          'requester_id', 'addressee_id', 'actor_id', 'blocker_id', 'blocked_id', 'invited_by', 'invitee_id',
          'status', 'username', 'scope', 'is_official', 'published_at', 'hidden_at', 'evidence',
          'age_confirmed', 'age_confirmed_at', 'created_at', 'source_name', 'licence', 'origin_id')
      order by 1, 2, 3`),
    // entries.status is to do / done, which is the whole point of the app.
  ).toEqual(['entries status INSERT', 'entries status UPDATE']);
});

test('functions with extra powers are out of reach of the API and pinned', async () => {
  // None in the exposed schema.
  expect(
    await names(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosecdef`),
  ).toEqual([]);
  // Every function fixes its search_path, so names cannot be hijacked.
  expect(
    await names(`select n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private')
        and not coalesce(p.proconfig, '{}') @> array['search_path=""']`),
  ).toEqual([]);
  // None builds SQL out of text.
  expect(
    await names(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname in ('public', 'private') and p.prosrc ~* '\\mexecute\\M'`),
  ).toEqual([]);
});

test('internal helpers that take a user id cannot be called by signed-in people', async () => {
  expect(
    await names(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'private' and has_function_privilege('authenticated', p.oid, 'execute')
        and p.proname in ('rate_limit', 'rate_check', 'is_username_free', 'hand_over_group', 'is_blocked_between', 'insert_items', 'copy_items',
          'copy_as_personal', 'run_retention', 'require_user', 'open_invitation', 'use_invitation', 'asks_into_group',
          'make_founder_invitation', 'only_invited', 'hash_code', 'new_code', 'keep_from_thing', 'sync_said')`),
  ).toEqual([]);
});

test('every foreign key has an index, so deleting an account stays quick', async () => {
  expect(
    await names(`select c.conrelid::regclass, a.attname from pg_constraint c
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
      where c.contype = 'f' and c.connamespace in ('public'::regnamespace, 'private'::regnamespace)
        and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1]
          and i.indpred is null)`),
  ).toEqual([]);
});

test('no total of saves or comments is offered to the app, except to a list’s author', async () => {
  const pattern = 'count|total|popular|likes|views';
  expect(
    await names(`select table_name, column_name from information_schema.columns
      where table_schema in ('public', 'private') and column_name ~ '${pattern}'`),
  ).toEqual([]);
  expect(await names(`select viewname from pg_views where schemaname in ('public', 'private')
    union all select matviewname from pg_matviews where schemaname in ('public', 'private')`)).toEqual([]);
  // my_groups: how many people are in a group you are in, or invited to.
  expect(
    await names(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and pg_get_function_result(p.oid) ~ '${pattern}' order by 1`),
  ).toEqual(['my_groups', 'my_published_lists']);
});

test('no email address is stored outside the sign-in system', async () => {
  expect(
    await names(`select table_name, column_name from information_schema.columns
      where table_schema in ('public', 'private') and column_name ~ 'email|phone|birth|real_name|ip_address'`),
  ).toEqual([]);
});

test('the interests are the same as the app’s', async () => {
  expect(await db.admin.rows('select id, label as name from interests order by sort_order')).toEqual(INTERESTS);
});
