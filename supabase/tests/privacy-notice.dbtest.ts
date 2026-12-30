/** Recording that a changed privacy notice has been seen. */
import { isEarlierVersion } from '../../src/core/social/legal';
import { addPerson, NOBODY, refused, startDatabase, uuid, type Actor, type TestDatabase } from './harness';

let db: TestDatabase;
let olive: Actor;
let sid: Actor;
beforeAll(async () => {
  db = await startDatabase();
}, 60000);
beforeEach(async () => {
  await db.reset();
  olive = await addPerson(db, 1, 'olive');
  sid = await addPerson(db, 2, 'sid');
  // Long ago, so that a new time can be told from the first.
  await db.admin.run(`update account_private set privacy_version = 'draft2-2026-12-29'`);
  await db.admin.run(`update account_private set privacy_accepted_at = '2026-01-01', terms_accepted_at = '2026-01-01'`);
});
afterAll(() => db.close());

const see = (who: Actor, version: string | null) => who.run('select acknowledge_privacy_notice($1)', [version]);
const rowOf = async (who: Actor) =>
  (await db.admin.rows('select to_jsonb(a) as row from account_private a where user_id = $1', [who.id]))[0]!.row as Record<string, unknown>;

test('records the version and the time, in the person’s own row and nothing else', async () => {
  const [before, other] = [await rowOf(olive), await rowOf(sid)];
  await see(olive, 'v1-2027-02-01');
  const after = await rowOf(olive);
  const changed = Object.keys(after).filter((key) => JSON.stringify(after[key]) !== JSON.stringify(before[key]));
  expect(changed.sort()).toEqual(['privacy_accepted_at', 'privacy_version', 'updated_at']);
  expect(after.privacy_version).toBe('v1-2027-02-01');
  expect(Date.now() - Date.parse(after.privacy_accepted_at as string)).toBeLessThan(60_000);
  expect(await rowOf(sid)).toEqual(other);
  expect(((await olive.value('select export_my_data()')) as any).private_settings.privacy_version).toBe('v1-2027-02-01');
});

test('keeps the first time when the same one is seen again', async () => {
  const { privacy_accepted_at: first } = await rowOf(olive);
  await see(olive, 'draft2-2026-12-29');
  expect((await rowOf(olive)).privacy_accepted_at).toBe(first);
});

test.each([
  ['draft-2026-12-29', 'draft2-2026-12-29'],
  ['draft9-2026-12-29', 'draft10-2026-12-29'],
  ['draft3-2026-12-28', 'draft2-2026-12-29'],
  ['v9-2026-12-31', 'v1-2027-01-01'],
])('never goes back to %s from %s, as in the app', async (earlier, later) => {
  expect([isEarlierVersion(earlier, later), isEarlierVersion(later, earlier)]).toEqual([true, false]);
  await db.admin.run(`update account_private set privacy_version = 'x'`);
  await see(olive, earlier);
  await see(olive, later);
  await see(olive, earlier);
  expect((await rowOf(olive)).privacy_version).toBe(later);
});

test('takes a version whose order cannot be told', async () => {
  await see(olive, 'final');
  expect((await rowOf(olive)).privacy_version).toBe('final');
});

test.each([null, '', ' ', 'a'.repeat(41), 'v1 2027', 'v1\n', '<b>', 'v1‮', '-v1'])('refuses the version %j', async (version) => {
  const before = await rowOf(olive);
  await refused(see(olive, version), 'invalid_version');
  expect(await rowOf(olive)).toEqual(before);
});

test('needs a finished account', async () => {
  await refused(see(db.anon, 'v1-2027-02-01'));
  await refused(see(db.user(NOBODY), 'v1-2027-02-01'), 'not_signed_in');
  const newt = db.user(uuid(6));
  await db.admin.run(`insert into auth.users (id, email, email_confirmed_at) values ($1, 'newt@example.test', now())`, [newt.id]);
  await refused(see(newt, 'v1-2027-02-01'), 'not_signed_in');
});

test('going round the function gains nothing', async () => {
  const other = await rowOf(sid);
  // Everybody's rows are asked for; only their own is reached.
  expect((await olive.run(`update account_private set privacy_version = 'v1-2027-02-01'`)).count).toBe(1);
  expect((await olive.run(`update account_private set privacy_version = 'v1-2027-02-01' where user_id = $1`, [sid.id])).count).toBe(0);
  expect(await rowOf(sid)).toEqual(other);
  await refused(olive.run(`update account_private set privacy_version = 'v1 2027'`), 'invalid_version');
  await refused(olive.run(`update account_private set privacy_accepted_at = '2020-01-01'`));
  await refused(olive.run(`update account_private set terms_version = 'other'`));
});

test('the function has no special powers', async () => {
  expect(
    await db.admin.rows(`select proname from pg_proc where prosecdef and proname in ('acknowledge_privacy_notice', 'privacy_notice_guard')`),
  ).toEqual([]);
});
