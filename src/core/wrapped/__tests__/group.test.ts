import { sampleCollections, sampleSeeds } from '../../../data/sample';
import {
  GROUPS, JOSS, ME, OLA, PRIYA, RACHEL, TOMASZ, emptyGroup, groupOfOne, listOf, oneDidItAll, richGroup, thinGroup,
} from '../__fixtures__/groups';
import { NOW, ZONE } from '../__fixtures__/people';
import { ACTS, DEFAULT_LIMIT } from '../choose';
import {
  GROUP_MIN, GROUP_ROOM, SHARED, creditKey, groupWrapped, membersOf,
  type GroupOnlyKind, type GroupStat, type GroupStatOf, type GroupWrapped, type GroupWrappedInput,
} from '../group';
import { yearPeriod } from '../period';
import { FULL_FROM } from '../stats';

const get = <K extends GroupOnlyKind>(result: GroupWrapped, kind: K): GroupStatOf<K> | undefined =>
  result.candidates.map(({ stat }) => stat).find((stat) => stat.kind === kind) as GroupStatOf<K> | undefined;
const kinds = (stats: readonly GroupStat[]) => stats.map(({ kind }) => kind);
/** Everything a card could show or a screen reader say. */
const words = (result: GroupWrapped) =>
  result.candidates.map(({ stat }) => `${stat.headline}\n${stat.line}\n${stat.spoken}`).join('\n');
const told = (result: GroupWrapped) => result.story.map((stat) => `${stat.headline}\n${stat.line}\n${stat.spoken}`).join('\n');

const rich = groupWrapped(richGroup.input);

describe('what a group has to go on', () => {
  it('counts each tick the group made on its own lists, once', () => {
    expect(rich.total).toBe(30);
    expect(rich.tier).toBe('full');
    expect(rich.voices).toBe(4);
    expect(rich.members.map(({ name }) => name)).toEqual(['Joss', 'Morgan', 'Priya', 'Tomasz']);
  });

  it('passes over a list that belongs to another group', () => {
    const others = listOf('group-somebody-elses', 'swims', [['hampstead-mixed-pond', '2026-06-01T08:00', PRIYA]]);
    const withOthers = groupWrapped({ ...richGroup.input, lists: [...richGroup.input.lists, others] });
    expect(withOthers).toEqual(rich);
  });

  it('has nowhere to put a person’s own progress: only the ticks handed over are counted', () => {
    // The example pubs come with a dozen done; the group ticked its own, and those alone are in the story.
    const exampleOnly = (sampleSeeds.pubs.done ?? []).map(({ itemId }) => itemId).filter((id) => !Object.hasOwn(richGroup.input.lists[0].ticks, id));
    expect(exampleOnly.length).toBeGreaterThan(0);
    const everTicked = new Set(Object.keys(rich.credits));
    for (const id of exampleOnly) expect(everTicked.has(creditKey('pubs', id))).toBe(false);
    const handed = richGroup.input.lists.flatMap(({ ticks }) => Object.values(ticks)).filter(({ at }) => at.startsWith('2026')).length;
    expect(rich.total).toBe(handed);
  });

  it('leaves checklists out, as one person’s Wrapped does', () => {
    const shopping = listOf(richGroup.input.group.id, 'shopping', []);
    const first = sampleCollections.find(({ id }) => id === 'shopping')!.items[0];
    const ticked = { ...shopping, ticks: { [first.id]: { by: PRIYA, at: '2026-05-05T10:00:00.000Z' } } };
    expect(groupWrapped({ ...richGroup.input, lists: [...richGroup.input.lists, ticked] }).total).toBe(30);
  });

  it('passes over a tick on a thing the list does not have, and one with no day to read', () => {
    const [pubs, ...rest] = richGroup.input.lists;
    const odd = {
      ...pubs,
      ticks: {
        ...pubs.ticks,
        'a-pub-that-was-taken-off': { by: JOSS, at: '2026-04-04T12:00:00.000Z' },
        'the-swan': { by: JOSS, at: 'some time in spring' },
      },
    };
    const result = groupWrapped({ ...richGroup.input, lists: [odd, ...rest] });
    expect(result.total).toBe(30);
    expect(result.credits[creditKey('pubs', 'the-swan')]).toBeUndefined();
  });

  it('counts a tick by somebody who has left, and names nobody for it', () => {
    const tally = get(rich, 'tally')!;
    expect(tally.data.unnamed).toBe(1);
    expect(tally.data.counts.reduce((sum, { count }) => sum + count, 0) + tally.data.unnamed).toBe(rich.total);
    expect(rich.credits[creditKey('pubs', 'the-ten-bells')]).toBeUndefined();
    expect(tally.line).toContain('One more by somebody who has since left.');
  });

  it('names nobody who has only been asked, or who is not a member at all', () => {
    expect(JSON.stringify(rich)).not.toContain('Ola');
    const [pubs, ...rest] = richGroup.input.lists;
    const stranger = { id: 'demo-somebody', displayName: 'Zebedee Quince' };
    const result = groupWrapped({
      ...richGroup.input,
      lists: [{ ...pubs, ticks: { ...pubs.ticks, 'the-swan': { by: OLA, at: '2026-05-05T12:00:00.000Z' }, 'the-dog-and-duck': { by: stranger, at: '2026-05-06T12:00:00.000Z' } } }, ...rest],
    });
    expect(result.total).toBe(32);
    expect(get(result, 'tally')!.data.unnamed).toBe(3);
    expect(JSON.stringify(result)).not.toMatch(/Ola|Zebedee/);
  });

  it('carries nothing over but the tick and its day: a note or a rating handed in by mistake goes nowhere', () => {
    const lists = richGroup.input.lists.map((list) => ({
      ...list,
      ticks: Object.fromEntries(
        Object.entries(list.ticks).map(([id, tick]) => [id, { ...tick, note: 'SECRET-NOTE', sentiment: 'loved', by: tick.by && { ...tick.by, username: 'secret_username', email: 'secret@example.com' } }]),
      ),
    }));
    const result = groupWrapped({ ...richGroup.input, lists });
    expect(JSON.stringify(result)).not.toMatch(/SECRET-NOTE|secret_username|secret@example\.com|loved/);
    expect(result).toEqual(rich);
  });

  it('gives the same story whatever order the lists, members and ticks arrive in', () => {
    const { input } = richGroup;
    const turned: GroupWrappedInput = {
      ...input,
      members: [...input.members].reverse(),
      lists: [...input.lists].reverse().map((list) => ({ ...list, ticks: Object.fromEntries(Object.entries(list.ticks).reverse()) })),
    };
    expect(groupWrapped(turned)).toEqual(rich);
    expect(groupWrapped(input)).toEqual(rich);
  });

  it('counts only the period, and knows what came before it', () => {
    expect(get(rich, 'group-opening')!.data.before).toBe(4);
    const lastYear = groupWrapped({ ...richGroup.input, period: yearPeriod(2025, NOW, ZONE) });
    expect(lastYear.total).toBe(4);
    expect(lastYear.tier).toBe('thin');
  });
});

describe('the members', () => {
  it('go by their first names, or by their whole names when two share one', () => {
    const members = membersOf({
      members: [
        { person: { id: 'a', displayName: 'Priya Senn' }, role: 'owner' },
        { person: { id: 'b', displayName: 'Priya Okonkwo' }, role: 'member' },
        { person: { id: 'c', displayName: 'Joss Attley' }, role: 'member' },
        { person: { id: 'd', displayName: 'Ola Finch' }, role: 'invited' },
      ],
    });
    expect(members).toEqual([{ id: 'c', name: 'Joss' }, { id: 'b', name: 'Priya Okonkwo' }, { id: 'a', name: 'Priya Senn' }]);
  });

  it('are never an id, a username or anything but the name they are shown by', () => {
    for (const { input } of GROUPS) {
      const result = groupWrapped(input);
      expect(words(result)).not.toMatch(/demo-|@/);
    }
  });

  it('calls whoever is reading "you", and everybody by name when nobody is said to be reading', () => {
    expect(told(rich)).toContain('Joss, Priya and you kept it going.');
    expect(told(rich)).not.toContain('Morgan');
    const { me: _nobody, ...noReader } = richGroup.input;
    const result = groupWrapped(noReader);
    expect(told(result)).toContain('Joss, Morgan and Priya kept it going.');
    // Only the words change: what was counted is the same.
    expect(result.candidates.map(({ stat }) => stat.data)).toEqual(rich.candidates.map(({ stat }) => stat.data));
  });
});

describe('the stats only a group has', () => {
  it('opens with the total, and says "all of you" only when it was all of you', () => {
    const opening = get(rich, 'group-opening')!;
    expect(opening.headline).toBe('30 things between you in 2026');
    expect(opening.line).toContain('All four of you ticked something.');
    expect(opening.data).toMatchObject({ total: 30, lists: 4, members: 4, voices: 4, only: null });

    // Take Tomasz's ticks away: three of four ticked, and the card does not count heads.
    const lists = richGroup.input.lists.map((list) => ({
      ...list,
      ticks: Object.fromEntries(Object.entries(list.ticks).filter(([, { by }]) => by?.id !== TOMASZ.id)),
    }));
    const three = groupWrapped({ ...richGroup.input, lists });
    expect(three.voices).toBe(3);
    expect(get(three, 'group-opening')!.line).not.toMatch(/of you ticked/);
  });

  it('tallies in the order of names, and never says who ticked the most', () => {
    const tally = get(rich, 'tally')!;
    expect(tally.data.counts).toEqual([
      { member: { id: JOSS.id, name: 'Joss' }, count: 7 },
      { member: { id: ME.id, name: 'Morgan' }, count: 8 },
      { member: { id: PRIYA.id, name: 'Priya' }, count: 9 },
      { member: { id: TOMASZ.id, name: 'Tomasz' }, count: 5 },
    ]);
    expect(tally.headline).toBe('30 ticked between you');
    expect(tally.spoken).not.toMatch(/ticked the most/);
    expect(tally.line).toBe('Joss 7, Priya 9, Tomasz 5 and you 8. One more by somebody who has since left.');
    expect(kinds(rich.story)).toContain('tally');

    const pair = groupWrapped({
      ...oneDidItAll.input,
      lists: [...oneDidItAll.input.lists, listOf(oneDidItAll.input.group.id, 'fells', [['catbells', '2026-05-16T11:20', ME]])],
    });
    const between = get(pair, 'tally')!;
    expect(between.headline).toBe('10 ticked between you');
    expect(between.line).toBe('Rachel 9 and you 1.');
  });

  it('finds the days when more than one member ticked, without saying they were together', () => {
    const same = get(rich, 'same-day')!;
    expect(same.data.days).toBe(2);
    expect(same.data.members.map(({ name }) => name)).toEqual(['Joss', 'Priya', 'Tomasz']);
    expect(same.data.things.map(({ thing }) => thing.title)).toEqual(['Skiddaw', 'The Spaniards Inn', 'The Holly Bush']);
    expect(same.headline).toBe('Three of you on 6 June');
    expect(`${same.line} ${same.spoken}`).not.toMatch(/together|with each other/i);
  });

  it('gives each member the list that is clearly theirs, and nothing on a tie', () => {
    const corners = get(rich, 'corners')!;
    expect(corners.data.corners.map(({ member, list, count, of }) => [member.name, list.collectionId, count, of])).toEqual([
      ['Joss', 'pubs', 7, 7], ['Morgan', 'films', 5, 8], ['Priya', 'fells', 6, 9], ['Tomasz', 'countries', 4, 5],
    ]);
    expect(corners.line).toBe('Joss: London pubs, 7. Priya: Lake District peaks, 6. Tomasz: Countries, 4. You: Films with Rachel, 5.');

    // Everybody on the one list: no corners to speak of.
    const oneList = groupWrapped({
      ...thinGroup.input,
      lists: [listOf(thinGroup.input.group.id, 'fells', [
        ['catbells', '2026-05-16T11:20', PRIYA], ['latrigg', '2026-07-04T15:00', PRIYA], ['helvellyn', '2026-10-10T12:40', JOSS],
        ['skiddaw', '2026-10-11T12:40', JOSS], ['binsey', '2026-10-12T12:40', ME], ['dodd', '2026-10-13T12:40', ME],
      ])],
    });
    expect(get(oneList, 'corners')).toBeUndefined();
  });

  it('says who opened the year and who ticked the latest', () => {
    const openers = get(rich, 'openers')!;
    expect(openers.headline).toBe('Joss opened the year, you ticked the latest');
    expect(openers.data.first.thing.title).toBe('The George');
    expect(openers.data.last.thing.title).toBe('Aftersun');
    expect(openers.data.open).toBe(true);
    const closed = groupWrapped({ ...richGroup.input, now: new Date('2027-02-01T12:00:00.000Z'), period: yearPeriod(2026, new Date('2027-02-01T12:00:00.000Z'), ZONE) });
    expect(get(closed, 'openers')!.headline).toBe('Joss opened the year, you closed it');
  });

  it('says which lists were begun, and by whom', () => {
    const begun = get(rich, 'begun')!;
    expect(begun.data.lists.map(({ cast }) => cast.collectionId)).toEqual(['films']);
    expect(begun.headline).toBe('You got Films with Rachel going');
    expect(begun.line).toBe('First on it: Arrival, on 14 March.');
  });

  it('tells the longest run of weeks and who kept it going', () => {
    const relay = get(rich, 'relay')!;
    expect(relay.data.longest).toBe(8);
    expect(relay.data.members.map(({ name }) => name)).toEqual(['Joss', 'Morgan', 'Priya']);
    expect(relay.headline).toBe('Eight weeks running');
  });

  it('tells the two places furthest apart, and who ticked each when they were two people', () => {
    const reach = get(rich, 'reach')!;
    expect(reach.data.km).toBe(19580);
    expect([reach.data.aBy?.name, reach.data.bBy?.name]).toEqual(['Tomasz', 'Tomasz']);
    expect(reach.line).toBe('Between Portugal and New Zealand, as the crow flies.');

    const [pubs, fells, countries, films] = richGroup.input.lists;
    const swapped = { ...countries, ticks: { ...countries.ticks, 'new-zealand': { by: PRIYA, at: '2026-10-30T07:30:00.000Z' } } };
    const two = get(groupWrapped({ ...richGroup.input, lists: [pubs, fells, swapped, films] }), 'reach')!;
    expect(two.line).toBe('Tomasz ticked Portugal, Priya ticked New Zealand: that far apart, as the crow flies.');
  });

  it('marks the round number the group passed, counting everything it ever ticked', () => {
    const milestone = get(rich, 'group-milestone')!;
    expect(milestone.data.nth).toBe(25);
    // Thirty this year, four the year before, one the year before that.
    expect(milestone.data.ever).toBe(35);
    expect(milestone.headline).toBe('The group’s 25th thing');
    expect(milestone.line).toMatch(/^It was .+, ticked by .+ on \d+ \w+\.$/);
  });

  it('ends on what nobody has ticked, in each list’s own order', () => {
    const next = get(rich, 'group-next')!;
    expect(next.data.year).toBe(2027);
    expect(next.data.next.map(({ cast, title }) => [cast.collectionId, title])).toEqual([
      ['pubs', 'Ye Olde Cheshire Cheese'], ['fells', 'Sca Fell'], ['films', 'Dune'], ['countries', 'Algeria'],
    ]);
    for (const { cast, itemId, left } of next.data.next) {
      expect(rich.credits[creditKey(cast.collectionId, itemId)]).toBeUndefined();
      const list = richGroup.input.lists.find(({ list: one }) => one.id === cast.collectionId)!;
      expect(left).toBe(list.list.items.length - Object.keys(list.ticks).length);
    }
    expect(rich.story[rich.story.length - 1].kind).toBe('group-next');
  });

  it('borrows from one person’s Wrapped only what is as true of a group, and never a rating, a note or a picture', () => {
    const borrowed = rich.candidates.map(({ stat }) => stat.kind).filter((kind) => (SHARED as readonly string[]).includes(kind));
    expect(borrowed).toEqual(expect.arrayContaining(['top-list', 'summits', 'continents', 'type', 'weekday']));
    for (const kind of ['scores', 'best', 'notes', 'own-words', 'pictures', 'revisited', 'together', 'unlocks']) {
      expect(rich.candidates.map(({ stat }) => stat.kind as string)).not.toContain(kind);
    }
  });
});

describe('the story', () => {
  it('is told in the order of the acts, opening first and what is left last', () => {
    const acts = rich.story.map(({ act }) => ACTS.indexOf(act));
    expect(acts).toEqual([...acts].sort((a, b) => a - b));
    expect(rich.story[0].kind).toBe('group-opening');
    expect(rich.story.length).toBeLessThanOrEqual(DEFAULT_LIMIT);
    for (const act of ACTS) expect(rich.story.filter((stat) => stat.act === act).length).toBeLessThanOrEqual(GROUP_ROOM[act]);
  });

  it('gives a reason for every stat it could have told', () => {
    for (const { stat, chosen, reason } of rich.candidates) {
      expect(reason.length).toBeGreaterThan(0);
      expect(rich.story.includes(stat)).toBe(chosen);
    }
    expect(new Set(rich.candidates.map(({ stat }) => stat.id)).size).toBe(rich.candidates.length);
  });

  it('keeps to the limit it is given', () => {
    const short = groupWrapped({ ...richGroup.input, limit: 4 });
    expect(short.story).toHaveLength(4);
    expect(kinds(short.story)).toEqual(expect.arrayContaining(['group-opening', 'group-next']));
  });

  it('never says who did least, or that anybody did nothing', () => {
    for (const { input } of GROUPS) {
      expect(words(groupWrapped(input))).not.toMatch(/\bleast\b|\bfewest\b|did nothing|\bnone of\b|\bonly one of you\b|\bworst\b/i);
    }
  });
});

describe('thin and empty groups', () => {
  it('with nothing this year: one card, pointing at what is waiting', () => {
    const result = groupWrapped(emptyGroup.input);
    expect(result.tier).toBe('empty');
    expect(result.total).toBe(0);
    expect(kinds(result.story)).toEqual(['group-next']);
    expect(result.story[0].headline).toBe('Waiting on the lists you share');
    expect(result.summary.lines).toEqual(['Sunday pub walk, 2026: nothing ticked yet.', '', 'Kept in Bucket List.']);
  });

  it('with no lists at all: no cards, and nothing made up', () => {
    const result = groupWrapped({ ...emptyGroup.input, lists: [] });
    expect(result.story).toEqual([]);
    expect(result.candidates).toEqual([]);
    expect(result.summary.empty).toBe(true);
  });

  it('a group of one: a short story with nobody set beside anybody', () => {
    const result = groupWrapped(groupOfOne.input);
    expect(result.tier).toBe('thin');
    expect(kinds(result.story)).toEqual(['group-opening', 'group-roll-call', 'group-next']);
    expect(result.story[0].headline).toBe('Two things on the lists you share');
    expect(result.story[1].line).toBe('Catbells, 16 May. Latrigg, 4 July.');
    for (const kind of ['tally', 'same-day', 'corners'] as const) expect(get(result, kind)).toBeUndefined();
  });

  it('a thin group: everything in order, each with who ticked it', () => {
    const result = groupWrapped(thinGroup.input);
    expect(result.tier).toBe('thin');
    expect(result.total).toBeLessThan(FULL_FROM);
    expect(kinds(result.story)).toEqual(['group-opening', 'group-roll-call', 'group-next']);
    expect(result.story[0].headline).toBe('Three things between you');
    expect(result.story[1].line).toBe('Catbells, 16 May, Priya. Latrigg, 4 July, Joss. Helvellyn, 10 October, Priya.');
    // The example list shipped with Blencathra done; nobody here ticked it, so it is not in the story.
    expect(JSON.stringify(result.story)).not.toContain('Blencathra');
  });

  it('where one member did everything: short, with one line of thanks and no names after it', () => {
    const result = groupWrapped(oneDidItAll.input);
    expect(result.tier).toBe('full');
    expect(result.voices).toBe(1);
    expect(result.story.length).toBeLessThanOrEqual(GROUP_MIN.quietLimit);
    const [opening, ...rest] = result.story;
    expect(opening.headline).toBe('9 things in 2026');
    expect(opening.line).toContain('Rachel kept the lists going.');
    expect(get(result, 'group-opening')!.data.only).toEqual({ id: RACHEL.id, name: 'Rachel' });
    for (const kind of ['tally', 'same-day', 'corners'] as const) expect(get(result, kind)).toBeUndefined();
    // Her name is in a list's title and the group's; apart from those, she is not named again, and "you" are not set beside her.
    const after = result.candidates
      .filter(({ stat }) => stat !== opening)
      .map(({ stat }) => `${stat.headline} ${stat.line} ${stat.spoken}`)
      .join(' ')
      .replaceAll('Films with Rachel', 'Films')
      .replaceAll('Rachel and you', 'the group');
    expect(after).not.toContain('Rachel');
    expect(rest.length).toBeGreaterThan(0);
  });
});

describe('the lines to share', () => {
  it('are counts and list titles under the group’s name, and name no member', () => {
    expect(rich.summary.lines).toEqual([
      'The Sunday lot, 2026: 30 things done between four of us across 4 lists.',
      'Most on: London pubs (12), Lake District peaks (7), Films with Rachel (6).',
      'Longest run: 8 weeks.',
      'Furthest apart: 19,580 km.',
      'Type: Walks for the lunch.',
      '',
      'Kept in Bucket List.',
    ]);
    const summary = JSON.stringify(rich.summary);
    for (const name of ['Joss', 'Priya', 'Tomasz', 'Morgan', 'Ola', 'Attley', 'Senn', 'Wren', 'Reed']) expect(summary).not.toContain(name);
    expect(rich.summary).toMatchObject({ name: 'The Sunday lot', total: 30, lists: 4, members: 4, voices: 4, longestStreak: 8, furthestKm: 19580 });
  });

  it('say the same whoever is reading', () => {
    const { me: _nobody, ...noReader } = richGroup.input;
    expect(groupWrapped(noReader).summary).toEqual(rich.summary);
    expect(groupWrapped({ ...richGroup.input, me: PRIYA.id }).summary).toEqual(rich.summary);
  });
});
