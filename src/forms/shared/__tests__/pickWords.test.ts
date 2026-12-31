import { sampleCollections } from '@/data/sample';

import { pickWords } from '../pickWords';

const of = (noun: string, todo = 'to see') => pickWords({ wording: { noun, todo, done: 'seen' } });

test('uses the list’s own word, with the right a or an', () => {
  const said = Object.fromEntries(sampleCollections.map((one) => [one.id, pickWords(one).full]));
  expect(said).toMatchObject({
    films: 'Pick a film for me', countries: 'Pick a country for me', gifts: 'Pick an idea for me', swims: 'Pick a swim for me',
    tv: 'Pick a series for me', restaurants: 'Pick a place for me', shopping: 'Pick an item for me',
  });
  expect(['album', 'hour', 'university', 'umbrella', 'unusual pub', 'one-pot'].map((noun) => of(noun).short)).toEqual([
    'Pick an album', 'Pick an hour', 'Pick a university', 'Pick an umbrella', 'Pick an unusual pub', 'Pick a one-pot',
  ]);
});

test('takes one, where the word is for several', () => {
  expect(['films', 'countries', 'movies', 'churches', 'series', 'glass', 'people'].map((noun) => of(noun).full)).toEqual([
    'Pick a film for me', 'Pick a country for me', 'Pick a movie for me', 'Pick a church for me',
    'Pick a series for me', 'Pick a glass for me', 'Pick a person for me',
  ]);
});

test('says “one” for no word, a vague one or a very long one', () => {
  for (const noun of ['', '  ', 'thing', 'things', 'swimming spot in Wales']) expect(of(noun).full).toBe('Pick one for me');
  expect(of('swimming spot')).toMatchObject({ full: 'Pick a swimming spot for me', short: 'Pick a swimming spot' });
  expect(of('climbing centre')).toMatchObject({ full: 'Pick a climbing centre for me', short: 'Pick one' });
});

test('reads out what it says, and has a form for what is done', () => {
  expect(of('film', 'to watch')).toMatchObject({ spoken: 'Pick a film for me', again: 'Pick a film to watch again' });
  expect(of('ground', 'need').again).toBe('Pick a ground to do again');
});
