/**
 * Development only: a made-up person's stat, bent to an awkward shape, for
 * seeing how a card copes with more, less or longer than the made-up people
 * happen to have. `/dev/wrapped?card=streak&who=richYear&try=45`.
 *
 * Only what a card reads is changed: the words are left as the engine wrote
 * them, so a headline may no longer agree with its picture here.
 */
import type { Cast, ItemRef, Stat, StatData, StatKind, Wrapped } from '@/core/wrapped';
import { say } from '@/core/wrapped/words';
import { AWARDS, badgeName, BADGES } from '@/core/rewards/catalogue';

import { best, BEST_TRIES } from './stressBest';

export const TRIES: Partial<Record<Stat['kind'], readonly string[]>> = {
  ...BEST_TRIES,
  opening: ['many', 'long', 'thousand'],
  months: ['gaps', 'few'],
  weekday: ['tall', 'weekend', 'weekdays'],
  streak: ['3', '13', '24', '45', 'unbroken'],
  type: ['long', 'one', 'table', 'rest'],
  next: ['1', '2', '3', '4', 'long'],
  'furthest-apart': ['long', 'far', 'britain', 'south'],
  'water-share': ['speck', 'eighth', 'half', 'all', 'none', 'many'],
  summits: ['two', 'seven', 'many', 'hundred'],
  continents: ['six', 'seven', 'all', 'one', 'other'],
  divisions: ['one', 'big', 'many'],
  'screen-time': ['long', 'pile', 'many'],
  pages: ['two', 'long', 'thin', 'many'],
  'time-of-day': ['early', 'busy', 'long'],
  seasons: ['spring', 'summer', 'winter', 'hundreds'],
  comeback: ['long', 'year'],
  'first-last': ['closed', 'long', 'bare'],
  milestone: ['25', '100', '1000', '10000', 'long'],
  pace: ['slow', 'fast', 'long'],
  'roll-call': ['1', '2', '3', '4', '5', 'long', 'one-long'],
};

export function stressed(stat: Stat, how: string | undefined, wrapped: Wrapped): { stat: Stat; wrapped: Wrapped } {
  if (!how) return { stat, wrapped };
  const topped = best(stat, how, wrapped);
  if (topped) return { stat: topped, wrapped };
  const timed = timing(stat, how, wrapped);
  if (timed) return timed;
  const making = keeping(how, wrapped);
  if (making) return { stat: making, wrapped };
  switch (stat.kind) {
    case 'opening': {
      const top = wrapped.candidates.find((made) => made.stat.kind === 'top-list');
      if (!top || top.stat.kind !== 'top-list') return { stat, wrapped };
      const lists = top.stat.data.lists;
      const more =
        how === 'many'
          ? Array.from({ length: 22 }, (_, at) => ({ ...lists[at % lists.length], added: 140 - at * 6 }))
          : how === 'long'
            ? lists.map((list, at) => (at % 3 === 0 ? { ...list, cast: { ...list.cast, listTitle: `${list.cast.listTitle} and everything else we ever meant to` } } : list))
            : lists;
      const total = how === 'thousand' ? 1204 : more.reduce((sum, { added }) => sum + added, 0);
      const candidates = wrapped.candidates.map((made) => (made === top && top.stat.kind === 'top-list' ? { ...made, stat: { ...top.stat, data: { ...top.stat.data, lists: more } } } : made));
      return { stat: { ...stat, data: { ...stat.data, total, lists: more.length } }, wrapped: { ...wrapped, candidates } };
    }
    case 'months': {
      const counts = how === 'gaps' ? [0, 0, 9, 1, 0, 2, 31, 1, 0, 0, 3, 1] : [0, 1, 0, 0, 2, 0, 0, 1, 0, 0, 2, 0];
      const months = stat.data.months.map((month, at) => ({ ...month, count: counts[at % 12] }));
      const busiest = months.reduce((best, month) => (month.count > best.count ? month : best));
      return { stat: { ...stat, data: { ...stat.data, months, busiest: how === 'gaps' ? busiest : null, steady: how !== 'gaps' } }, wrapped };
    }
    case 'weekday': {
      if (how === 'tall') {
        const counts = stat.data.counts.map((n) => n * 7 + 1);
        return { stat: { ...stat, data: { ...stat.data, counts, count: Math.max(...counts), total: counts.reduce((a, b) => a + b, 0) } }, wrapped };
      }
      const weekend = how === 'weekend';
      return { stat: { ...stat, headline: weekend ? 'Made for the weekend' : 'Why wait for the weekend', data: { ...stat.data, mode: weekend ? 'weekend' : 'weekdays', weekday: undefined } }, wrapped };
    }
    case 'streak': {
      const longest = how === 'unbroken' ? stat.data.weeks.length : Number(how) || stat.data.longest;
      const weeks = how === 'unbroken' ? stat.data.weeks.map(() => true) : stat.data.weeks;
      return { stat: { ...stat, data: { ...stat.data, longest, weeks, withRests: how === 'unbroken' ? longest : Math.max(longest + 3, stat.data.withRests) } }, wrapped };
    }
    case 'type': {
      const families = stat.data.families;
      if (how === 'long') return { stat: { ...stat, data: { ...stat.data, name: 'Fair-weather fellwalker and foul-weather film buff with a library card' } }, wrapped };
      if (how === 'one') return { stat: { ...stat, data: { ...stat.data, families: [{ ...families[0], share: 1 }] } }, wrapped };
      const [a, b] = how === 'table' ? (['table', 'sofa'] as const) : (['other', 'outdoors'] as const);
      return {
        stat: { ...stat, data: { ...stat.data, families: [{ family: a, label: a === 'table' ? 'at the table' : 'on everything else', count: 30, share: 0.58 }, { family: b, label: b === 'sofa' ? 'on the sofa' : 'out of doors', count: 12, share: 0.23 }] } },
        wrapped,
      };
    }
    case 'next': {
      const next = how === 'long' ? stat.data.next.map((thing, at) => (at % 2 === 0 ? { ...thing, title: `${thing.title}, the long way round and back again before tea` } : thing)) : stat.data.next.slice(0, Number(how) || 5);
      return { stat: { ...stat, data: { ...stat.data, next } }, wrapped };
    }
    case 'furthest-apart': {
      const { a, b, places } = stat.data;
      const at = (ref: typeof a, title: string, lat: number, lng: number) => ({ ...ref, itemId: `try-${lat}` as typeof a.itemId, title, lat, lng });
      const [one, two, km] =
        how === 'far'
          ? [at(a, 'Kew Gardens', 51.48, -0.29), at(b, 'Wellington', -41.29, 174.78), 18810]
          : how === 'britain'
            ? [at(a, 'Land’s End', 50.07, -5.72), at(b, 'John o’ Groats', 58.64, -3.07), 970]
            : how === 'south'
              ? [at(a, 'Reykjavík', 64.15, -21.94), at(b, 'Cape Town', -33.92, 18.42), 11490]
              : [{ ...a, title: 'The Old Bookbinder’s Arms and Kitchen by the canal at Jericho' }, { ...b, title: 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogoch' }, stat.data.km];
      const [north, south] = one.lat > two.lat ? [one, two] : [two, one];
      return { stat: { ...stat, line: `Between ${one.title} and ${two.title}, as the crow flies.`, data: { ...stat.data, a: one, b: two, km, north, south, places: how === 'long' ? places : [one, two] } }, wrapped };
    }
    case 'water-share': {
      const share = how === 'speck' ? 0.0004 : how === 'all' ? 1 : how === 'half' ? 0.46 : how === 'eighth' ? 0.11 : stat.data.share;
      const names = ['Bala Lake', 'Llyn Padarn', 'The bathing pond at the far end of Hampstead Heath', 'Buttermere', 'Loch Lomond', 'Coniston Water', 'Ullswater'];
      const added = how === 'none' ? [] : how === 'many' ? names.map((title) => ({ ...stat.data.added[0], title })) : stat.data.added;
      const headline = how === 'speck' ? 'less than 0.1% of the water' : `${Math.round(share * 1000) / 10}% of the water`;
      const swumKm2 = share * stat.data.totalKm2;
      return { stat: { ...stat, headline, data: { ...stat.data, share, swumKm2, added, addedKm2: how === 'none' ? 0 : how === 'speck' ? swumKm2 : swumKm2 * 0.3 } }, wrapped };
    }
    case 'summits': {
      const { highest } = stat.data;
      const [count, metres, top, title, compare] =
        how === 'two'
          ? [2, 893, 486, 'Loughrigg Fell and the far top', null]
          : how === 'many'
            ? [19, 12030, 978, highest.title, { name: 'Everest', metres: 8849, times: 1.4 }]
            : how === 'hundred'
              ? [104, 60320, 978, highest.title, { name: 'Everest', metres: 8849, times: 6.8 }]
              : [7, 6052, 950, 'St Sunday Crag by way of Birks', { name: 'Ben Nevis', metres: 1345, times: 4.5 }];
      const line = `${count} tops stood one on another.${compare ? ` ${compare.name}, ${compare.times} times over.` : ''} The heights of the summits, not the climbing it took.`;
      return { stat: { ...stat, headline: `${metres.toLocaleString('en-GB')} m of summits`, line, data: { count, metres, compare, highest: { ...highest, title, metres: top } } }, wrapped };
    }
    case 'continents': {
      const names =
        how === 'other'
          ? ['Nordic countries', 'The Balkans', 'Iberia']
          : how === 'one'
            ? ['Europe']
            : ['Europe', 'Africa', 'Asia', 'North America', 'South America', 'Oceania', ...(how === 'six' ? [] : ['Antarctica'])];
      const all = how === 'all';
      const ever = names.map((name, at) => ({ name, count: all ? 3 + at : [9, 2, 1, 0, 3, 0, 0][at], of: 40 }));
      const period = ever.filter(({ count }, at) => count > 0 && (all || at !== 1)).map(({ name, count }) => ({ name, count: all ? count : Math.min(count, 2) }));
      return { stat: { ...stat, headline: `${all ? 'Forty-two countries' : 'Five countries'}, ${all ? 'seven continents' : 'three continents'}`, data: { ...stat.data, ever, period, firsts: all ? names : names.slice(2, 3) } }, wrapped };
    }
    case 'divisions': {
      const { data } = stat;
      const [ever, period] =
        how === 'one'
          ? [[{ name: 'Championship', count: 5, of: 24 }], [{ name: 'Championship', count: 5 }]]
          : how === 'big'
            ? [[{ name: 'Northern Premier League Division One', count: 41, of: 90 }, { name: 'Everything else', count: 3, of: 8 }], [{ name: 'Northern Premier League Division One', count: 12 }]]
            : [Array.from({ length: 11 }, (_, at) => ({ name: `Section ${at + 1}`, count: at, of: 14 })), [3, 5, 8, 9].map((at) => ({ name: `Section ${at + 1}`, count: Math.min(at, 4) }))];
      return { stat: { ...stat, headline: how === 'one' ? 'Five grounds, all Championship' : stat.headline, data: { ...data, ever, period } }, wrapped };
    }
    case 'screen-time': {
      const { longest } = stat.data;
      const [count, minutes, title, long] =
        how === 'many' ? [61, 7260, longest.title, longest.minutes] : how === 'pile' ? [19, 2205, 'Heat', 170] : [3, 361, 'Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb', 95];
      const headline = `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''} of film`;
      return { stat: { ...stat, headline, data: { count, minutes, longest: { ...longest, title, minutes: long } } }, wrapped };
    }
    case 'pages': {
      const { thickest } = stat.data;
      const [count, pages, title, thick] =
        how === 'many' ? [52, 16240, thickest.title, 1017] : how === 'two' ? [2, 336, 'Small Things Like These', 220] : how === 'thin' ? [28, 9120, 'The Life and Opinions of Tristram Shandy, Gentleman', 640] : [6, 2210, 'The Life and Opinions of Tristram Shandy, Gentleman', 640];
      return { stat: { ...stat, headline: `${pages.toLocaleString('en-GB')} pages read`, data: { count, pages, thickest: { ...thickest, title, pages: thick } } }, wrapped };
    }
    default:
      return { stat, wrapped };
  }
}

/**
 * Making and keeping: eight kinds, three of which (`finished`, `pictures`,
 * `unlocks`) no made-up person has. Any stat can be turned into one of these,
 * worded by the engine: `?card=opening&who=richYear&try=finished-3`.
 */
function keeping(how: string, wrapped: Wrapped): Stat | null {
  const found = /^(top-list|new-lists|finished|notes|own-words|pictures|together|unlocks)(?:-(\w+))?$/.exec(how);
  if (!found) return null;
  const kind = found[1] as 'top-list' | 'new-lists' | 'finished' | 'notes' | 'own-words' | 'pictures' | 'together' | 'unlocks';
  const shape = found[2] ?? '';
  const n = Number(shape) || 1;
  const LONG = 'Everything we ever said we would do before the children were old enough to argue';
  const top = wrapped.candidates.find(({ stat }) => stat.kind === 'top-list')?.stat;
  const lists: { cast: Cast; added: number }[] = top?.kind === 'top-list' ? top.data.lists : [];
  const cast = (at: number): Cast => (shape === 'long' ? { ...lists[at % lists.length].cast, listTitle: at % 2 ? 'Pubs' : LONG } : lists[at % lists.length].cast);
  const thing = (at: number): ItemRef => ({
    collectionId: cast(at).collectionId, itemId: `made-${at}`, title: shape === 'long' ? 'The Unlikely Pilgrimage of Harold Fry, read aloud on the ferry' : ['Helvellyn', 'Paddington 2', 'Middlemarch', 'Aston Villa', 'Loch Ness'][at % 5],
    listTitle: cast(at).listTitle, formId: cast(at).formId, at: Date.UTC(2026, 9, 10 + at, 12),
  });
  const made = <K extends StatKind>(of: K, data: StatData[K], secret?: true) => {
    const said = (say[of] as (data: StatData[K], voice: { period: Wrapped['period']; offset: () => number }) => { headline: string; line: string; spoken: string })(data, { period: wrapped.period, offset: () => 0 });
    return { id: of, kind: of, act: 'you', score: 0.5, ...said, data, ...(secret ? { private: true } : {}) } as unknown as Stat;
  };
  const several = shape === 'long' ? 3 : n;
  switch (kind) {
    case 'top-list': {
      const all = Array.from({ length: several }, (_, at) => ({ cast: cast(at), added: shape === '22' ? 140 - at * 6 : several + 2 - at }));
      return made(kind, { list: all[0].cast, added: all[0].added, before: shape === '22' ? 1012 : 0, after: all[0].added + (shape === '22' ? 1012 : 0), ...(shape === '2' ? {} : { of: shape === '22' ? 1204 : 30 }), lists: all });
    }
    case 'new-lists':
      return made(kind, { lists: Array.from({ length: several }, (_, at) => ({ cast: cast(at), added: Math.max(1, several * 2 - at * 2), first: thing(at) })), all: false });
    case 'finished':
      return made(kind, { lists: Array.from({ length: several }, (_, at) => ({ cast: cast(at), total: 12 + at * 101, last: thing(at) })) });
    case 'notes':
      return made(kind, shape === 'tome' ? { notes: 212, words: 18240, things: 190, total: 204 } : { notes: Math.max(3, n), words: n * 9, things: n, total: 52 });
    case 'own-words': {
      const once = 'We sat on the wall by the harbour with chips until the lights came on across the water, and nobody wanted to be the first to say it was cold.';
      const note = shape === 'essay' ? Array.from({ length: 9 }, () => once).join(' ') : shape === 'short' ? 'Best chips of the whole year, by a mile.' : once;
      return made(kind, { note, words: note.split(' ').length, thing: thing(shape === 'long' ? 1 : 0) }, true);
    }
    case 'pictures':
      return made(kind, { pictures: n, things: Math.ceil(n * 0.7) });
    case 'together': {
      const names = shape === 'long' ? ['Alexandrina-Marguerite', 'The Thursday lot', 'Mum'] : ['Rachel', 'Tom', 'Mum', 'Priya', 'The Thursday lot', 'Joe', 'Dad'];
      const company = Array.from({ length: several }, (_, at) => ({ name: names[at % names.length], count: 17 - at * 2, lists: [cast(at), cast(at + 3)] }));
      return made(kind, { with: company, count: company.reduce((sum, { count }) => sum + count, 0), total: 120 });
    }
    default: {
      const badges = BADGES.slice(4);
      const unlocks: StatData['unlocks']['unlocks'] = Array.from({ length: n }, (_, at) => {
        if (at % 6 === 4) return { id: `a${at}`, kind: 'award', refId: AWARDS[at % AWARDS.length].id, name: AWARDS[at % AWARDS.length].name };
        const badge = badges[(at * 5) % badges.length];
        const tier = 1 + (at % badge.tiers.length);
        return { id: `b${at}`, kind: 'badge', refId: badge.id, tier, name: badgeName(badge, tier) };
      });
      return made('unlocks', { unlocks });
    }
  }
}

/** The cards about time (`time-of-day`, `seasons`, `comeback`, `first-last`, `milestone`, `pace`, `roll-call`), with the engine's words made again to agree. */
function timing(stat: Stat, how: string, wrapped: Wrapped): { stat: Stat; wrapped: Wrapped } | null {
  const voice = { period: wrapped.period, offset: () => 0 };
  const LONG = 'The Curious Incident of the Dog in the Night-Time, read aloud on the ferry';
  const long = <T extends ItemRef>(thing: T): T => ({ ...thing, title: LONG });
  switch (stat.kind) {
    case 'time-of-day': {
      const { data } = stat;
      const mode = how === 'early' ? 'early' : data.mode;
      const hours = how === 'early' ? [0, 0, 0, 0, 0, 2, 6, 9, 4, 1, 0, 0, 2, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0] : how === 'busy' ? data.hours.map((n, at) => n * 6 + (at > 8 ? 3 : 0)) : data.hours;
      const total = hours.reduce((a, b) => a + b, 0);
      const count = hours.reduce((sum, n, at) => sum + ((mode === 'early' ? at >= 5 && at < 9 : at >= 20 || at < 5) ? n : 0), 0);
      const ends = how === 'early' ? { earliest: { ...data.earliest, minute: 335 }, latest: { ...data.latest, minute: 1105 } } : how === 'long' ? { earliest: long(data.earliest), latest: long(data.latest) } : {};
      const made = { ...data, ...ends, mode, hours, total, count, share: count / total } as const;
      return { stat: { ...stat, ...say['time-of-day'](made, voice), data: made }, wrapped };
    }
    case 'seasons': {
      const top = how === 'hundreds' ? 'summer' : (how as 'spring' | 'summer' | 'winter');
      const counts = how === 'hundreds' ? { spring: 104, summer: 388, autumn: 96, winter: 12 } : { spring: 3, summer: 2, autumn: 0, winter: 1, [top]: 14 };
      const total = Object.values(counts).reduce((a, b) => a + b, 0);
      const made = { counts, top, count: counts[top], total, share: counts[top] / total };
      return { stat: { ...stat, ...say.seasons(made, voice), data: made }, wrapped };
    }
    case 'comeback': {
      const made = how === 'long' ? { ...stat.data, before: long(stat.data.before), after: long(stat.data.after) } : { ...stat.data, days: 341 };
      return { stat: { ...stat, ...say.comeback(made, voice), data: made }, wrapped };
    }
    case 'first-last': {
      const made = how === 'long' ? { ...stat.data, first: long(stat.data.first), last: long(stat.data.last) } : how === 'closed' ? { ...stat.data, open: false } : stat.data;
      const candidates = how === 'bare' ? wrapped.candidates.filter((one) => one.stat.kind !== 'months') : wrapped.candidates;
      return { stat: { ...stat, ...say['first-last'](made, voice), data: made }, wrapped: { ...wrapped, candidates } };
    }
    case 'milestone': {
      const nth = Number(how) || stat.data.nth;
      const made = { ...stat.data, nth, ever: nth + 13, thing: how === 'long' ? long(stat.data.thing) : stat.data.thing };
      return { stat: { ...stat, ...say.milestone(made, voice), data: made }, wrapped };
    }
    case 'pace': {
      const { data } = stat;
      const made =
        how === 'slow'
          ? { ...data, done: 3, total: 214, added: 3, left: 211, years: 71, finishYear: 2097 }
          : how === 'fast'
            ? { ...data, done: 480, total: 612, added: 143, left: 132, years: 1, finishYear: 2027 }
            : { ...data, list: { ...data.list, listTitle: 'Every one of the pubs Grandad ever told us a story about' } };
      return { stat: { ...stat, ...say.pace(made, voice), data: made }, wrapped };
    }
    case 'roll-call': {
      const others = wrapped.candidates.flatMap(({ stat: other }) => (other.kind === 'next' ? other.data.next : []));
      const first = stat.data.things[0];
      const all = Array.from({ length: 5 }, (_, at): ItemRef => {
        const own = stat.data.things[at];
        if (own) return own;
        const other = others[at % Math.max(1, others.length)];
        return { ...first, at: first.at + at * 34 * 86400000, title: ['Catbells', 'The Third Man', 'Bleak House', 'Fix the dripping bath tap', 'The Compass'][at], listTitle: other?.cast.listTitle ?? first.listTitle, formId: other?.cast.formId ?? first.formId };
      });
      const things = how === 'one-long' ? [long(all[0])] : how === 'long' ? all.map((thing, at) => (at % 2 ? thing : { ...long(thing), listTitle: 'Things we said we would do before the baby came' })) : all.slice(0, Number(how) || 5);
      const made = { things };
      return { stat: { ...stat, ...say['roll-call'](made, voice), data: made }, wrapped };
    }
    default:
      return null;
  }
}
