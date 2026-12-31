import 'react-native-gesture-handler/jestSetup';

import { groupWrapped } from '@/core/wrapped';
import { emptyGroup, GROUPS } from '@/core/wrapped/__fixtures__/groups';

import { groupCards, keptBy } from '../GroupStory';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@shopify/react-native-skia', () => ({}));
jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('@/forms/testing').standingStill());

it.each(GROUPS.filter(({ id }) => id !== 'emptyGroup').map((group) => [group.id, group] as const))('has a cover, a card for each stat, and a finale (%s)', (_id, { input }) => {
  const story = groupWrapped(input);
  const cards = groupCards(story);
  expect(cards.map(({ what }) => what)).toEqual(['cover', ...story.story.map(() => 'stat'), 'finale']);
  expect(new Set(cards.map(({ id }) => id)).size).toBe(cards.length);
  for (const card of cards) expect(card.spoken).not.toBe('');
});

it('is one card when nothing was ticked', () => {
  const story = groupWrapped(emptyGroup.input);
  expect(groupCards(story)).toHaveLength(1);
  expect(groupCards({ ...story, story: [] })[0]).toMatchObject({ what: 'bare' });
});

it('says how many keep the lists, and nobody’s name', () => {
  expect([1, 2, 3, 12].map(keptBy)).toEqual(['just you, so far', 'kept by you two', 'kept by three of you', 'kept by twelve of you']);
});
