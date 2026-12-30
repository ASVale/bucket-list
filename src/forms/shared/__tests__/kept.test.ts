import type { Picture } from '../picture';
import type * as Sheets from '../sheets';
import type * as Turns from '../turns';

/** Artwork kept from last time (`saved.web.ts`), as the painter sees it: a name goes in, a picture or nothing comes out. */
const mockKept = new Map<string, Picture>();
const mockAsked: string[] = [];
const mockPut: string[] = [];
jest.mock('../saved', () => ({
  saved: {
    find: async (key: string) => {
      mockAsked.push(key);
      return mockKept.get(key) ?? null;
    },
    put: (key: string) => mockPut.push(key),
  },
  forgetSaved: async () => {},
}));
jest.mock('@shopify/react-native-skia', () => ({
  ...jest.requireActual('@shopify/react-native-skia/lib/commonjs/skia/types'),
  Skia: {},
}));

let sheets: typeof Sheets;
let turns: typeof Turns;
const picture = (uri: string): Picture & { freed: boolean } => {
  const one = { uri, bytes: 400, freed: false, free: () => void (one.freed = true) };
  return one;
};
const soon = () => new Promise<void>((resolve) => setImmediate(resolve));

beforeEach(() => {
  jest.resetModules();
  mockKept.clear();
  mockAsked.length = 0;
  mockPut.length = 0;
  sheets = jest.requireActual('../sheets');
  turns = jest.requireActual('../turns');
});

describe('a sheet that was painted on an earlier visit', () => {
  it('is shown from what was kept, and never painted', async () => {
    const draw = jest.fn();
    const sheet = sheets.sheetOf('kept/one', 10, 10, draw);
    const kept = picture('kept-uri');
    mockKept.set(sheet.key, kept);
    const heard = jest.fn();
    sheet.listen(heard);
    const letGo = sheet.hold();
    expect(sheet.uri).toBe('');
    // Being fetched counts as being painted: whoever waits for the artwork waits for this too.
    expect(turns.painting()).toBe(true);
    await soon();
    expect(sheet.uri).toBe('kept-uri');
    expect(heard).toHaveBeenCalledTimes(1);
    expect(draw).not.toHaveBeenCalled();
    expect(turns.painting()).toBe(false);
    // It was not painted now, so it is not written down again.
    expect(mockPut).toEqual([]);
    letGo();
    expect(kept.freed).toBe(false);
  });

  it('is asked for once, however many things show it', async () => {
    const sheet = sheets.sheetOf('kept/two', 10, 10, jest.fn());
    mockKept.set(sheet.key, picture('kept-uri'));
    sheet.hold();
    sheet.hold();
    await soon();
    sheet.hold();
    expect(mockAsked).toEqual([sheet.key]);
  });

  it('is given back if nothing wants it by the time it is found', async () => {
    const draw = jest.fn();
    const sheet = sheets.sheetOf('kept/three', 10, 10, draw);
    const kept = picture('kept-uri');
    mockKept.set(sheet.key, kept);
    sheet.hold()();
    await soon();
    expect(kept.freed).toBe(true);
    expect(sheet.uri).toBe('');
    expect(draw).not.toHaveBeenCalled();
  });

  it('does not count as on show when it is only being made ahead of time', async () => {
    const sheet = sheets.sheetOf('kept/four', 10, 10, jest.fn());
    mockKept.set(sheet.key, picture('kept-uri'));
    const stop = sheets.paintAhead([sheet]);
    expect(turns.painting()).toBe(false);
    await soon();
    expect(sheet.uri).toBe('kept-uri');
    stop();
  });
});

describe('waiting for the screen to come to rest', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('does the work after the wait, or not at all if called off', () => {
    const work = jest.fn();
    turns.whenStill(work, 1000);
    jest.advanceTimersByTime(999);
    expect(work).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(work).toHaveBeenCalledTimes(1);
    const never = jest.fn();
    turns.whenStill(never, 1000)();
    jest.advanceTimersByTime(5000);
    expect(never).not.toHaveBeenCalled();
  });

  it('puts it off while something on show is still on its way', async () => {
    const work = jest.fn();
    let arrive!: () => void;
    void turns.alongside(new Promise<void>((resolve) => (arrive = resolve)));
    turns.whenStill(work, 1000);
    jest.advanceTimersByTime(3000);
    expect(work).not.toHaveBeenCalled();
    arrive();
    await Promise.resolve();
    await Promise.resolve();
    jest.advanceTimersByTime(500);
    expect(work).toHaveBeenCalledTimes(1);
  });
});
