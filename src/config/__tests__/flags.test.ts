import type { flags as Flags } from '../flags';

const read = (value?: string): typeof Flags => {
  if (value === undefined) delete process.env.EXPO_PUBLIC_DEMO_HISTORY;
  else process.env.EXPO_PUBLIC_DEMO_HISTORY = value;
  let flags: typeof Flags;
  jest.isolateModules(() => {
    flags = jest.requireActual<{ flags: typeof Flags }>('../flags').flags;
  });
  return flags!;
};
afterEach(() => {
  delete process.env.EXPO_PUBLIC_LETTERBOXD_FEED;
  read();
});

it('ships without the example history, and shows it only when the build asks', () => {
  expect(read().demoHistory).toBe(false);
  expect(read('0').demoHistory).toBe(false);
  expect(read('1').demoHistory).toBe(true);
});

it('ships without asking Letterboxd for anything', () => {
  expect(read().letterboxdFeed).toBe(false);
  process.env.EXPO_PUBLIC_LETTERBOXD_FEED = '1';
  expect(read().letterboxdFeed).toBe(true);
  expect(read().demoHistory).toBe(false);
});
