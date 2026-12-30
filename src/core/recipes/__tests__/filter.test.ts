import { recipeDetails } from '@/data/sample/recipeDetails';

import type { RecipeDetails } from '../../types';
import {
  easierFilters, ingredientNames, ingredientsIn, ingredientsOf, isRecipeFilterOn, matchRecipe, NO_RECIPE_FILTER, siftRecipes, totalMinutes,
} from '../filter';

const dish = (names: string[], prepMinutes?: number, cookMinutes?: number): { details: RecipeDetails } => ({
  details: { kind: 'recipe', prepMinutes, cookMinutes, ingredients: names.map((name) => ({ name })), method: [] },
});
const keys = (name: string) => ingredientNames(name).map(({ key }) => key);

describe('the time a dish takes', () => {
  it('is prep and cooking together, or whichever is written', () => {
    expect(totalMinutes(dish([], 10, 20))).toBe(30);
    expect(totalMinutes(dish([], undefined, 20))).toBe(20);
  });
  it('is not guessed', () => {
    expect(totalMinutes(dish(['eggs']))).toBeUndefined();
    expect(totalMinutes({})).toBeUndefined();
  });
});

describe('what an ingredient is', () => {
  it.each([
    ['onions, halved and thinly sliced', ['onion']],
    ['red onion, thinly sliced', ['onion']],
    ['spring onions, sliced', ['spring onion']],
    ['boneless lamb shoulder, cut into large pieces', ['lamb']],
    ['skinless chicken thighs, cut into strips', ['chicken']],
    ['chicken stock', ['chicken stock']],
    ['lamb or beef stock', ['lamb stock', 'beef stock']],
    ['skinless cod or haddock', ['cod', 'haddock']],
    ['naan or rice, to serve', ['naan', 'rice']],
    ['palm or light brown sugar', ['sugar']],
    ['chopped tomatoes', ['tomato']],
    ['cherry tomatoes', ['cherry tomato']],
    ['green chillies, slit', ['chilli']],
    ['red chilli, thinly sliced', ['chilli']],
    ['chilli flakes', ['chilli flake']],
    ['bay leaves', ['bay leaf']],
    ['bay leaf', ['bay leaf']],
    ['lime leaves', ['lime leaf']],
    ['butter, plus extra for the moulds', ['butter']],
    ['cold butter, cubed', ['butter']],
    ['all-butter puff pastry', ['puff pastry']],
    ['smoked paprika', ['smoked paprika']],
    ['ground cumin', ['cumin']],
    ['ground coriander', ['ground coriander']],
    ['coriander, chopped', ['coriander']],
    ['dry white wine', ['white wine']],
    ['egg whites', ['egg']],
    ['Gruyère, grated', ['gruyere']],
    ['egg yolks', ['egg']],
    ['lemon, zest only', ['lemon']],
    ['juice of 1 lemon', ['lemon']],
    ['flat-leaf parsley, chopped', ['parsley']],
    ['raw peeled prawns', ['prawn']],
    ['couscous', ['couscous']],
    ['asparagus', ['asparagus']],
    ['whole black lentils (urad dal), soaked overnight', ['black lentil']],
  ])('%s', (line, expected) => expect(keys(line)).toEqual(expected));

  it.each(['salt and black pepper', 'flaky sea salt', 'salt', 'boiling water', ''])('says nothing of %j', (line) => expect(keys(line)).toEqual([]));

  it('leaves out headings', () => {
    expect([...ingredientsOf(dish(['For the sauce:', 'butter'])).keys()]).toEqual(['butter']);
  });

  it('counts each dish once, most used first, and names it as most of them do', () => {
    const all = ingredientsIn([dish(['eggs', 'egg yolks', 'feta']), dish(['eggs']), dish(['egg']), {}]);
    expect(all).toEqual([{ key: 'egg', label: 'eggs', count: 3 }, { key: 'feta', label: 'feta', count: 1 }]);
  });

  it('makes sense of every line of the sample recipes', () => {
    const all = ingredientsIn(Object.values(recipeDetails).map((details) => ({ details })));
    expect(all.map(({ label, count }) => `${label} ${count}`)).toMatchSnapshot();
  });
});

describe('filtering', () => {
  const quick = dish(['feta', 'eggs'], 10, 5);
  const slow = dish(['feta', 'lamb'], 30, 120);
  const bare = {};
  const untimed = dish(['eggs']);

  it('lets everything through when nothing is asked', () => {
    expect(isRecipeFilterOn(NO_RECIPE_FILTER)).toBe(false);
    expect(siftRecipes([quick, bare], NO_RECIPE_FILTER)).toEqual({ fits: [quick, bare], unknown: [] });
  });
  it('by time, including the minute itself', () => {
    expect(matchRecipe(quick, { maxMinutes: 15, ingredients: [] })).toBe('yes');
    expect(matchRecipe(quick, { maxMinutes: 14, ingredients: [] })).toBe('no');
  });
  it('by all of the ingredients, or any', () => {
    expect(matchRecipe(quick, { ingredients: ['feta', 'egg'] })).toBe('yes');
    expect(matchRecipe(slow, { ingredients: ['feta', 'egg'] })).toBe('no');
    expect(matchRecipe(slow, { ingredients: ['feta', 'egg'], any: true })).toBe('yes');
  });
  it('sets aside what nobody has written down, unless it is ruled out anyway', () => {
    const filter = { maxMinutes: 20, ingredients: ['egg'] };
    expect(siftRecipes([quick, slow, bare, untimed], filter)).toEqual({ fits: [quick], unknown: [bare, untimed] });
    expect(matchRecipe(untimed, { maxMinutes: 20, ingredients: ['lamb'] })).toBe('no');
  });
  it('says what to give up when nothing fits', () => {
    const easier = easierFilters([quick, slow], { maxMinutes: 20, ingredients: ['lamb'] });
    expect(easier.map(({ drop, count }) => [drop, count])).toEqual([['time', 1], [{ ingredient: 'lamb' }, 1]]);
    expect(easierFilters([quick], { maxMinutes: 5, ingredients: [] })).toEqual([]);
  });
});
