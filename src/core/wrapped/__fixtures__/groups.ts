/**
 * Groups to try a group's Wrapped on: for the tests here, and for the page that
 * shows every card. All of it is made up; the people are the app's own made-up
 * friends. Each is a whole `GroupWrappedInput`, so `groupWrapped(group.input)`
 * is all it takes.
 */
import { sampleCollections } from '../../../data/sample';
import type { CollectionId } from '../../types';
import type { GroupListInput, GroupMemberInput, GroupPerson, GroupWrappedInput } from '../group';
import { yearPeriod } from '../period';

import { NOW, YEAR, ZONE } from './people';

export interface GroupCase {
  id: 'emptyGroup' | 'groupOfOne' | 'oneDidItAll' | 'thinGroup' | 'richGroup';
  /** What this group is, for the page that lists them. */
  about: string;
  input: GroupWrappedInput;
}

/** Whoever is holding the phone. */
export const ME: GroupPerson = { id: 'me', displayName: 'Morgan Reed' };
export const PRIYA: GroupPerson = { id: 'demo-priya-outdoors', displayName: 'Priya Senn' };
export const JOSS: GroupPerson = { id: 'demo-joss-and-dog', displayName: 'Joss Attley' };
export const TOMASZ: GroupPerson = { id: 'demo-tomasz-goes', displayName: 'Tomasz Wren' };
export const RACHEL: GroupPerson = { id: 'demo-rachel-m', displayName: 'Rachel Marlowe' };
/** Asked, and has not answered: never part of a story. */
export const OLA: GroupPerson = { id: 'demo-ola-bakes', displayName: 'Ola Finch' };

const joined = (...people: GroupPerson[]): GroupMemberInput[] =>
  people.map((person, index) => ({ person, role: index === 0 ? 'owner' : 'member' }));

/** [thing, the day and time it was ticked, who ticked it (null: somebody who has left)] */
type Row = [itemId: string, at: string, by: GroupPerson | null];

export function listOf(groupId: string, listId: CollectionId, rows: Row[]): GroupListInput {
  const { id, title, kind, formId, wording, items } = sampleCollections.find((one) => one.id === listId)!;
  return {
    groupId,
    list: { id, title, kind, formId, wording, items },
    ticks: Object.fromEntries(rows.map(([itemId, at, by]) => [itemId, { by, at: `${at}:00.000Z` }])),
  };
}

const group = (
  id: GroupCase['id'], about: string, name: string, members: GroupMemberInput[], lists: (groupId: string) => GroupListInput[],
): GroupCase => ({
  id,
  about,
  input: {
    period: yearPeriod(YEAR, NOW, ZONE),
    group: { id: `group-${id}`, name },
    members,
    lists: lists(`group-${id}`),
    me: ME.id,
    now: NOW,
    timeZone: ZONE,
  },
});

/** Three people and a list of pubs, with nothing ticked since last year. */
export const emptyGroup = group('emptyGroup', 'Three people, a list of pubs, and nothing ticked this year.', 'Sunday pub walk', joined(PRIYA, JOSS, ME), (id) => [
  listOf(id, 'pubs', [
    ['the-blackfriar', '2025-11-22T19:00', JOSS],
    ['the-lamb', '2025-08-08T18:00', PRIYA],
  ]),
]);

/** A group nobody else has joined yet. */
export const groupOfOne = group('groupOfOne', 'A group of one: two fells, both their own.', 'Fells, eventually', joined(ME), (id) => [
  listOf(id, 'fells', [
    ['catbells', '2026-05-16T11:20', ME],
    ['latrigg', '2026-07-04T15:00', ME],
  ]),
]);

/** Two members; every tick this year is Rachel's. */
export const oneDidItAll = group('oneDidItAll', 'Two members, and every tick this year is the other one’s.', 'Rachel and you', joined(RACHEL, ME), (id) => [
  listOf(id, 'films', [
    ['dune', '2026-01-17T21:30', RACHEL],
    ['past-lives', '2026-02-14T21:00', RACHEL],
    ['barbie', '2026-03-21T20:15', RACHEL],
    ['parasite', '2026-05-09T21:45', RACHEL],
    ['aftersun', '2026-07-25T21:10', RACHEL],
    ['arrival', '2026-10-03T20:40', RACHEL],
    ['perfect-days', '2026-11-28T20:30', RACHEL],
  ]),
  listOf(id, 'pubs', [
    ['the-harp', '2026-03-14T20:30', RACHEL],
    ['the-george', '2026-08-01T15:00', RACHEL],
  ]),
]);

/** Three things between two of three members. */
export const thinGroup = group('thinGroup', 'Three members; three fells between two of them.', 'Fell club', joined(PRIYA, JOSS, ME), (id) => [
  listOf(id, 'fells', [
    ['catbells', '2026-05-16T11:20', PRIYA],
    ['latrigg', '2026-07-04T15:00', JOSS],
    ['helvellyn', '2026-10-10T12:40', PRIYA],
  ]),
]);

/**
 * Four members and four lists: pubs most Sundays through the winter, a weekend
 * in the Lakes in June that three of them ticked things on, one who travels and
 * one who watches films. One tick is by somebody who has since left, and one
 * person has been asked and has not joined.
 */
export const richGroup = group(
  'richGroup',
  'Four members, four lists, thirty things: pubs, fells, countries and films.',
  'The Sunday lot',
  [...joined(PRIYA, JOSS, TOMASZ, ME), { person: OLA, role: 'invited' }],
  (id) => [
    listOf(id, 'pubs', [
      ['ye-olde-mitre', '2025-05-16T17:30', JOSS],
      ['the-lamb', '2025-08-08T18:00', PRIYA],
      ['the-blackfriar', '2025-11-22T19:00', JOSS],
      ['the-george', '2026-01-11T15:00', JOSS],
      ['lamb-and-flag', '2026-01-18T14:30', JOSS],
      ['the-harp', '2026-01-25T16:00', PRIYA],
      ['the-anchor', '2026-02-01T14:00', JOSS],
      ['the-mayflower', '2026-02-08T13:30', JOSS],
      ['the-grapes', '2026-02-15T15:15', ME],
      ['the-dove', '2026-02-22T14:45', JOSS],
      ['the-flask', '2026-03-01T15:00', PRIYA],
      ['the-holly-bush', '2026-06-06T19:30', JOSS],
      ['the-spaniards-inn', '2026-06-06T17:00', TOMASZ],
      ['the-prospect-of-whitby', '2026-09-13T15:00', JOSS],
      ['the-ten-bells', '2026-11-08T16:00', null],
    ]),
    listOf(id, 'fells', [
      ['scafell-pike', '2025-08-17T12:45', PRIYA],
      ['catbells', '2026-04-04T10:30', PRIYA],
      ['latrigg', '2026-04-05T15:30', PRIYA],
      ['skiddaw', '2026-06-06T11:00', PRIYA],
      ['blencathra', '2026-06-07T11:40', PRIYA],
      ['helvellyn', '2026-08-15T12:10', PRIYA],
      ['great-gable', '2026-08-16T13:20', ME],
      ['haystacks', '2026-09-19T13:00', PRIYA],
    ]),
    listOf(id, 'countries', [
      ['peru', '2024-03-03T09:00', TOMASZ],
      ['portugal', '2026-03-14T11:00', TOMASZ],
      ['iceland', '2026-05-02T10:00', TOMASZ],
      ['japan', '2026-07-20T08:00', TOMASZ],
      ['new-zealand', '2026-10-30T07:30', TOMASZ],
      ['france', '2026-12-05T12:00', ME],
    ]),
    listOf(id, 'films', [
      ['arrival', '2026-03-14T21:30', ME],
      ['past-lives', '2026-04-24T21:00', ME],
      ['perfect-days', '2026-05-15T20:45', ME],
      ['the-holdovers', '2026-10-02T21:15', ME],
      ['paddington-2', '2026-12-20T16:00', PRIYA],
      ['aftersun', '2026-12-27T21:00', ME],
    ]),
  ],
);

export const GROUPS: readonly GroupCase[] = [emptyGroup, groupOfOne, oneDidItAll, thinGroup, richGroup];
