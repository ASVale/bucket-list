import { collection as countries } from '@/data/sample/countries';

import { ISO_NUMERIC, SHAPES_DRAWN_WITH, TOO_SMALL_AT_110M } from '../data/isoNumeric';
import { isDotCountry, iso2ForShape, numericFor } from '../geo/iso';
import { placeOf } from '../kind';

interface Geometry {
  id?: string;
  properties: { name: string };
}
// The JSON is read directly: the test needs ids and names, not shapes.
const world110: Geometry[] = require('world-atlas/countries-110m.json').objects.countries.geometries;
const world50: Geometry[] = require('world-atlas/countries-50m.json').objects.countries.geometries;

const ids110 = new Set(world110.map((g) => g.id).filter(Boolean));
// An id can carry more than one shape (036 is Australia and its Ashmore and Cartier Islands).
const names50 = new Map<string | undefined, string[]>();
for (const g of world50) names50.set(g.id, [...(names50.get(g.id) ?? []), g.properties.name]);

/** Natural Earth abbreviates and uses some older names; these are the same places. */
const SAME_PLACE: Record<string, string> = {
  'Central African Republic': 'Central African Rep.',
  'DR Congo': 'Dem. Rep. Congo',
  'Equatorial Guinea': 'Eq. Guinea',
  Eswatini: 'eSwatini',
  'Ivory Coast': "Côte d'Ivoire",
  'São Tomé and Príncipe': 'São Tomé and Principe',
  'South Sudan': 'S. Sudan',
  Türkiye: 'Turkey',
  'Bosnia and Herzegovina': 'Bosnia and Herz.',
  'North Macedonia': 'Macedonia',
  'Vatican City': 'Vatican',
  'Antigua and Barbuda': 'Antigua and Barb.',
  'Dominican Republic': 'Dominican Rep.',
  'Saint Kitts and Nevis': 'St. Kitts and Nevis',
  'Saint Vincent and the Grenadines': 'St. Vin. and Gren.',
  'United States': 'United States of America',
  'Marshall Islands': 'Marshall Is.',
  'Solomon Islands': 'Solomon Is.',
};

const rows = countries.items.map((item) => ({
  item,
  iso2: String(item.facts?.iso2),
  numeric: numericFor(item.facts?.iso2),
}));

describe('ISO alpha-2 → numeric', () => {
  it('covers exactly the 195 countries of the sample list, with no code used twice', () => {
    expect(rows).toHaveLength(195);
    expect(Object.keys(ISO_NUMERIC).sort()).toEqual(rows.map((row) => row.iso2).sort());
    expect(new Set(Object.values(ISO_NUMERIC)).size).toBe(195);
    for (const numeric of Object.values(ISO_NUMERIC)) expect(numeric).toMatch(/^\d{3}$/);
  });

  it.each(rows.map((row) => [row.item.title, row] as const))(
    '%s resolves to a shape, or is on the list of places too small to draw',
    (_title, { iso2, numeric }) => {
      expect(numeric).toBeDefined();
      const hasShape = ids110.has(numeric!);
      expect(hasShape || TOO_SMALL_AT_110M.has(iso2)).toBe(true);
      // The list of exceptions is exact: nothing on it has a shape after all.
      expect(hasShape && TOO_SMALL_AT_110M.has(iso2)).toBe(false);
    },
  );

  it('points every code at the right country (checked against Natural Earth names)', () => {
    const wrong: string[] = [];
    for (const { item, numeric, iso2 } of rows) {
      // Tuvalu has no shape at 1:50 million either, so there is no name to check.
      if (iso2 === 'TV') continue;
      const expected = SAME_PLACE[item.title] ?? item.title;
      if (!names50.get(numeric)?.includes(expected)) {
        wrong.push(`${iso2} ${numeric}: ${item.title} ≠ ${names50.get(numeric)?.join(' / ')}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(ISO_NUMERIC.TV).toBe('798');
  });

  it('has 166 countries with shapes and 29 drawn as dots, each with coordinates to draw it at', () => {
    const dots = rows.filter((row) => isDotCountry(row.iso2));
    expect(dots).toHaveLength(29);
    expect(TOO_SMALL_AT_110M.size).toBe(29);
    expect(rows.filter((row) => ids110.has(row.numeric!))).toHaveLength(166);
    for (const { item } of dots) expect(placeOf(item)).not.toBeNull();
  });

  it('maps shapes back to codes, including the two drawn with a neighbour', () => {
    expect(iso2ForShape('826')).toBe('GB');
    expect(iso2ForShape('4')).toBe('AF');
    expect(iso2ForShape(undefined, 'Somaliland')).toBe('SO');
    expect(iso2ForShape(undefined, 'N. Cyprus')).toBe('CY');
    expect(iso2ForShape(undefined, 'Kosovo')).toBeUndefined();
    expect(iso2ForShape('010', 'Antarctica')).toBeUndefined();
    // The names used for those two shapes really are in the data.
    const unnamed = world110.filter((g) => !g.id).map((g) => g.properties.name);
    for (const name of Object.keys(SHAPES_DRAWN_WITH)) expect(unnamed).toContain(name);
  });

  it('is forgiving about case and rejects nonsense', () => {
    expect(numericFor('gb')).toBe('826');
    expect(numericFor(' fr ')).toBe('250');
    expect(numericFor('ZZ')).toBeUndefined();
    expect(numericFor(44)).toBeUndefined();
    expect(numericFor(undefined)).toBeUndefined();
  });
});
