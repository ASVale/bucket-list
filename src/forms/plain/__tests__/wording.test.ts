import { nothingHere, roundNoun, shortRoll } from '../wording';

it.each([
  ['Weekly shop', 'shop'],
  ['Christmas shopping', 'shop'],
  ['Festival packing', 'trip'],
  ['Workshop tools', 'round'],
  ['Before we leave', 'round'],
])('calls one time through "%s" a %s', (title, noun) => {
  expect(roundNoun(title)).toBe(noun);
});

const films = { done: 'watched', todo: 'to watch', noun: 'film' };

it.each([
  [{ status: 'done' }, 'Nothing watched yet'],
  [{ status: 'todo' }, 'Nothing left to watch'],
  [{ status: 'done', tag: 'horror' }, 'Nothing tagged “horror” is watched'],
  [{ status: 'todo', tag: 'horror' }, 'Nothing tagged “horror” is still to watch'],
  [{ status: 'done', group: 'Classics' }, 'Nothing under “Classics” is watched'],
  [{ status: 'done', due: 'overdue' }, 'Nothing overdue is watched'],
  [{ tag: 'horror', due: 'soon' }, 'Nothing is tagged “horror” and due soon'],
  [{ query: ' wire ' }, 'No line says “wire”'],
  [{ query: 'wire', status: 'done' }, 'Nothing watched says “wire”'],
  [{ query: 'wire', status: 'todo', tag: 'crime' }, 'Nothing tagged “crime” and still to watch says “wire”'],
] as const)('says of %j: %s', (looking, words) => {
  expect(nothingHere({ status: 'all', query: '', ...looking }, films)).toBe(words);
});

it('keeps its grammar when what is left is not "to" anything', () => {
  const grounds = { done: 'got', todo: 'need', noun: 'ground' };
  expect(nothingHere({ status: 'todo', query: '' }, grounds)).toBe('Nothing left to do');
  expect(nothingHere({ status: 'todo', query: '', group: 'League One' }, grounds)).toBe('Nothing under “League One” is still to do');
});

it('names a few and counts the rest', () => {
  expect(shortRoll(['a', 'b'])).toBe('a, b');
  expect(shortRoll(['a', 'b', 'c'], 2)).toBe('a, b, c');
  expect(shortRoll(['a', 'b', 'c', 'd'], 2)).toBe('a, b and 2 more');
  expect(shortRoll([])).toBe('');
});
