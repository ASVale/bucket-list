/**
 * What was looked up, through the list store's own actions rather than the copies of them in
 * `sync.device.ts`: `fillIn`, `renameItem` and `setItemDetails`, then the real engine and SQL.
 */
import { plain } from '@/services/lookup/match';
import { clock } from '@/services/sync/record';
import { useStore } from '@/state/store';

import { addPerson, buildWorld, startDatabase, type Actor, type TestDatabase } from './harness';
import { listOf, Phone } from './sync.device';

// The store is the app's; only what needs a phone or a browser under it is stood in for.
jest.mock('@react-native-async-storage/async-storage', () => {
  const kept = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: async (key: string) => kept.get(key) ?? null,
      setItem: async (key: string, value: string) => void kept.set(key, value),
      removeItem: async (key: string) => void kept.delete(key),
      getAllKeys: async () => [...kept.keys()],
      multiGet: async (keys: string[]) => keys.map((key) => [key, kept.get(key) ?? null]),
      multiSet: async (pairs: [string, string][]) => pairs.forEach(([key, value]) => kept.set(key, value)),
      multiRemove: async (keys: string[]) => keys.forEach((key) => kept.delete(key)),
    },
  };
});
jest.mock('react-native', () => ({ Platform: { OS: 'web', select: (of: any) => of.web ?? of.default }, AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } }));
jest.mock('expo-file-system', () => ({ Paths: {}, File: class {}, Directory: class {} }));

type Actions = ReturnType<typeof useStore.getState>;

/** A device whose person acts through the app's store. There is one store, so it is lent to each in turn. */
class StorePhone extends Phone {
  through<T>(act: (store: Actions) => T): T {
    const { lists, trackers, meta, order } = this.lists;
    // Straight in, as what comes from the account goes in: nothing is noted.
    useStore.setState({ lists, trackers, meta, order });
    clock.offset = this.clock.now() - Date.now();
    clock.last = this.clock.last;
    const result = act(useStore.getState());
    const now = useStore.getState();
    this.lists = { lists: now.lists, trackers: now.trackers, meta: now.meta, order: now.order };
    this.clock.last = Math.max(this.clock.last, clock.last);
    return result;
  }
  item(id = 'a') {
    const { title, subtitle, facts } = this.items('l').find((one) => one.id === id)!;
    return { title, subtitle, facts };
  }
}

const ART = 'wiki:1:en/a/ab/Heat~jpg';
const HEAT = { subtitle: 'Michael Mann', facts: { year: 1995, art: ART } };

let db: TestDatabase;
let people = 900;
beforeAll(async () => {
  db = await startDatabase();
  await buildWorld(db);
});
afterAll(async () => db.close());

async function all(...phones: StorePhone[]) {
  for (let time = 0; time < 3; time += 1) for (const phone of phones) expect(await phone.sync()).toBe(true);
  for (const phone of phones) expect(phone.waiting()).toEqual([]);
}
const wait = () => new Promise((done) => setTimeout(done, 20));

describe('the store’s own actions, kept in step', () => {
  let me: Actor;
  let phone: StorePhone;
  let pad: StorePhone;
  const agree = () => expect(pad.view()).toEqual(phone.view());
  beforeEach(async () => {
    me = await addPerson(db, ++people, `person${people}`);
    [phone, pad] = [new StorePhone(db, me.id), new StorePhone(db, me.id, 90_000)];
    phone.make({ ...listOf('l', []), items: [{ id: 'a', title: 'Heat' }, { id: 'b', title: 'Ran' }] });
    await all(phone, pad);
  });

  test('art and looked go to the other device and come back', async () => {
    expect(phone.through((store) => store.fillIn('l', 'a', HEAT))).toEqual(HEAT);
    expect(phone.waiting().length).toBeGreaterThan(0);
    await all(phone, pad);
    agree();
    expect(pad.item()).toEqual({ title: 'Heat', subtitle: 'Michael Mann', facts: { year: 1995, art: ART, looked: 'art subtitle year' } });
    pad.through((store) => store.fillIn('l', 'b', { facts: { art: 'tvmaze:1:1/2~jpg' } }));
    await all(pad, phone);
    agree();
    expect(phone.item('b').facts).toEqual({ art: 'tvmaze:1:1/2~jpg', looked: 'art' });
    // Taken off on the second, it is off on the first, and stays not wanted.
    pad.through((store) => store.fillIn('l', 'a', { facts: { art: ART } }, true));
    await all(pad, phone);
    agree();
    expect(phone.item().facts).toEqual({ year: 1995, art: 'none', looked: 'subtitle year' });
  });

  test('a thing added and looked up before either is sent arrives whole', async () => {
    const id = phone.through((store) => {
      const made = store.addItem('l', 'Alien')!;
      useStore.getState().fillIn('l', made, HEAT, false, 'Alien');
      return made;
    });
    await all(phone, pad);
    agree();
    const got = pad.item(id);
    expect(got).toMatchObject({ title: 'Alien', subtitle: 'Michael Mann', facts: { year: 1995, art: ART } });
    // Which order the names are in says nothing.
    expect(String(got.facts!.looked).split(' ').sort()).toEqual(['art', 'subtitle', 'year']);
  });

  test('a rename takes the looked-up facts off on both', async () => {
    phone.through((store) => store.fillIn('l', 'a', HEAT));
    await all(phone, pad);
    pad.through((store) => store.renameItem('l', 'a', 'Kitchen heating'));
    await all(pad, phone);
    agree();
    expect(phone.item()).toEqual({ title: 'Kitchen heating', subtitle: undefined, facts: undefined });
  });

  test('a rename on one while the other looks the old name up', async () => {
    for (const [id, renameLast] of [['a', true], ['b', false]] as const) {
      const look = () => pad.through((store) => store.fillIn('l', id, HEAT));
      const rename = () => phone.through((store) => store.renameItem('l', id, 'Boiler'));
      if (renameLast) { look(); await wait(); rename(); await all(pad, phone); }
      else { rename(); await wait(); look(); await all(phone, pad); }
      agree();
      expect(phone.item(id)).toEqual({ title: 'Boiler', subtitle: undefined, facts: undefined });
    }
  });

  test('a second line the person writes stays theirs through a rename, on both', async () => {
    phone.through((store) => store.fillIn('l', 'a', HEAT));
    await all(phone, pad);
    pad.through((store) => store.setItemDetails('l', 'a', { subtitle: 'My own words' }));
    await all(pad, phone);
    agree();
    expect(phone.item().facts!.looked).toBe('art year');
    phone.through((store) => store.renameItem('l', 'a', 'Boiler'));
    await all(phone, pad);
    agree();
    expect(pad.item()).toEqual({ title: 'Boiler', subtitle: 'My own words', facts: undefined });
  });

  test('two devices looking up at once settle, and then say no more', async () => {
    phone.through((store) => store.fillIn('l', 'a', HEAT));
    pad.through((store) => store.fillIn('l', 'a', { subtitle: 'M. Mann', facts: { art: 'tvmaze:1:1/2~jpg', country: 'US' } }));
    await all(phone, pad);
    agree();
    const version = () => db.admin.value('select version from private.sync_heads where tracker_id = $1', [phone.trackerOf('l')]);
    const [asked, was] = [[phone, pad].map((one) => one.asked.length), await version()];
    for (let time = 0; time < 5; time += 1) {
      for (const one of [phone, pad]) one.through((store) => store.fillIn('l', 'a', { facts: { art: 'another' } }));
      await all(phone, pad);
    }
    expect([phone, pad].flatMap((one, n) => one.asked.slice(asked[n]).map(({ name }) => name)).filter((name) => name !== 'sync_look')).toEqual([]);
    expect(await version()).toBe(was);
  });
});

// --- The same name, to the store and to the database ----------------------------------------

const BASES = [
  'Heat', 'The Matrix', 'A Quiet Place', 'An Education', 'Amélie', 'Léon: The Professional', 'WALL·E', 'M*A*S*H', 'Ocean’s 11', "Schindler's List",
  'Fast & Furious', 'The Favourite', 'A Beautiful Day in the Neighbourhood', 'Harbour Lights', 'Colour of Money', '2001: A Space Odyssey', '(500) Days of Summer',
  'Se7en', 'Straße', 'Łódź', 'Ærø', 'İstanbul', 'ΟΔΟΣ', 'Война и мир', 'οδοσ', 'Σίσυφος', '東京物語', 'Pokémon 🎬', '🎬', '🍞🍞', '!!!', '...', 'The', 'A', 'The The', 'Thelma', 'Anna',
  'S.W.A.T.', 'Dr. No', 'Mr. & Mrs. Smith', 'Spider-Man: No Way Home', 'What If…?', '¡Three Amigos!', 'Crème Brûlée', 'ﬁnding Nemo', 'Ｆｕｌｌwidth',
  'Rock ’n’ Roll', 'the  big   sleep', '½ Nelson', 'Ⅷ Henry', 'Café Müller', 'Ça', 'Señor', 'STRAẞE', 'Þórr', 'Œuvre',
];
const VARIANTS: ((title: string) => string)[] = [
  (title) => title.toUpperCase(),
  (title) => title.toLowerCase(),
  (title) => title.normalize('NFD'),
  (title) => title.normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
  (title) => `The ${title}`,
  (title) => title.replace(/^(The|An|A) /i, ''),
  (title) => title.replace(/&/g, 'and'),
  (title) => title.replace(/our/g, 'or'),
  (title) => title.replace(/['’.]/g, ''),
  (title) => title.replace(/[:\-,!?]/g, ' '),
  (title) => `${title}!`,
  (title) => `${title} 2`,
  (title) => `${title}\u00a0`,
  (title) => title.replace(/ /g, ''),
  (title) => `${title} 🎬`,
  (title) => `‘${title}’`,
];

test('the database and the store mean the same by the same name', async () => {
  const pairs = BASES.flatMap((title, at) => [
    ...VARIANTS.map((change) => [title, change(title)]),
    [title, BASES[(at + 1) % BASES.length]!],
  ]).filter(([a, b]) => a !== b);
  expect(pairs.length).toBeGreaterThan(100);

  // What the store makes of each pair: whether a rename from one to the other keeps the picture.
  const phone = new StorePhone(db, '00000000-0000-0000-0000-000000000000');
  const kept = pairs.map(([a, b], n) => {
    const id = `l${n}`;
    phone.make({ ...listOf(id, []), items: [{ id: 'a', title: '-' }] });
    return phone.through((store) => {
      store.renameItem(id, 'a', a!);
      useStore.getState().fillIn(id, 'a', { facts: { art: ART } });
      const before = useStore.getState().lists[id]!.items[0]!.title;
      useStore.getState().renameItem(id, 'a', b!);
      const after = useStore.getState().lists[id]!.items[0]!;
      return { before, after: after.title, same: after.facts?.art === ART };
    });
  });
  const wrong: unknown[] = [];
  for (const { before, after, same } of kept) {
    const database = await db.admin.value('select private.sync_same_name($1, $2)', [before, after]);
    if (database !== same) wrong.push({ before, after, store: same, database });
  }
  for (const title of new Set(pairs.flat() as string[])) {
    const database = await db.admin.value('select private.sync_plain($1)', [title]);
    if (database !== plain(title)) wrong.push({ title, app: plain(title), database });
  }
  console.log(`${kept.length} pairs, ${kept.filter(({ same }) => same).length} the same name`);
  expect(wrong).toEqual([]);
});
