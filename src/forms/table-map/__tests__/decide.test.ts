import { decide, type Deciding } from '../provider/decide';

const on = (more: Partial<Deciding>): Deciding => ({ platform: 'web', hasKey: false, prefer: 'auto', agreed: {}, ...more });

describe('left to choose for itself', () => {
  test('no key in a browser: our own drawing, and says why', () => {
    expect(decide(on({}))).toEqual({
      provider: 'drawn',
      ask: null,
      because: 'Showing our own drawing, because no Google key has been added.',
    });
  });

  test('no key on Android: our own drawing too', () => {
    expect(decide(on({ platform: 'android' })).provider).toBe('drawn');
  });

  test('a key: Google’s map, once the person has agreed', () => {
    expect(decide(on({ hasKey: true, agreed: { google: true } }))).toEqual({
      provider: 'google',
      ask: null,
      because: 'Showing Google’s map, with the key you added.',
    });
  });

  test('a key the app was built with is said to be that', () => {
    expect(decide(on({ hasKey: true, keyFrom: 'build', agreed: { google: true } })).because).toBe(
      'Showing Google’s map, with the key this copy of the app was built with.',
    );
  });

  test('a key wins over Apple’s map on an iPhone', () => {
    expect(decide(on({ platform: 'ios', hasKey: true, agreed: { google: true, apple: true } })).provider).toBe('google');
  });

  test('no key on an iPhone: Apple’s map, once agreed', () => {
    expect(decide(on({ platform: 'ios', agreed: { apple: true } }))).toEqual({
      provider: 'apple',
      ask: null,
      because: 'Showing Apple’s map, because no Google key has been added.',
    });
  });
});

describe('nothing goes to Google or Apple before the person has said yes', () => {
  test.each([
    ['Google', on({ hasKey: true }), 'google'],
    ['Google, asked for by name', on({ hasKey: true, prefer: 'google' }), 'google'],
    ['Apple', on({ platform: 'ios' }), 'apple'],
    ['Apple, asked for by name', on({ platform: 'ios', hasKey: true, prefer: 'apple' }), 'apple'],
  ] as const)('%s: the drawing shows, and the notice is asked for', (_, input, who) => {
    const decision = decide(input);
    expect(decision.provider).toBe('drawn');
    expect(decision.ask).toBe(who);
    expect(decision.because).toMatch(/^Showing our own drawing until you have said whether (Google|Apple)’s map may be used\.$/);
  });

  test('having agreed to one is not having agreed to the other', () => {
    expect(decide(on({ platform: 'ios', agreed: { google: true } }))).toMatchObject({ provider: 'drawn', ask: 'apple' });
    expect(decide(on({ hasKey: true, agreed: { apple: true } }))).toMatchObject({ provider: 'drawn', ask: 'google' });
  });

  test('a no is a no, and is not asked again', () => {
    expect(decide(on({ hasKey: true, agreed: { google: false } }))).toEqual({
      provider: 'drawn',
      ask: null,
      because: 'Showing our own drawing, because you said no to Google’s map. You can change your mind here.',
    });
    expect(decide(on({ platform: 'ios', agreed: { apple: false } }))).toMatchObject({ provider: 'drawn', ask: null });
  });

  test('a no to Google does not quietly become Apple', () => {
    expect(decide(on({ platform: 'ios', hasKey: true, agreed: { google: false, apple: true } })).provider).toBe('drawn');
  });
});

describe('asked for by name', () => {
  test('our own drawing, whatever else could be shown', () => {
    expect(decide(on({ platform: 'ios', hasKey: true, prefer: 'drawn', agreed: { google: true, apple: true } }))).toEqual({
      provider: 'drawn',
      ask: null,
      because: 'Showing our own drawing, as you chose.',
    });
  });

  test('Google’s map with no key: the drawing, saying a key is needed', () => {
    expect(decide(on({ prefer: 'google', agreed: { google: true } }))).toEqual({
      provider: 'drawn',
      ask: null,
      because: 'Showing our own drawing, because Google’s map needs a key and none has been added.',
    });
  });

  test.each(['web', 'android'] as const)('Apple’s map on %s: the drawing, saying where it runs', (platform) => {
    expect(decide(on({ platform, prefer: 'apple', agreed: { apple: true } }))).toEqual({
      provider: 'drawn',
      ask: null,
      because: 'Showing our own drawing: Apple’s map only runs on an iPhone or iPad.',
    });
  });

  test('Apple’s map on an iPhone with a key to hand: Apple’s map', () => {
    expect(decide(on({ platform: 'ios', hasKey: true, prefer: 'apple', agreed: { apple: true } }))).toEqual({
      provider: 'apple',
      ask: null,
      because: 'Showing Apple’s map, as you chose.',
    });
  });
});

describe('a map that could not be shown', () => {
  test('falls back to the drawing with the reason', () => {
    expect(decide(on({ hasKey: true, agreed: { google: true }, failed: { provider: 'google', why: 'Google would not accept the key' } }))).toEqual({
      provider: 'drawn',
      ask: null,
      because: 'Showing our own drawing, because Google’s map could not be shown: Google would not accept the key.',
    });
  });

  test('with no reason given, still makes a sentence', () => {
    expect(decide(on({ platform: 'ios', agreed: { apple: true }, failed: { provider: 'apple', why: '  ' } })).because).toBe(
      'Showing our own drawing, because Apple’s map could not be shown.',
    );
  });

  test('a failure of some other map changes nothing', () => {
    expect(decide(on({ hasKey: true, agreed: { google: true }, failed: { provider: 'apple', why: 'not here' } })).provider).toBe('google');
    expect(decide(on({ hasKey: true, agreed: { google: true }, failed: null })).provider).toBe('google');
  });
});

test('the sentence is one sentence or two, in plain words, and uses none of the words of the trade', () => {
  const trade = /\b(restaurants?|tables?|eat(en|ing)?|cuisines?|dinner|lunch|bookings?|waiter|tonight)\b/i;
  const platforms = ['web', 'ios', 'android'] as const;
  const prefers = ['auto', 'drawn', 'google', 'apple'] as const;
  const answers = [undefined, true, false];
  let seen = 0;
  for (const platform of platforms) {
    for (const prefer of prefers) {
      for (const hasKey of [true, false]) {
        for (const google of answers) {
          for (const apple of answers) {
            for (const failed of [undefined, { provider: 'google' as const, why: 'no connection' }, { provider: 'apple' as const, why: 'no connection' }]) {
              const { provider, ask, because } = decide({ platform, prefer, hasKey, agreed: { google, apple }, failed });
              seen++;
              expect(because).toMatch(/^Showing (our own drawing|Google’s map|Apple’s map)[,: ].*\.$/);
              expect(because).not.toMatch(trade);
              expect(because.startsWith(provider === 'drawn' ? 'Showing our own drawing' : provider === 'google' ? 'Showing Google’s map' : 'Showing Apple’s map')).toBe(true);
              // Never a map the person has not agreed to, never Google without a key, never Apple off an iPhone.
              if (provider === 'google') expect(hasKey && google === true).toBe(true);
              if (provider === 'apple') expect(platform === 'ios' && apple === true).toBe(true);
              if (ask) expect(provider).toBe('drawn');
              if (ask === 'google') expect(google).toBeUndefined();
              if (ask === 'apple') expect(apple).toBeUndefined();
            }
          }
        }
      }
    }
  }
  expect(seen).toBe(3 * 4 * 2 * 3 * 3 * 3);
});
