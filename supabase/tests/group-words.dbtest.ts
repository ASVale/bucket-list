/** What the people in a group see of each other's ratings and notes, and all the ways of seeing more. */
import { addPerson, buildWorld, refused, startDatabase, type Actor, type TestDatabase, type World } from './harness';

let db: TestDatabase;
let w: World;
/** The group's list, made from Olive's. */
let shared: string;
/** Olive's own, which is for her groups, and Gemma's own. */
let olives: string;
let gemmas: string;

beforeAll(async () => {
  db = await startDatabase();
}, 60000);
beforeEach(async () => {
  w = await buildWorld(db);
  olives = w.lists.private;
  await show(w.olive, olives, 'groups');
  shared = await w.olive.value('select share_list_with_group($1, $2)', [olives, w.group]);
  gemmas = await w.gemma.value('select keep_personal_copy($1)', [shared]);
}, 30000);
afterAll(() => db.close());

const show = (who: Actor, list: string, visibility: string) =>
  who.run('update trackers set visibility = $2 where id = $1', [list, visibility]);
const tick = (who: Actor, list: string, item: string) =>
  who.run(`insert into entries (tracker_id, item_id, status) values ($1, $2, 'done')
    on conflict (tracker_id, item_id) do update set status = 'done'`, [list, item]);
const note = (who: Actor, list: string, item: string, body: string, marks: { held?: string; copied?: boolean } = {}) =>
  who.run(`insert into entry_notes (tracker_id, item_id, body, held, copied) values ($1, $2, $3, $4, $5)
    on conflict (tracker_id, item_id, author_id) do update set body = excluded.body, held = excluded.held, copied = excluded.copied`,
  [list, item, body, marks.held ?? null, marks.copied ?? false]);
const rateForGroup = (who: Actor, item: string, sentiment: string, position = 0, copied = false) =>
  who.run('insert into group_ratings (tracker_id, item_id, sentiment, rating_position, copied) values ($1, $2, $3, $4, $5)',
    [shared, item, sentiment, position, copied]);
/** What `who` sees on the group's list, as "name item note sentiment score". */
const seen = async (who: Actor, list = shared): Promise<string[]> => {
  const names = new Map([w.olive, w.gemma, w.sid, w.fern].map((one, index) => [one.id, ['olive', 'gemma', 'sid', 'fern'][index]]));
  const rows = await who.rows('select * from group_words($1)', [list]);
  return rows.map((row) => [names.get(row.user_id) ?? 'somebody', row.item_id, row.note, row.sentiment, row.score && Number(row.score)].map((one) => one ?? '-').join(' ')).sort();
};

describe('what the group sees', () => {
  test('a rating and a note on its own list, and on a list that is linked to it', async () => {
    expect(await seen(w.gemma)).toEqual(['olive one OLIVE-NOTE-private loved 10']);
    await tick(w.olive, shared, 'two');
    await note(w.gemma, shared, 'two', 'By the window');
    await rateForGroup(w.gemma, 'two', 'liked');
    expect(await seen(w.olive)).toEqual(['gemma two By the window liked 7', 'olive one OLIVE-NOTE-private loved 10']);
  });

  test('what was written on the group’s list comes before what is on their own', async () => {
    await note(w.olive, shared, 'one', 'For you all');
    expect(await seen(w.gemma)).toEqual(['olive one For you all loved 10']);
  });

  test('a score is read off the whole band of the list it was given on', async () => {
    for (const item of ['one', 'two', 'three']) await tick(w.olive, shared, item);
    for (const [place, item] of ['two', 'one', 'three'].entries()) await rateForGroup(w.gemma, item, 'loved', place, item === 'two');
    expect(await seen(w.olive)).toEqual(['gemma one - loved 9', 'gemma three - loved 8', 'olive one OLIVE-NOTE-private loved 10']);
  });

  test('no rating of something that is no longer done, and nothing that is not on its list', async () => {
    await tick(w.gemma, shared, 'two');
    await rateForGroup(w.gemma, 'two', 'loved');
    await w.olive.run(`update entries set status = 'todo' where tracker_id = $1 and item_id = 'two'`, [shared]);
    await w.olive.run(`insert into items (collection_id, id, title) select collection_id, 'mine-only', 'Mine only' from trackers where id = $1`, [olives]);
    await note(w.olive, olives, 'mine-only', 'Not on yours');
    expect(await seen(w.gemma)).toEqual(['olive one OLIVE-NOTE-private loved 10']);
  });

  test('never a note from a list that friends or anybody can open, to those who open it', async () => {
    for (const list of [w.lists.friends, w.lists.public]) {
      expect(await w.fern.rows('select * from entry_notes where tracker_id = $1', [list])).toEqual([]);
      expect(await seen(w.fern, list)).toEqual([]);
    }
  });
});

describe('who sees nothing', () => {
  const NOTHING = async (who: Actor) => {
    expect(await seen(who)).toEqual([]);
    expect(await who.rows('select * from group_done_themselves($1)', [shared])).toEqual([]);
    expect(await who.rows('select 1 from entry_notes where author_id <> $1', [who.id])).toEqual([]);
    expect(await who.rows('select 1 from group_ratings where user_id <> $1', [who.id])).toEqual([]);
  };

  test('somebody who is not in the group, a friend of theirs included', async () => {
    await NOTHING(w.sid);
    await NOTHING(w.fern);
    await w.olive.run('select invite_to_group($1, $2)', [w.group, w.fern.id]);
    await NOTHING(w.fern);
  });

  test('somebody who has left, and nobody sees what they had written any more', async () => {
    await note(w.gemma, shared, 'two', 'Gemma was here');
    expect(await seen(w.olive)).toContain('gemma two Gemma was here - -');
    await w.gemma.run('select leave_group($1)', [w.group]);
    await NOTHING(w.gemma);
    expect(await seen(w.olive)).toEqual(['olive one OLIVE-NOTE-private loved 10']);
    // It is still theirs, on their own list, and a copy there.
    expect(await w.gemma.rows('select body, copied from entry_notes')).toEqual([{ body: 'Gemma was here', copied: true }]);
  });

  test('either of two people, once one has blocked the other', async () => {
    await note(w.gemma, shared, 'two', 'Gemma was here');
    await w.gemma.run('select block_user($1)', [w.olive.id]);
    expect(await seen(w.olive)).toEqual(['olive one OLIVE-NOTE-private loved 10']);
    expect(await seen(w.gemma)).toEqual(['gemma two Gemma was here - -']);
  });

  test('a visitor, or somebody asking about a list that is no group’s', async () => {
    await refused(db.anon.run('select * from group_words($1)', [shared]));
    expect(await seen(w.gemma, olives)).toEqual([]);
    expect(await seen(w.olive, olives)).toEqual([]);
  });
});

describe('a private list', () => {
  test('tells the group nothing: no note, rating, tick or date', async () => {
    await show(w.olive, olives, 'private');
    expect(await seen(w.gemma)).toEqual([]);
    expect(await w.gemma.rows('select * from group_done_themselves($1)', [shared])).toEqual([]);
    // Nor its owner that it does.
    expect(await seen(w.olive)).toEqual([]);
    for (const table of ['trackers where id', 'entries where tracker_id', 'entry_notes where tracker_id', 'activity where tracker_id']) {
      expect(await w.gemma.rows(`select 1 from ${table} = $1`, [olives])).toEqual([]);
    }
  });

  test('is still ticked when the group does something', async () => {
    await show(w.olive, olives, 'private');
    await tick(w.gemma, shared, 'three');
    expect(await w.olive.rows(`select status, via_group from entries where tracker_id = $1 and item_id = 'three'`, [olives]))
      .toEqual([{ status: 'done', via_group: shared }]);
    expect(await w.gemma.rows('select * from group_done_themselves($1)', [shared])).toEqual([]);
  });

  test('made so later takes back what came from it, and nothing that was written for the group', async () => {
    await tick(w.gemma, shared, 'one');
    await tick(w.gemma, shared, 'two');
    await note(w.olive, shared, 'one', 'OLIVE-NOTE-private', { copied: true });
    await rateForGroup(w.olive, 'one', 'loved', 0, true);
    await note(w.olive, shared, 'two', 'Written here');
    await rateForGroup(w.olive, 'two', 'liked');
    expect(await seen(w.gemma)).toEqual(['olive one OLIVE-NOTE-private loved 10', 'olive two Written here liked 7']);
    await show(w.olive, olives, 'private');
    expect(await seen(w.gemma)).toEqual(['olive two Written here liked 7']);
    expect(await w.olive.rows('select item_id from entry_notes where tracker_id = $1', [shared])).toEqual([{ item_id: 'two' }]);
    expect(await w.olive.rows('select item_id from group_ratings where tracker_id = $1', [shared])).toEqual([{ item_id: 'two' }]);
    // The list itself is as it was.
    expect(await w.olive.rows('select body from entry_notes where tracker_id = $1', [olives])).toEqual([{ body: 'OLIVE-NOTE-private' }]);
  });

  test('opened to the group again, says what it did before, and links what was kept apart', async () => {
    await show(w.olive, olives, 'private');
    await show(w.olive, olives, 'groups');
    expect(await seen(w.gemma)).toEqual(['olive one OLIVE-NOTE-private loved 10']);
    await show(w.gemma, gemmas, 'private');
    await w.gemma.run('select link_group_list($1, null)', [shared]);
    await show(w.gemma, gemmas, 'groups');
    await tick(w.olive, shared, 'three');
    expect(await w.gemma.rows(`select 1 from entries where tracker_id = $1 and item_id = 'three' and status = 'done'`, [gemmas])).toHaveLength(1);
  });

  test('nobody can open somebody else’s, or make it theirs to read', async () => {
    await show(w.olive, olives, 'private');
    await show(w.gemma, olives, 'groups');
    await refused(w.gemma.run('select link_group_list($1, $2)', [shared, olives]), 'list_not_found');
    expect(await seen(w.gemma)).toEqual([]);
    expect(await db.admin.value('select visibility from trackers where id = $1', [olives])).toBe('private');
  });
});

describe('for my groups', () => {
  test('is how a list begins, and no friend can open it', async () => {
    const list = await w.olive.value(`select create_list('New', 'set', 'plain')`);
    expect(await w.olive.value('select visibility from trackers where id = $1', [list])).toBe('groups');
    expect(await w.fern.rows('select 1 from trackers where id in ($1, $2)', [list, olives])).toEqual([]);
    expect((await w.fern.rows('select id from shared_lists($1)', [w.olive.id])).map(({ id }) => id)).not.toContain(olives);
    expect(await w.fern.rows('select * from shared_progress($1)', [[olives]])).toEqual([]);
  });

  test('a list kept on leaving a group is private', async () => {
    const list = await w.gemma.value('select add_ready_made_to_group($1, $2)', [w.official, w.group]);
    await tick(w.gemma, list, 'ben');
    await w.gemma.run('select leave_group($1)', [w.group]);
    expect((await w.gemma.rows('select visibility from trackers where owner_id = $1 order by 1', [w.gemma.id])).map((row) => row.visibility))
      .toEqual(expect.arrayContaining(['groups', 'private']));
  });
});

describe('written before groups could see it', () => {
  beforeEach(async () => {
    await db.admin.run(`update entry_notes set held = 'unasked' where author_id = $1`, [w.olive.id]);
    await db.admin.run(`update entries set rating_held = 'unasked' where sentiment is not null and tracker_id = $1`, [olives]);
  });

  test('is shown to nobody until they are asked', async () => {
    expect(await seen(w.gemma)).toEqual([]);
    await w.gemma.run('select answer_older_words(true)');
    expect(await seen(w.gemma)).toEqual([]);
    await w.olive.run('select answer_older_words(true)');
    expect(await seen(w.gemma)).toEqual(['olive one OLIVE-NOTE-private loved 10']);
  });

  test.each([false, null])('%s keeps it, whatever is answered afterwards', async (answer) => {
    await w.olive.run('select answer_older_words($1)', [answer]);
    await w.olive.run('select answer_older_words(true)');
    expect(await seen(w.gemma)).toEqual([]);
    // What is written from now on is told.
    await note(w.olive, olives, 'two', 'New words');
    expect(await seen(w.gemma)).toEqual(['olive two New words - -']);
  });

  test('a yes is not for a list that is private, which nobody asked about', async () => {
    await w.olive.run(`update trackers set visibility = 'private' where id = $1`, [olives]);
    await w.olive.run('select answer_older_words(true)');
    await w.olive.run(`update trackers set visibility = 'groups' where id = $1`, [olives]);
    expect(await seen(w.gemma)).toEqual([]);
    await w.olive.run('select answer_older_words(true)');
    expect(await seen(w.gemma)).toHaveLength(1);
  });

  test('stays so when it goes from a group’s list to their own', async () => {
    await note(w.gemma, shared, 'two', 'Old words', { held: 'kept' });
    await w.gemma.run('select leave_group($1)', [w.group]);
    expect(await w.gemma.rows('select body, held, copied from entry_notes')).toEqual([{ body: 'Old words', held: 'kept', copied: true }]);
  });
});

test('what was written in one group is not told to another', async () => {
  const hal = await addPerson(db, 40, 'hal');
  const other = await w.gemma.value(`select create_group('Another')`);
  await db.admin.run('insert into group_members (group_id, user_id) values ($1, $2)', [other, hal.id]);
  const second = await w.gemma.value('select share_list_with_group($1, $2)', [gemmas, other]);
  await note(w.gemma, shared, 'two', 'About Olive');
  await note(w.gemma, gemmas, 'two', 'About Olive', { copied: true });
  expect(await seen(w.olive)).toContain('gemma two About Olive - -');
  expect(await seen(hal, second)).toEqual([]);
});

test('the marks cannot be made up, belong to a rating, and are in the copy of everything', async () => {
  await refused(note(w.olive, olives, 'one', 'x', { held: 'maybe' }), /check constraint/);
  await w.olive.run(`update entries set rating_held = 'kept' where tracker_id = $1 and item_id = 'one'`, [olives]);
  const about = async () => (await w.olive.rows(`select sentiment, rating_held from entries where tracker_id = $1 and item_id = 'one'`, [olives]))[0];
  expect(await about()).toEqual({ sentiment: 'loved', rating_held: 'kept' });
  await w.olive.run(`update entries set sentiment = null where tracker_id = $1 and item_id = 'one'`, [olives]);
  expect(await about()).toEqual({ sentiment: null, rating_held: null });
  await note(w.olive, olives, 'one', 'Kept back', { held: 'kept' });
  const { notes } = await w.olive.value('select export_my_data()');
  expect(notes).toContainEqual(expect.objectContaining({ body: 'Kept back', kept_from_groups: 'kept', copied: false }));
});
