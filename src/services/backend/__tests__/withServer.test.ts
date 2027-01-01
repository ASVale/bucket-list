/** What the app is given once there is an address in `src/config/server.ts`, and somebody has no account. */
import { demoCompanyOf, demoInboxOf, getBackend, setBackend } from '..';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/config/server', () => {
  let on = true;
  return {
    SITE: 'https://example.test',
    get server() { return on ? { url: 'https://example.test', publishableKey: 'sb_publishable_test' } : null; },
    turn: (next: boolean) => { on = next; },
  };
});
const { turn } = jest.requireMock<{ turn(on: boolean): void }>('@/config/server');

const asked = jest.fn(async () => { throw new Error('no network in tests'); });
beforeEach(() => {
  asked.mockClear();
  globalThis.fetch = asked as unknown as typeof fetch;
  setBackend(null);
});
afterEach(() => setBackend(null));

it('is the one with a server, with nothing of the demo', () => {
  turn(true);
  const backend = getBackend();
  expect(backend.refresh).toBeDefined();
  expect(backend.auth.google).toBeDefined();
  expect([demoInboxOf(backend), demoCompanyOf(backend)]).toEqual([null, null]);
});

it('works as a guest with nobody invented and nothing asked of the server', async () => {
  turn(true);
  const backend = getBackend();
  expect(await backend.auth.currentSession()).toEqual({ ok: true, value: null });
  expect((await backend.auth.continueAsGuest()).ok).toBe(true);
  const page = await backend.community.browse({ limit: 50 });
  if (!page.ok) throw new Error(page.error.kind);
  expect(page.value.items.length).toBeGreaterThan(5);
  expect(page.value.items.filter((list) => list.author !== null)).toEqual([]);
  const said = await backend.comments.list({ on: 'community-list', listId: page.value.items[0]!.id });
  expect(said).toMatchObject({ ok: true, value: { items: [] } });
  expect((await backend.profiles.search('rachel')).ok).toBe(false);
  await backend.refresh?.();
  expect(asked).not.toHaveBeenCalled();
});

it('is the app on its own without one', () => {
  turn(false);
  const backend = getBackend();
  expect(backend.refresh).toBeUndefined();
  expect(demoInboxOf(backend)).not.toBeNull();
});
