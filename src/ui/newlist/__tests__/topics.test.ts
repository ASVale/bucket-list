import { sampleCollections } from '@/data/sample';
import { suggestForm } from '@/forms/catalogue';

import {
  ANY_TOPIC,
  cleanWord,
  formForName,
  QUICK_STARTS,
  readTopic,
  settle,
  styleReason,
  topicById,
  TOPICS,
  withArticle,
  WORD_LIMIT,
  wordingChoices,
  type Choices,
} from '../topics';

const blank: Choices = { title: '', topicId: null, kind: null, ranked: null, wording: null, formId: null };

describe('readTopic', () => {
  test.each([
    ['Films with Rachel', 'films'],
    ['BOOKS', 'books'],
    ['London pubs', 'pubs'],
    ['Weekly shop', 'shopping'],
    ['Cafés in Leeds', 'restaurants'],
    ['Flumph wibble', 'any'],
    ['', 'any'],
    ['Republic', 'any'],
  ])('"%s" is about %s', (title, id) => {
    expect(readTopic(title).id).toBe(id);
  });
});

describe('topics', () => {
  test('no word points to two topics', () => {
    const words = TOPICS.flatMap((topic) => topic.words);
    expect(new Set(words).size).toBe(words.length);
  });

  test('every word offered fits, and every stand-in list exists', () => {
    const samples = sampleCollections.map((sample) => sample.id);
    for (const topic of [...TOPICS, ANY_TOPIC]) {
      for (const { done, todo, noun } of topic.wordings) {
        for (const word of [done, todo, noun]) expect(cleanWord(word, '')).toBe(word);
      }
      if (topic.sampleId) expect(samples).toContain(topic.sampleId);
    }
  });

  test('a quick start reads as its own topic', () => {
    for (const start of QUICK_STARTS) {
      expect(topicById(start.topicId)).toBeDefined();
      expect(readTopic(start.title).id).toBe(start.topicId);
    }
  });
});

describe('formForName', () => {
  test('no ready-written name leads to the plain style', () => {
    expect(QUICK_STARTS.filter(({ title }) => formForName(title) === 'plain')).toEqual([]);
  });

  test('a topic no style claims has one of its own', () => {
    expect(formForName('Things to pack')).toBe('fridge-pad');
    expect(formForName('Gigs I have been to')).toBe('cinema-tickets');
    expect(formForName('Comics')).toBe('bedside-books');
    expect(formForName('Flumph wibble')).toBe('plain');
  });
});

describe('styleReason', () => {
  test('explains a suggestion, and stays quiet without one', () => {
    expect(styleReason('Films to watch')).toBe('because it sounds like films');
    expect(styleReason('Books to read')).toBe('because it sounds like books');
    expect(styleReason('Flumph')).toBeNull();
    // "club" is a football word, but this is a list of books.
    expect(styleReason('Book club')).toBe('because it sounds like books');
  });
});

describe('words', () => {
  test('are tidied, cut to length and never blank', () => {
    expect(cleanWord('  seen \n it ', 'x')).toBe('seen it');
    expect(cleanWord('   ', 'watched')).toBe('watched');
    expect([...cleanWord('a'.repeat(50), 'x')]).toHaveLength(WORD_LIMIT);
  });

  test('choices lead with the topic, keep its noun and do not repeat', () => {
    const choices = wordingChoices(topicById('films')!);
    expect(choices.map((one) => one.done)).toEqual(['watched', 'seen', 'done', 'been']);
    expect(new Set(choices.map((one) => one.noun))).toEqual(new Set(['film']));
    expect(wordingChoices(topicById('jobs')!).filter((one) => one.done === 'done')).toHaveLength(1);
  });

  test('article', () => {
    expect([withArticle('film'), withArticle('item')]).toEqual(['a film', 'an item']);
  });
});

describe('settle', () => {
  test('follows the name until something is chosen', () => {
    expect(settle({ ...blank, title: ' Pubs  to visit ' })).toMatchObject({
      title: 'Pubs to visit',
      kind: 'set',
      ranked: true,
      formId: 'beer-mats',
      wording: { done: 'visited', todo: 'to visit', noun: 'pub' },
    });
  });

  test('a choice survives the name changing', () => {
    const settled = settle({ ...blank, title: 'Books', kind: 'record', ranked: false, formId: 'water-vials' });
    expect(settled).toMatchObject({ kind: 'record', ranked: false, formId: 'water-vials' });
    expect(settled.suggestedForm).toBe(suggestForm('Books'));
  });
});
