import { groupWrapped } from '@/core/wrapped';
import { emptyGroup, GROUPS, groupOfOne, oneDidItAll, richGroup, thinGroup } from '@/core/wrapped/__fixtures__/groups';

import { groupMantelOf, namesAnyone } from '../groupMantel';
import { SHELF_HOLDS } from '../mantelModel';

it.each(GROUPS.map((group) => [group.id, group] as const))('names no member anywhere on it (%s)', (_id, { input }) => {
  const said = JSON.stringify(groupMantelOf(groupWrapped(input)));
  for (const { person } of input.members) {
    for (const word of [person.id, person.displayName, ...person.displayName.split(' ')]) {
      if (word !== 'me') expect(said).not.toMatch(new RegExp(`\\b${word}\\b`));
    }
  }
});

it('finds a member in something typed, however it is written, and only as a whole word', () => {
  const members = [{ name: 'Rachel' }, { name: 'Al' }, { name: 'Zoë Hart' }];
  for (const text of ['Films with Rachel', 'RACHEL’S FILMS', 'Me & Al', 'zoë/me', 'The Harts and Hart']) expect([text, namesAnyone(text, members)]).toEqual([text, true]);
  for (const text of ['The Sunday lot', 'Alphabet', 'All of it', '🥾']) expect([text, namesAnyone(text, members)]).toEqual([text, false]);
});

it('makes no picture of nothing', () => {
  expect(groupMantelOf(groupWrapped(emptyGroup.input))).toBeNull();
});

it('puts the group’s name on the sign and one mug for each member on the shelf', () => {
  const model = groupMantelOf(groupWrapped(richGroup.input))!;
  expect(model.sign.over).toBe('The Sunday lot');
  expect(model.pieces.find(({ kind }) => kind === 'mugs')).toMatchObject({ members: 4 });
  expect(model.pieces.length).toBeLessThanOrEqual(SHELF_HOLDS);
});

it('counts the members, not the ones who ticked: a quiet member is no smaller for it', () => {
  const { members } = groupWrapped(oneDidItAll.input);
  expect(groupMantelOf(groupWrapped(oneDidItAll.input))!.pieces.find(({ kind }) => kind === 'mugs')).toMatchObject({ members: members.length });
});

it('hangs the plain sign for a year with no type, and no mugs for one alone', () => {
  expect(groupMantelOf(groupWrapped(thinGroup.input))!.sign).toMatchObject({ kind: 'year', big: '2026' });
  expect(groupMantelOf(groupWrapped(groupOfOne.input))!.pieces.some(({ kind }) => kind === 'mugs')).toBe(false);
});
