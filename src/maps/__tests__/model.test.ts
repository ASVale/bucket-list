import type { ItemView } from '@/core';
import { collection as countries } from '@/data/sample/countries';
import { collection as films } from '@/data/sample/films';
import { collection as grounds } from '@/data/sample/grounds';
import { collection as pubs } from '@/data/sample/pubs';
import { collection as swims } from '@/data/sample/swims';

import { TOO_SMALL_AT_110M } from '../data/isoNumeric';
import { buildModel, passes } from '../model';

const views = (items: readonly { id: string }[], done = 0): ItemView[] =>
  items.map((item, index) => ({ ...(item as ItemView), status: index < done ? 'done' : 'todo' }));

describe('a list read as a map', () => {
  it('draws countries as regions, with the smallest as pins and none dropped', () => {
    const model = buildModel(countries, views(countries.items));
    expect(model.kind).toBe('regions');
    expect(model.places).toHaveLength(TOO_SMALL_AT_110M.size);
    expect(model.regions.size + model.places.length + model.offMap.length).toBe(countries.items.length);
    expect(model.offMap).toHaveLength(0);
    expect(model.town).toBe(false);
  });

  it('draws London pubs as a town', () => {
    const model = buildModel(pubs, views(pubs.items));
    expect(model.kind).toBe('pins');
    expect(model.town).toBe(true);
    expect(model.places).toHaveLength(pubs.items.length);
  });

  it('places every ground, and knows England is not a town', () => {
    const model = buildModel(grounds, views(grounds.items));
    expect(model.places).toHaveLength(92);
    expect(model.town).toBe(false);
    expect(model.worldwide).toBe(false);
  });

  it('draws the waters of the world on the world', () => {
    const model = buildModel(swims, views(swims.items));
    expect(model.kind).toBe('pins');
    expect(model.worldwide).toBe(true);
    expect(model.offMap).toHaveLength(0);
  });

  it('has no map for a list with no places', () => {
    const model = buildModel(films, views(films.items));
    expect(model.kind).toBe('none');
    expect(model.places).toHaveLength(0);
  });

  it('lists what it cannot place instead of dropping it', () => {
    const items = views([...pubs.items.slice(0, 5), { id: 'nowhere', title: 'A pub with no address' }]);
    const model = buildModel({ id: 'mixed', items }, items);
    expect(model.places).toHaveLength(5);
    expect(model.offMap.map((item) => item.id)).toEqual(['nowhere']);
  });

  it('filters by state', () => {
    const [done, todo] = views(pubs.items.slice(0, 2), 1);
    expect(passes('all', done) && passes('all', todo)).toBe(true);
    expect(passes('done', done)).toBe(true);
    expect(passes('done', todo)).toBe(false);
    expect(passes('todo', todo)).toBe(true);
  });
});
