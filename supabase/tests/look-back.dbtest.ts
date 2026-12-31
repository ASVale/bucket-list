/** Each person's own say in which lists they look back on. */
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

const choose = (who: Actor, list: string, on: boolean) =>
  who.run(
    `insert into look_back_choices (tracker_id, look_back) values ($1, $2)
     on conflict (user_id, tracker_id) do update set look_back = excluded.look_back`,
    [list, on],
  );
const chosen = (who: Actor) => who.rows('select tracker_id, look_back from look_back_choices order by tracker_id');

test('is each person’s own on a list a group shares', async () => {
  await choose(w.olive, w.lists.group, false);
  await choose(w.gemma, w.lists.group, true);
  await choose(w.gemma, w.lists.group, false);
  await choose(w.gemma, w.lists.group, true);
  expect(await chosen(w.olive)).toEqual([{ tracker_id: w.lists.group, look_back: false }]);
  expect(await chosen(w.gemma)).toEqual([{ tracker_id: w.lists.group, look_back: true }]);
  expect((await w.olive.run('delete from look_back_choices')).count).toBe(1);
  expect(await chosen(w.gemma)).toHaveLength(1);
});

test('is nobody else’s to read, change or make, however the list is shared', async () => {
  for (const list of [w.lists.private, w.lists.friends, w.lists.public]) {
    await choose(w.olive, list, true);
    for (const who of [w.fern, w.sid, w.blake, w.newt]) {
      await refused(choose(who, list, false));
      expect(await who.rows('select 1 from look_back_choices where tracker_id = $1', [list])).toEqual([]);
      expect((await who.run('update look_back_choices set look_back = false where tracker_id = $1', [list])).count).toBe(0);
      expect((await who.run('delete from look_back_choices where tracker_id = $1', [list])).count).toBe(0);
      await refused(who.run('insert into look_back_choices (user_id, tracker_id, look_back) values ($1, $2, false)', [w.olive.id, list]));
    }
  }
  expect((await chosen(w.olive)).every((row) => row.look_back)).toBe(true);
  await refused(db.anon.rows('select 1 from look_back_choices'));
});

test('is in the export, and goes with the list and with the account', async () => {
  await choose(w.olive, w.lists.private, true);
  await choose(w.olive, w.lists.group, false);
  await choose(w.gemma, w.lists.group, true);
  const data = await w.olive.value('select export_my_data()');
  expect(data.lists_i_chose_to_look_back_on_or_not).toHaveLength(2);
  expect(JSON.stringify(data.lists_i_chose_to_look_back_on_or_not)).not.toContain(w.olive.id);
  await w.olive.run('delete from trackers where id = $1', [w.lists.private]);
  expect(await chosen(w.olive)).toHaveLength(1);
  await db.admin.run('delete from auth.users where id = $1', [w.gemma.id]);
  expect(await db.admin.rows('select 1 from look_back_choices where user_id = $1', [w.gemma.id])).toEqual([]);
});
