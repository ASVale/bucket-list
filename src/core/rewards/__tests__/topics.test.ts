import { sampleCollections } from '@/data/sample';

import { makeList } from '../__fixtures__/lists';
import { FACT, numericFact, topicOf, TOPICS } from '../topics';

const list = (noun: string, title = 'My list', formId: 'plain' | 'beer-mats' | 'cinema-tickets' = 'plain') =>
  makeList('l', 0, { title, formId, wording: { done: 'done', todo: 'to do', noun } });

describe('topicOf', () => {
  it('reads every sample list correctly', () => {
    expect(Object.fromEntries(sampleCollections.map((c) => [c.id, topicOf(c)]))).toMatchObject({
      films: 'film', recipes: 'recipe', countries: 'country', grounds: 'ground', pubs: 'pub', swims: 'swim',
    });
  });

  it.each([
    ['book', 'book'], ['Movie', 'film'], ['album', 'album'], ['café', 'restaurant'],
    ['national park', 'walk'], ['DIY job', 'diy'], ['present', 'gift'], ['TV series', 'series'],
  ])('knows a %s', (noun, topic) => {
    expect(topicOf(list(noun))).toBe(topic);
  });

  it('believes the noun over the title, and the title over the form', () => {
    expect(topicOf(list('book', 'Pubs in novels'))).toBe('book');
    expect(topicOf(list('thing', 'Films to see', 'beer-mats'))).toBe('film');
  });

  it('uses the form only when the noun says nothing', () => {
    expect(topicOf(list('thing', 'My list', 'beer-mats'))).toBe('pub');
    expect(topicOf(list('concert', 'My list', 'cinema-tickets'))).toBeNull();
  });

  it('does not take a theme park for a walk', () => {
    expect(topicOf(list('park', 'Theme parks'))).toBeNull();
  });

  it('lists each topic once, with words', () => {
    expect(new Set(TOPICS.map(({ topic }) => topic)).size).toBe(TOPICS.length);
    TOPICS.forEach(({ words }) => expect(words.length).toBeGreaterThan(0));
  });
});

describe('numericFact', () => {
  it('takes the first name that holds a number', () => {
    expect(numericFact({ runtime: 90 }, FACT.minutes)).toBe(90);
    expect(numericFact({ minutes: 'long', runtime: 90 }, FACT.minutes)).toBe(90);
    expect(numericFact({ minutes: NaN }, FACT.minutes)).toBeUndefined();
    expect(numericFact(undefined, FACT.minutes)).toBeUndefined();
  });
});
