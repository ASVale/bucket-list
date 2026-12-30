import { catalogue, DEFAULT_FORM, resolveFormId, suggestForm } from '../catalogue';

describe('resolveFormId', () => {
  test('returns a known form id unchanged', () => {
    expect(resolveFormId('beer-mats')).toBe('beer-mats');
    expect(resolveFormId('plain')).toBe('plain');
  });

  test('falls back to the default form for unknown, empty or missing ids', () => {
    expect(resolveFormId('holographic-cube')).toBe(DEFAULT_FORM);
    expect(resolveFormId('')).toBe(DEFAULT_FORM);
    expect(resolveFormId(undefined)).toBe(DEFAULT_FORM);
    expect(resolveFormId(null)).toBe(DEFAULT_FORM);
  });

  test('does not treat inherited object keys as forms', () => {
    expect(resolveFormId('toString')).toBe(DEFAULT_FORM);
    expect(resolveFormId('constructor')).toBe(DEFAULT_FORM);
  });
});

describe('suggestForm', () => {
  test.each([
    ['Films with Rachel', 'end-credits'],
    ['Movies to watch', 'end-credits'],
    ['Recipes to cook', 'the-hob'],
    ['Countries', 'world-map'],
    ['UK football grounds', 'scarf-rail'],
    ['London pubs', 'beer-mats'],
    ['Lakes I have swum in', 'water-map'],
    ['Dinners to cook', 'the-hob'],
    ['Trips to take', 'world-map'],
    ['Holidays abroad', 'world-map'],
    ['Best pints', 'beer-mats'],
    ['Wild swimming', 'water-map'],
    ['Series to start', 'tape-shelf'],
    ['TV to watch', 'tape-shelf'],
    ['Restaurants to try', 'table-map'],
    ['Gift ideas', 'parcel-pile'],
    ['UK National Parks', 'contour-map'],
    ['Fells to climb', 'fell-skyline'],
    ['Lake District peaks', 'fell-skyline'],
    ['Books to read', 'bedside-books'],
    ['Reading list', 'bedside-books'],
    ['Novels', 'bedside-books'],
    ['Weekly shop', 'fridge-pad'],
    ['Groceries', 'fridge-pad'],
    ['Jobs around the house', 'shadow-board'],
    ['DIY', 'shadow-board'],
    ['Garden projects', 'shadow-board'],
  ])('suggests the matching form for "%s"', (title, expected) => {
    expect(suggestForm(title)).toBe(expected);
  });

  test('gives the default form when no topic word matches', () => {
    expect(suggestForm('Things to learn')).toBe(DEFAULT_FORM);
    expect(suggestForm('')).toBe(DEFAULT_FORM);
  });

  test('matches whole words only, ignoring case and punctuation', () => {
    expect(suggestForm('PUBS!')).toBe('beer-mats');
    // "republic" contains "pub" but is not the word "pub".
    expect(suggestForm('Republic')).toBe(DEFAULT_FORM);
  });
});

describe('catalogue', () => {
  test('every entry is filed under its own id and no topic word is claimed twice', () => {
    const seen = new Map<string, string>();
    for (const [key, info] of Object.entries(catalogue)) {
      expect(info.id).toBe(key);
      for (const topic of info.topics) {
        expect(topic).toBe(topic.toLowerCase());
        expect(seen.get(topic)).toBeUndefined();
        seen.set(topic, key);
      }
    }
  });
});
