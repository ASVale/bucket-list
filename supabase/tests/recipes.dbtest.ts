/** Recipes: their limits, who can read and change them, and everywhere they go. */
import { recipeDetails } from '../../src/data/sample/recipeDetails';
import { buildWorld, refused, startDatabase, type TestDatabase, type World } from './harness';

let db: TestDatabase;
let w: World;
beforeAll(async () => {
  db = await startDatabase();
}, 60000);
beforeEach(async () => {
  w = await buildWorld(db);
});
afterAll(() => db.close());

const soup = {
  kind: 'recipe', serves: 2, prepMinutes: 10, cookMinutes: 20,
  ingredients: [{ quantity: '2', name: 'onions' }, { name: 'salt' }], method: ['Chop.', 'Fry.'],
};
const sourced = { ...soup, source: 'RACHELS-MUM', sourceUrl: 'https://example.com/soup' };

const write = (list: string, details: unknown, who = w.olive) =>
  who.run(`update items set details = $2 where id = 'one' and collection_id = (select collection_id from trackers where id = $1)`, [
    list, details === null ? null : JSON.stringify(details),
  ]);
const read = async (list: string, who = db.admin) => {
  const collection = await db.admin.value('select collection_id from trackers where id = $1', [list]);
  return (await who.rows(`select details from items where collection_id = $1 and id = 'one'`, [collection]))[0]?.details;
};

test('a person writes, changes and takes off a recipe on their own list', async () => {
  await write(w.lists.private, sourced);
  expect(await read(w.lists.private, w.olive)).toEqual(sourced);
  await write(w.lists.private, null);
  expect(await read(w.lists.private, w.olive)).toBeNull();
  await w.olive.run(
    `insert into items (collection_id, id, title, details) select collection_id, 'new', 'New', $2 from trackers where id = $1`,
    [w.lists.private, JSON.stringify(soup)],
  );
});

test('it is read by whoever can read the list and changed only by its owner', async () => {
  for (const list of [w.lists.private, w.lists.friends]) await write(list, soup);
  expect(await read(w.lists.friends, w.fern)).toEqual(soup);
  expect(await read(w.lists.private, w.fern)).toBeUndefined();
  for (const who of [w.sid, w.blake]) {
    expect(await read(w.lists.friends, who)).toBeUndefined();
    expect(await read(w.lists.private, who)).toBeUndefined();
  }
  for (const who of [w.fern, w.sid, w.blake, w.gemma]) expect((await write(w.lists.friends, { ...soup, serves: 9 }, who)).count).toBe(0);
  expect(await read(w.lists.friends)).toEqual(soup);
  await refused(db.anon.run('select details from items'), /permission denied/);
});

test('every example recipe fits', async () => {
  for (const recipe of Object.values(recipeDetails)) await write(w.lists.private, recipe);
});

test('the limits are held', async () => {
  const full = {
    ...sourced, serves: 99, prepMinutes: 2880, source: 's'.repeat(200),
    ingredients: Array.from({ length: 40 }, () => ({ quantity: 'ŵ'.repeat(30), name: 'x'.repeat(120) })),
    method: Array.from({ length: 30 }, () => 'x'.repeat(500)),
  };
  await write(w.lists.private, full);
  expect(await read(w.lists.private)).toEqual(full);
  const { method: _method, ...noMethod } = soup;
  const wrong: Record<string, unknown> = {
    'another kind': { ...soup, kind: 'film' }, 'no kind': { ingredients: [], method: [] }, 'not an object': ['x'], text: 'soup',
    'an extra field': { ...soup, note: 'x' }, 'no method': noMethod, 'ingredients that are not a list': { ...soup, ingredients: {} },
    '41 ingredients': { ...soup, ingredients: Array.from({ length: 41 }, () => ({ name: 'x' })) },
    '31 steps': { ...soup, method: Array.from({ length: 31 }, () => 'x') },
    'a long name': { ...soup, ingredients: [{ name: 'x'.repeat(121) }] },
    'a long quantity': { ...soup, ingredients: [{ name: 'x', quantity: '1'.repeat(31) }] },
    'a blank name': { ...soup, ingredients: [{ name: '  ' }] }, 'no name': { ...soup, ingredients: [{ quantity: '2' }] },
    'an ingredient that is text': { ...soup, ingredients: ['eggs'] }, 'an ingredient with more': { ...soup, ingredients: [{ name: 'x', by: 'y' }] },
    'a long step': { ...soup, method: ['x'.repeat(501)] }, 'a step that is a number': { ...soup, method: [4] },
    'text turned round': { ...soup, method: ['abc\u202edef'] }, 'a line break': { ...soup, method: ['a\nb'] },
    'a long source': { ...soup, source: 'x'.repeat(201) }, 'no people': { ...soup, serves: 0 }, 'half a person': { ...soup, serves: 1.5 },
    'people in words': { ...soup, serves: '2' }, 'a week': { ...soup, cookMinutes: 10080 },
  };
  for (const [what, details] of Object.entries(wrong)) {
    await refused(write(w.lists.private, details), /check constraint/).catch(() => {
      throw new Error(`Let through: ${what}`);
    });
  }
});

test('only an ordinary https link is kept', async () => {
  await write(w.lists.private, { ...soup, sourceUrl: 'https://www.example.co.uk:8443/a?b=c#d' });
  for (const sourceUrl of [
    'http://example.com', 'javascript:alert(1)', 'https://me:secret@example.com', 'https://localhost/x', 'https://example.com/a b',
    'https://example.com/"x', `https://example.com/${'a'.repeat(300)}`, 'example.com', '',
  ]) {
    await refused(write(w.lists.private, { ...soup, sourceUrl }), /check constraint/);
  }
});

test('a new list can arrive with recipes, and a bad one is refused', async () => {
  const make = (details: unknown) =>
    w.olive.value(`select create_list(p_title => 'Suppers', p_kind => 'queue', p_form_id => 'chalkboard-menu', p_items => $1)`, [
      JSON.stringify([{ id: 'one', title: 'Soup', details }, { id: 'two', title: 'Toast' }]),
    ]);
  expect(await read(await make(sourced), w.olive)).toEqual(sourced);
  await refused(make({ ...soup, serves: -1 }), /check constraint/);
});

test('publishing leaves out where it came from, and a saved copy has the recipe', async () => {
  await write(w.lists.public, sourced);
  const community = await w.olive.value(`select publish_list($1)`, [w.lists.public]);
  const details = await w.sid.value(`select details from items where collection_id = $1 and id = 'one'`, [community]);
  expect(details).toEqual(soup);
  expect(await read(await w.sid.value('select save_community_list($1)', [community]), w.sid)).toEqual(soup);
  // The owner's own is as it was.
  expect(await read(w.lists.public, w.olive)).toEqual(sourced);

  await write(w.lists.public, { kind: 'recipe', ingredients: [], method: [], source: 'RACHELS-MUM' });
  await w.olive.value(`select publish_list($1)`, [w.lists.public]);
  expect(await w.sid.value(`select details from items where collection_id = $1 and id = 'one'`, [community])).toBeNull();

  await refused(write(w.lists.public, { ...soup, method: ['Look at https://example.com'] }), 'unsafe_text');
  await write(w.lists.private, { ...soup, method: ['Look at https://example.com'] });
  await refused(w.olive.value(`select publish_list($1)`, [w.lists.private]), 'unsafe_text');
});

test('a group gets the recipes of a list shared with it', async () => {
  await write(w.lists.private, sourced);
  const shared = await w.olive.value('select share_list_with_group($1, $2)', [w.lists.private, w.group]);
  expect(await read(shared, w.gemma)).toEqual(sourced);
  expect(await read(shared, w.sid)).toBeUndefined();
});

test('it is in the owner’s export and nobody else’s, and goes with the account', async () => {
  await write(w.lists.friends, sourced);
  expect(JSON.stringify(await w.olive.value('select export_my_data()'))).toContain('RACHELS-MUM');
  expect(JSON.stringify(await w.fern.value('select export_my_data()'))).not.toContain('RACHELS-MUM');
  await db.admin.run(`update auth.users set last_sign_in_at = now() where id = $1`, [w.olive.id]);
  await db.admin.run('delete from auth.users where id = $1', [w.olive.id]);
  expect(await db.admin.rows(`select 1 from items where details::text like '%RACHELS-MUM%'`)).toEqual([]);
});
