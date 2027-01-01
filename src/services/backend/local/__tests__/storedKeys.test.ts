/**
 * Everything the app writes to the device, found by reading its source. A new
 * key fails here until somebody has decided how it is exported and erased.
 */
import { INVITATION_KEY, KEY_PREFIX, SERVER_SESSION_KEY, STATE_KEY, WEB_SESSION_KEY } from '../ports';
import { good, join, setUp } from '../../testing';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

/** Node's own; the project has no type definitions for Node. */
const fs = jest.requireActual<{
  readdirSync(path: string, options: { recursive: true }): string[];
  readFileSync(path: string, encoding: 'utf8'): string;
}>('fs');

/**
 * Exported as stored, under `otherStoredData`, and removed on deletion. Before
 * adding a key: if it belongs to a store, reset that store in `otherStores.ts`,
 * or what is in memory will be written back after the account is deleted.
 */
const EXPORTED_AS_STORED = [
  // With a server: whose account the lists here are in, and which were deleted here that it has not heard of yet. `src/services/sync` stops, and forgets, before anything is erased.
  'bucket-list/account-lists',
  // The day the app was first opened, and that the calendar was given. The copy in memory is forgotten by `onErase` in its own file.
  'bucket-list/calendar',
  'bucket-list/desk',
  'bucket-list/entitlements',
  'bucket-list/explained/',
  'bucket-list/explained/reminder-offer',
  // The groups' lists looked at in their full design, and those whose link to one's own has been explained. The copy in memory is forgotten by `onErase` in its own file.
  'bucket-list/group-views',
  'bucket-list/letterboxd',
  // Says that a browser keeps long lists in its database. Nothing else is in it.
  'bucket-list/lists-far',
  // Recent lookups and the switch: reset and forgotten in `otherStores.ts`.
  'bucket-list/lookup-cache',
  'bucket-list/lookup-setting',
  'bucket-list/memories',
  // With a server: a copy of one's own profile, for when there is no connection.
  'bucket-list/my-profile',
  'bucket-list/rewards',
  'bucket-list/session',
  'bucket-list/settings',
  // The answers given so far to the questions of signing up on the server. Gone when there is an account.
  'bucket-list/sign-up',
  // Which map a list of places is shown on, and what was said to its first-use notice (a browser; a phone
  // keeps it in the keychain, from where the export reads it and `forget` in the form's key store removes it).
  'bucket-list/table-map/choices',
  'bucket-list/together',
  // With a server: whose the lists on this device are, so that they never go to somebody else's account.
  'bucket-list/whose-lists',
  // The year whose Wrapped card was put away from the home desk. The copy in memory is forgotten by `onErase` in its own file.
  'bucket-list/wrapped/put-away',
];
/**
 * The lists, which only `src/state/saving` reads and writes: in many keys, and in
 * a browser some of them in a database. Exported together, under the first of
 * these, by `ListSource.stored`; erased by `ListSource.erase` and with the rest.
 */
const LISTS = [
  'bucket-list/lists', 'bucket-list/list/', 'bucket-list/trackers',
  // With a server: the lists as they were before they first went to an account, for a month.
  'bucket-list/list-copy/',
];
/** Written out in words instead, or named in the export's `omitted` list. */
const EXPORTED_IN_WORDS = [
  STATE_KEY, WEB_SESSION_KEY, 'bucket-list.session',
  // With a server: what keeps somebody signed in, and the invitation they came with. Whoever has either can use it.
  SERVER_SESSION_KEY, INVITATION_KEY,
  // The owner's Google Maps key (a browser's storage; a phone's keychain): a secret, named in `omitted`, never exported.
  'bucket-list/table-map/google-key', 'bucket-list.table-map.google-key',
  // The phone's copy of 'bucket-list/table-map/choices' above, exported under that name.
  'bucket-list.table-map.choices',
];

const sources = fs
  .readdirSync('src', { recursive: true })
  .filter((path) => /\.tsx?$/.test(path) && !/__tests__|\.test\.|\btesting\.ts/.test(path))
  .map((path) => ({ path, text: fs.readFileSync(`src/${path}`, 'utf8') }));
const keysIn = (text: string) => [...text.matchAll(/['"`](bucket-list[/.][^'"`$]*)/g)].map((match) => match[1]!);

it('has a decision for every key in the source', () => {
  const found = new Set(sources.flatMap(({ text }) => keysIn(text)));
  expect([...found].sort()).toEqual([...EXPORTED_AS_STORED, ...LISTS, ...EXPORTED_IN_WORDS].sort());
});

it('finds no storage used under a key without the prefix', () => {
  const calls = /\b(?:AsyncStorage|SecureStore|localStorage|sessionStorage)\.\w+(?:Item|ItemAsync)\(|createJSONStorage\(/;
  const users = sources.filter(({ text }) => calls.test(text));
  expect(users.length).toBeGreaterThan(5);
  // Or one of the keys in ports.ts, by its name.
  const named = (text: string) => keysIn(text).length > 0 || /import \{[^}]*_KEY\b[^}]*\} from '[^']*ports'/.test(text);
  expect(users.filter(({ text }) => !named(text)).map(({ path }) => path)).toEqual([]);
  const names = users.flatMap(({ text }) => [...text.matchAll(/^\s+name: '([^']+)',$/gm)].map((match) => match[1]!));
  expect(names.filter((name) => !name.startsWith(KEY_PREFIX))).toEqual([]);
});

it.each([...EXPORTED_AS_STORED, 'bucket-list/invented-later'])('exports and erases %s', async (key) => {
  const t = setUp();
  await join(t);
  t.storage.data.set(key, JSON.stringify({ held: key }));
  const data = await good(t.backend.auth.exportMyData());
  expect(data.otherStoredData).toEqual({ [key]: { held: key } });
  await good(t.backend.auth.deleteAccount());
  expect(t.storage.data.size).toBe(0);
});

it('leaves the keys of the lists to the one place that knows them', async () => {
  const elsewhere = sources.filter(({ path }) => !/state[\\/]saving/.test(path)).flatMap(({ text }) => keysIn(text));
  expect(elsewhere.filter((key) => LISTS.includes(key))).toEqual([]);

  const t = setUp();
  await join(t);
  for (const key of LISTS) t.storage.data.set(key.endsWith('/') ? `${key}films/1` : key, 'as it is kept');
  t.lists.stored = async () => ({ state: 'put together' });
  const data = await good(t.backend.auth.exportMyData());
  expect(data.otherStoredData).toEqual({ 'bucket-list/lists': { state: 'put together' } });
  await good(t.backend.auth.deleteAccount());
  expect(t.storage.data.size).toBe(0);
});

it('has a place in the export for every field of the account record', async () => {
  const t = setUp();
  await join(t);
  const state = JSON.parse(t.storage.data.get(STATE_KEY)!) as { accounts: object[] };
  // Added one? Put it in `personalData.ts`, in the export or its omitted list.
  expect(Object.keys(state).sort()).toEqual(['accounts', 'codes', 'demoEpoch', 'deviceSalt', 'uses', 'version']);
  expect(Object.keys(state.accounts[0]!).sort()).toEqual([
    'agreed', 'badges', 'comments', 'emailHash', 'friendships', 'groups', 'hidden', 'id', 'kind',
    'planned', 'profile', 'published', 'reports', 'saved', 'tokenHash', 'welcomed',
  ]);
});
