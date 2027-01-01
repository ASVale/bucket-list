import { topicOf } from '@/core/rewards/topics';

import { communityIndex } from '../community';
import { demoLists } from '../demoLists';

test('no ready-made list is in the plain style', () => {
  expect(communityIndex.length).toBeGreaterThan(37);
  expect(communityIndex.filter(({ formId }) => formId === 'plain').map(({ id }) => id)).toEqual([]);
});

test('the style a made-up person chose does not pass their list off as another topic', () => {
  const topics = Object.fromEntries(demoLists.map((list) => [list.id, topicOf(list)]));
  expect(topics).toMatchObject({
    'demo-list-days-out': null,
    'demo-list-picnic': null,
    'demo-list-rainy-sunday': 'diy',
  });
});
