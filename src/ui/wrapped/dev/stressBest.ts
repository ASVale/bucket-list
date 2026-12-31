/**
 * Development only: awkward shapes for the cards of the best and the busiest
 * (fullest-day, scores, best, revisited, cuisines, year-span, records). Used
 * by `stress.ts`. The words are made again by the engine for the bent data,
 * so a headline always agrees with its picture.
 */
import type { ItemRef, Stat, Wrapped } from '@/core/wrapped';
import { say, type Voice } from '@/core/wrapped/words';

export const BEST_TRIES: Partial<Record<Stat['kind'], readonly string[]>> = {
  'fullest-day': ['2', '4', '5', '7', '12', 'mixed', 'others', 'long'],
  scores: ['single', 'three', 'eight', 'close', 'long'],
  best: ['long', 'only', 'level', 'film', 'series', 'book', 'recipe', 'restaurant', 'country', 'ground', 'pub', 'swim', 'walk', 'diy', 'gift', 'other'],
  revisited: ['one', 'most', 'most9', 'mostalone', '2', '4', '7', '14', 'long'],
  cuisines: ['1', '2', '3', '5', '6', '8', '12', '15', 'leads', 'long'],
  'year-span': ['ten', 'thousand', 'long', 'film', 'series'],
  records: ['2', '3', '10', 'long'],
};

const LONG = 'The Assassination of Jesse James by the Coward Robert Ford';
const DAY = 86400000;
/** A form that is about each topic, so that every exhibit can be looked at. */
const FORMS: Record<string, ItemRef['formId']> = { film: 'end-credits', series: 'tape-shelf', book: 'bedside-books', recipe: 'the-hob', restaurant: 'table-map', country: 'world-map', ground: 'scarf-rail', pub: 'beer-mats', swim: 'water-map', walk: 'fell-skyline', diy: 'shadow-board', gift: 'parcel-pile' };

export function best(stat: Stat, how: string, wrapped: Wrapped): Stat | null {
  const voice: Voice = { period: wrapped.period, offset: () => 0 };
  const n = Number(how);
  const long = <T extends ItemRef>(thing: T, title = LONG): T => ({ ...thing, title });
  // Things to fill out a list with: everything any stat of the year mentions.
  const seen = new Map<string, ItemRef>();
  for (const { stat: other } of wrapped.candidates) {
    if (other.kind === 'scores') for (const thing of [...other.data.top, ...other.data.tops, other.data.lowest]) seen.set(thing.itemId, thing);
    if (other.kind === 'revisited') for (const thing of other.data.goneBack) seen.set(thing.itemId, thing);
    if (other.kind === 'records') for (const { thing } of other.data.records) seen.set(thing.itemId, thing);
    if (other.kind === 'new-lists') for (const { first } of other.data.lists) seen.set(first.itemId, first);
    if (other.kind === 'fullest-day') for (const thing of other.data.things) seen.set(thing.itemId, thing);
    if (other.kind === 'first-last') for (const thing of [other.data.first, other.data.last]) seen.set(thing.itemId, thing);
  }
  const all = [...seen.values()];
  const take = (many: number, from = 0) => Array.from({ length: many }, (_, at) => all[(from + at) % all.length]);
  switch (stat.kind) {
    case 'fullest-day': {
      const things = how === 'mixed' ? take(5, 6) : how === 'others' ? take(5, 11) : how === 'long' ? stat.data.things.map((thing) => long(thing)) : [...stat.data.things, ...take(12, 3)].slice(0, n || 3);
      const data = { ...stat.data, things };
      return { ...stat, ...say['fullest-day'](data, voice), data };
    }
    case 'scores': {
      const { data } = stat;
      const tops = how === 'three' ? take(3, 4) : how === 'eight' ? take(8) : [data.highest];
      const made =
        how === 'long'
          ? { ...data, highest: { ...long(data.highest), score: 9.6 }, lowest: long(data.lowest, 'The Hitchhiker’s Guide to the Galaxy'), tops: [{ ...long(data.highest), score: 9.6 }], topCount: 1 }
          : how === 'close'
            ? { ...data, highest: { ...data.highest, score: 7.4 }, lowest: { ...data.lowest, score: 7.1 }, gap: 0.3, tops: [data.highest], topCount: 1, top: [{ ...data.highest, score: 7.4 }, { ...data.lowest, score: 7.1 }], rated: 2, loved: 0 }
            : how === 'single'
              ? { ...data, highest: { ...data.highest, score: 9.6 }, lowest: { ...data.lowest, score: 2.1 }, gap: 7.5, tops: [data.highest], topCount: 1 }
              : { ...data, tops, topCount: how === 'eight' ? 14 : tops.length };
      return { ...stat, ...say.scores(made, voice), data: made };
    }
    case 'best': {
      const data = how === 'long' ? { ...stat.data, best: { ...long(stat.data.best), score: 9.4 } } : how === 'only' ? { ...stat.data, rated: 1, level: 1 } : how === 'level' ? { ...stat.data, level: 3 } : { ...stat.data, best: { ...stat.data.best, collectionId: how, formId: FORMS[how] ?? 'plain' } };
      return { ...stat, ...say.best(data, voice), data };
    }
    case 'revisited': {
      const { data } = stat;
      const back = [...data.goneBack, ...take(14, 2).map((thing) => ({ ...thing, visits: 1 }))];
      const many = how === 'most9' ? 9 : 3;
      const made =
        how === 'one'
          ? { ...data, mode: 'one' as const, visits: 1, goneBack: back.slice(0, 1) }
          : how.startsWith('most')
            ? { ...data, mode: 'most' as const, thing: back[1], visits: many, dates: Array.from({ length: many }, (_, at) => data.dates[0] + at * 41 * DAY), goneBack: [{ ...back[1], visits: many }, ...(how === 'mostalone' ? [] : back.slice(2, how === 'most9' ? 8 : 5))] }
            : how === 'long'
              ? { ...data, goneBack: data.goneBack.map((thing) => ({ ...long(thing), visits: 1 })) }
              : { ...data, mode: 'several' as const, goneBack: back.slice(0, n || 6) };
      return { ...stat, ...say.revisited(made, voice), data: made };
    }
    case 'cuisines': {
      const names = ['Italian', 'Japanese', 'Lebanese', 'Indian', 'Modern British', 'Turkish', 'French', 'Mexican', 'Spanish', 'Thai', 'Ethiopian', 'Peruvian', 'Korean', 'Greek', 'Vietnamese'];
      const all_ =
        how === 'leads'
          ? [{ name: 'Italian', count: 9 }, { name: 'Japanese', count: 4 }, { name: 'Lebanese', count: 2 }, { name: 'Thai', count: 1 }, { name: 'Mexican', count: 1 }]
          : how === 'long'
            ? ['Northern Italian and Tyrolean', 'Contemporary Scandinavian', 'Fish and chips', 'Whatever Grandma was making'].map((name, at) => ({ name, count: 4 - at }))
            : names.slice(0, n || 4).map((name, at) => ({ name, count: Math.max(1, 5 - at) }));
      const places = all_.reduce((sum, { count }) => sum + count, 0);
      const data = { places, distinct: all_.length, favourite: all_.length > 1 && all_[0].count > all_[1].count ? all_[0] : null, all: all_ };
      return { ...stat, ...say.cuisines(data, voice), data };
    }
    case 'year-span': {
      const { oldest, newest } = stat.data;
      const [a, b] = how === 'ten' ? [2014, 2024] : how === 'thousand' ? [1008, 2021] : [oldest.year, newest.year];
      const data = {
        ...stat.data,
        topic: how === 'film' ? ('film' as const) : how === 'series' ? ('series' as const) : stat.data.topic,
        oldest: { ...(how === 'long' ? long(oldest) : oldest), year: a },
        newest: { ...(how === 'long' ? long(newest, 'The Hundred-Year-Old Man Who Climbed Out of the Window and Disappeared') : newest), year: b },
        years: b - a,
      };
      return { ...stat, ...say['year-span'](data, voice), data };
    }
    case 'records': {
      const records = stat.data.records;
      const ten = Array.from({ length: 10 }, (_, at) => ({ ...records[at % records.length], ...(at === 8 ? { label: 'Coldest swim', display: '6°C' } : at === 9 ? { label: 'Warmest swim', display: '27°C' } : {}) }));
      const data = { records: how === 'long' ? records.map((one) => ({ ...one, thing: long(one.thing) })) : ten.slice(0, n || 10) };
      return { ...stat, ...say.records(data, voice), data };
    }
    default:
      return null;
  }
}
