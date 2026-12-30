import {
  cleanDetails,
  cleanLink,
  cleanRecipe,
  clockFace,
  durationsIn,
  hasRecipe,
  hostOf,
  isHeading,
  isKitchenList,
  isStaple,
  numberIn,
  planShopping,
  publicDetails,
  readIngredient,
  readIngredients,
  readMethod,
  readRecipe,
  recipeFromText,
  RECIPE_LIMITS,
  sameRecipe,
  scaleQuantity,
  shoppingKey,
  shoppingName,
  takesRecipe,
  wholeNumber,
} from '..';
import { catalogue } from '@/forms/catalogue';

describe('limits', () => {
  it('cuts a recipe to what may be kept', () => {
    const recipe = cleanRecipe({
      kind: 'recipe',
      ingredients: Array.from({ length: 50 }, () => ({ quantity: '9'.repeat(60), name: 'x'.repeat(200) })),
      method: Array.from({ length: 45 }, () => 'y'.repeat(900)),
      source: 's'.repeat(400),
      serves: 100,
      prepMinutes: 0,
      cookMinutes: 90.4,
    })!;
    expect(recipe.ingredients).toHaveLength(RECIPE_LIMITS.ingredients);
    expect(recipe.ingredients[0].name).toHaveLength(120);
    expect(recipe.ingredients[0].quantity).toHaveLength(30);
    expect(recipe.method).toHaveLength(RECIPE_LIMITS.steps);
    expect(recipe.method[0]).toHaveLength(500);
    expect(recipe.source).toHaveLength(200);
    expect([recipe.serves, recipe.prepMinutes, recipe.cookMinutes]).toEqual([undefined, undefined, 90]);
  });

  it('drops blanks, junk, hidden characters and fields it does not know', () => {
    expect(
      cleanRecipe({
        kind: 'recipe',
        ingredients: [{ quantity: '  ', name: ' plain\u202e  flour ' }, { quantity: '2', name: '' }, null, 'eggs', { name: 4 }],
        method: ['  Stir. ', '', 7, null],
        serves: 'lots',
        secret: 'x',
      }),
    ).toEqual({ kind: 'recipe', ingredients: [{ name: 'plain flour' }], method: ['Stir.'] });
  });

  it('has no such thing as an empty recipe', () => {
    for (const nothing of [null, undefined, 'soup', [], {}, { kind: 'recipe', ingredients: [], method: [' '] }]) {
      expect(cleanRecipe(nothing)).toBeUndefined();
    }
    expect(cleanRecipe({ source: 'Gran' })).toEqual({ kind: 'recipe', ingredients: [], method: [], source: 'Gran' });
    expect(cleanDetails({ kind: 'film', ingredients: [{ name: 'x' }] })).toBeUndefined();
    expect(cleanDetails({ kind: 'recipe', method: ['Eat.'] })).toEqual({ kind: 'recipe', ingredients: [], method: ['Eat.'] });
  });

  it('knows a recipe to cook from, a heading, and a change', () => {
    const recipe = cleanRecipe({ method: ['Eat.'] })!;
    expect(hasRecipe({ details: recipe })).toBe(true);
    expect(hasRecipe({ details: { kind: 'recipe', ingredients: [], method: [], source: 'Gran' } })).toBe(false);
    expect(hasRecipe({})).toBe(false);
    expect([isHeading({ name: 'For the sauce:' }), isHeading({ quantity: '2', name: 'eggs:' })]).toEqual([true, false]);
    expect(sameRecipe(recipe, { method: ['Eat.'], ingredients: [], kind: 'recipe' })).toBe(true);
    expect(sameRecipe(recipe, { ...recipe, serves: 2 })).toBe(false);
    expect(sameRecipe(undefined, recipe)).toBe(false);
  });

  it('publishes how to cook it and not where it came from', () => {
    const recipe = cleanRecipe({ method: ['Eat.'], source: 'Gran', sourceUrl: 'https://example.com' })!;
    expect(publicDetails(recipe)).toEqual({ kind: 'recipe', ingredients: [], method: ['Eat.'] });
    expect(publicDetails(cleanRecipe({ source: 'Gran' }))).toBeUndefined();
    expect(publicDetails(undefined)).toBeUndefined();
  });

  it('reads whole numbers', () => {
    expect([' 4 ', 4.4, '4.5', 0, -2, 'x', NaN, '100'].map((value) => wholeNumber(value, 99))).toEqual([
      4, 4, undefined, undefined, undefined, undefined, undefined, undefined,
    ]);
  });
});

describe('links', () => {
  it.each([
    ['https://www.example.com/soup?x=1#top', 'https://www.example.com/soup?x=1#top'],
    ['http://example.com/soup', 'https://example.com/soup'],
    ['www.example.co.uk/soup', 'https://www.example.co.uk/soup'],
    ['example.com:8443/a', 'https://example.com:8443/a'],
  ])('keeps %s', (typed, kept) => expect(cleanLink(typed)).toBe(kept));

  it.each([
    'javascript:alert(1)', 'data:text/html,x', 'ftp://example.com', 'https://user:pass@example.com', 'https://localhost/x',
    'https://example.com/a b', 'https://example.com/"onload', 'my gran', '', `https://example.com/${'a'.repeat(300)}`, 5,
    'https://exam\u202eple.com',
  ])('refuses %s', (typed) => expect(cleanLink(typed)).toBeUndefined());

  it('says where one goes', () => expect(hostOf('https://www.Example.com/soup')).toBe('example.com'));
});

describe('scaling', () => {
  it.each([
    ['2', 2, '4'], ['1/2', 2, '1'], ['1 ½', 2, '3'], ['1½', 3, '4 ½'], ['1 1/2', 2, '3'], ['200 g', 2, '400 g'],
    ['200g', 0.5, '100g'], ['2-3', 2, '4-6'], ['2 to 3', 2, '4 to 6'], ['1', 0.5, '½'], ['3', 0.5, '1 ½'],
    ['1', 1.5, '1 ½'], ['2', 1 / 3, '⅔'], ['75 g', 1.5, '113 g'], ['1.5 kg', 2, '3 kg'], ['0.25 l', 3, '0.75 l'],
    ['1,000 g', 2, '2000 g'], ['1 tin', 2, '2 tins'], ['2 tins', 0.5, '1 tin'], ['1 bunch', 2, '2 bunches'],
    ['2 x 400 g tins', 2, '4 x 400 g tins'], ['1 (400 g) tin', 3, '3 (400 g) tin'], ['1 tbsp', 4, '4 tbsp'],
    ['5 ml', 0.5, '2.5 ml'], ['1 tin (400 g)', 2, '2 tins (400 g)'], ['1 small bunch', 3, '3 small bunches'], ['4', 0.75, '3'],
  ])('%s for %s times as many is %s', (quantity, factor, text) => {
    expect(scaleQuantity(quantity, factor)).toEqual({ text, scaled: true });
  });

  it.each(['a pinch', 'some', '200 g / 7 oz', '200 g (7 oz)', '0', '1/0', '', '1.2.3'])('leaves %p as it was written', (quantity) => {
    expect(scaleQuantity(quantity, 2)).toEqual({ text: quantity, scaled: false });
  });

  it('changes nothing for the same number of people, or for nonsense', () => {
    expect(scaleQuantity('1.50 kg', 1)).toEqual({ text: '1.50 kg', scaled: true });
    expect(scaleQuantity('2', 0)).toEqual({ text: '2', scaled: false });
    expect(scaleQuantity('2', NaN)).toEqual({ text: '2', scaled: false });
  });

  it('reads numbers', () => {
    expect(['1 ½', '¾', '1 1/4', '3/4', '1,5', '1,000'].map(numberIn)).toEqual([1.5, 0.75, 1.25, 0.75, 1.5, 1000]);
    expect(numberIn('two')).toBeNaN();
  });
});

describe('reading ingredients', () => {
  it.each([
    ['200g plain flour, sifted', '200g', 'plain flour, sifted'],
    ['200 g of butter', '200 g', 'butter'],
    ['2 large eggs', '2', 'large eggs'],
    ['1 ½ tsp ground cumin', '1 ½ tsp', 'ground cumin'],
    ['1/2 lemon', '1/2', 'lemon'],
    ['2-3 carrots', '2-3', 'carrots'],
    ['2 x 400g tins chopped tomatoes', '2 x 400g tins', 'chopped tomatoes'],
    ['1 (400 g) tin black beans', '1 (400 g) tin', 'black beans'],
    ['2 cloves garlic', '2 cloves', 'garlic'],
    ['2 garlic cloves', '2', 'garlic cloves'],
    ['1 litre vegetable stock', '1 litre', 'vegetable stock'],
    ['200 g/7 oz chocolate', '200 g/7 oz', 'chocolate'],
    ['a pinch of salt', 'a pinch', 'salt'],
    ['a small bunch of parsley', 'a small bunch', 'parsley'],
    ['2 tbsp. olive oil', '2 tbsp.', 'olive oil'],
    ['1 clementine', '1', 'clementine'],
    ['3 green chillies', '3', 'green chillies'],
    ['2 lemons', '2', 'lemons'],
  ])('%s', (line, quantity, name) => expect(readIngredient(line)).toEqual({ quantity, name }));

  it.each(['salt and pepper', 'juice of 1 lemon', '1-inch piece of ginger', 'For the sauce:', '500'])('%s has no quantity', (line) =>
    expect(readIngredient(line)).toEqual({ name: line }));

  it('takes off titles, bullets, numbering and blank lines', () => {
    expect(readIngredients('Ingredients:\r\n\r\n• 2 eggs\n- 200g flour\n* salt\n1. 1.5 kg beef\n[ ] milk\n▢ oil\n\n')).toEqual([
      { quantity: '2', name: 'eggs' },
      { quantity: '200g', name: 'flour' },
      { name: 'salt' },
      { quantity: '1.5 kg', name: 'beef' },
      { name: 'milk' },
      { name: '▢ oil' },
    ]);
  });

  it('divides a single cell, but not one ingredient and how to prepare it', () => {
    expect(readIngredients('2 eggs; 200 g flour, sifted; milk').map(({ name }) => name)).toEqual(['eggs', 'flour, sifted', 'milk']);
    expect(readIngredients('eggs, flour, milk')).toHaveLength(3);
    expect(readIngredients('1 onion, peeled, finely chopped')).toEqual([{ quantity: '1', name: 'onion, peeled, finely chopped' }]);
    expect(readIngredients('')).toEqual([]);
  });
});

describe('reading a method', () => {
  it('strips numbering and titles', () => {
    expect(readMethod('Method\n1. Chop.\n2) Fry.\nStep 3: Eat.')).toEqual(['Chop.', 'Fry.', 'Eat.']);
    expect(readMethod('- Chop.\n- Fry.')).toEqual(['Chop.', 'Fry.']);
    expect(readMethod('Chop.\n\nFry for 5 minutes.')).toEqual(['Chop.', 'Fry for 5 minutes.']);
  });

  it('puts wrapped steps and steps under their numbers back together', () => {
    expect(readMethod('1. Chop the\nonions.\n2. Fry them\nslowly.')).toEqual(['Chop the onions.', 'Fry them slowly.']);
    expect(readMethod('Step 1\nChop.\nStep 2\nFry.')).toEqual(['Chop.', 'Fry.']);
  });

  it('divides a numbered method kept in one cell', () => {
    expect(readMethod('1. Chop the onions. 2. Fry them for 10 minutes. 3. Eat.')).toEqual([
      'Chop the onions.', 'Fry them for 10 minutes.', 'Eat.',
    ]);
  });

  it('leaves a quantity at the start of a step alone', () => {
    expect(readMethod('200 g of flour goes in.\n2 eggs next.')).toEqual(['200 g of flour goes in.', '2 eggs next.']);
  });

  it('divides a step that is too long after a sentence, losing nothing', () => {
    const sentence = `${'word '.repeat(40).trim()}.`;
    const steps = readMethod([sentence, sentence, sentence, sentence].join(' '));
    expect(steps).toHaveLength(2);
    expect(steps.every((step) => step.length <= 500 && step.endsWith('.'))).toBe(true);
    expect(steps.join(' ').split(' ')).toHaveLength(160);
  });
});

describe('reading a whole recipe', () => {
  it('finds the parts by their titles', () => {
    const { recipe, over } = readRecipe(`My nan's soup, the best there is
Serves 4
Prep time: 10 mins
Cooking time: 1 hr 30 mins
Ingredients
- 2 onions
- 1 litre stock
Method
1. Fry the onions.
2. Add the stock.
Source: Nan
https://example.com/soup`);
    expect(recipe).toEqual({
      kind: 'recipe', serves: 4, prepMinutes: 10, cookMinutes: 90, source: 'Nan', sourceUrl: 'https://example.com/soup',
      ingredients: [{ quantity: '2', name: 'onions' }, { quantity: '1 litre', name: 'stock' }],
      method: ['Fry the onions.', 'Add the stock.'],
    });
    expect(over).toEqual({ ingredients: 0, steps: 0 });
  });

  it('does its best without titles, and says what did not fit', () => {
    expect(readRecipe('2 eggs\nsalt\nBeat the eggs with the salt.\nFry them.').recipe).toEqual({
      kind: 'recipe', ingredients: [{ quantity: '2', name: 'eggs' }, { name: 'salt' }],
      method: ['Beat the eggs with the salt.', 'Fry them.'],
    });
    expect(readRecipe('1. Chop the onions finely now.\n2. Fry them.').recipe?.method).toHaveLength(2);
    expect(readRecipe(Array.from({ length: 45 }, (_, at) => `${at + 1} eggs`).join('\n')).over.ingredients).toBe(5);
    expect(readRecipe('  \n ').recipe).toBeUndefined();
  });
});

describe('recipeFromText', () => {
  it('takes the cells of a spreadsheet', () => {
    expect(
      recipeFromText({
        ingredients: '2 eggs\n200 g flour', method: '1. Mix.\n2. Bake.', serves: '4 people', prepMinutes: '15', cookMinutes: '1 hour',
        source: 'Book', sourceUrl: 'nonsense',
      }),
    ).toEqual({
      kind: 'recipe', serves: 4, prepMinutes: 15, cookMinutes: 60, source: 'Book',
      ingredients: [{ quantity: '2', name: 'eggs' }, { quantity: '200 g', name: 'flour' }], method: ['Mix.', 'Bake.'],
    });
    expect(recipeFromText({ ingredients: '', method: ' ' })).toBeUndefined();
    expect(recipeFromText({ method: 'Eat.', serves: 2, cookMinutes: 5 })).toMatchObject({ serves: 2, cookMinutes: 5 });
  });
});

describe('durations', () => {
  it.each<[string, number[]]>([
    ['Simmer for 10 minutes.', [600]],
    ['Fry for 2-3 mins, then rest for 1 hour.', [120, 3600]],
    ['Bake for 1 hour 30 minutes', [5400]],
    ['Roast for 1½ hours', [5400]],
    ['Leave for half an hour', [1800]],
    ['Boil for an hour and a half', [5400]],
    ['Whisk for 30 seconds', [30]],
    ['A 10-minute rest', [600]],
    ['Bake 25 to 30 minutes', [1500]],
    ['Stir every 10 minutes for 2 hours', [7200]],
    ['Cook 5 minutes, turn, cook 5 minutes', [300]],
    ['Heat the oven to 200C and add 2 mangoes and 300 ml water', []],
    ['Chill for 48 hours', []],
  ])('%s', (step, seconds) => expect(durationsIn(step).map((one) => one.seconds)).toEqual(seconds));

  it('keeps the words as written', () => expect(durationsIn('Fry for 10-12 minutes more')[0].text).toBe('10-12 minutes'));
  it('tells the time left', () => expect([545, 4800, 0.2, -3].map(clockFace)).toEqual(['9:05', '1:20:00', '0:01', '0:00']));
});

describe('shopping', () => {
  it('names what is bought', () => {
    expect(['onions, finely sliced', 'black beans (drained)', 'lemon wedges to serve', 'Greek yoghurt'].map(shoppingName)).toEqual([
      'Onions', 'Black beans', 'Lemon wedges', 'Greek yoghurt',
    ]);
    expect(shoppingKey('2 large Tomatoes'.slice(2))).toBe(shoppingKey('tomato, chopped'));
    expect(shoppingKey('red onion')).not.toBe(shoppingKey('onion'));
    expect(['Salt', 'cold water', 'freshly ground black pepper', 'red pepper', 'salted butter', 'watercress'].map(isStaple)).toEqual([
      true, true, true, false, false, false,
    ]);
  });

  it('never writes the same thing twice', () => {
    expect(
      planShopping(
        [
          { quantity: '2', name: 'onions, sliced' }, { quantity: '50 g', name: 'butter' }, { quantity: '1 tbsp', name: 'butter, melted' },
          { name: 'milk' }, { quantity: '6', name: 'eggs' }, { quantity: '1', name: 'egg, beaten' },
        ],
        [
          { id: 'o', title: 'Onions', status: 'todo' }, { id: 'e', title: 'Eggs', status: 'done' },
          { id: 'm', title: 'Milk', status: 'done' }, { id: 'm2', title: 'milk', status: 'todo' },
        ],
      ),
    ).toEqual({
      add: [{ title: 'Butter', quantity: '50 g + 1 tbsp' }],
      back: [{ id: 'e', title: 'Eggs' }],
      waiting: ['Onions', 'milk'],
    });
  });
});

describe('which lists are cooked from', () => {
  const list = (noun: string, title = 'A list', change = {}) => ({
    title, kind: 'queue' as const, formId: 'plain' as const, wording: { noun, done: 'done', todo: 'to do' }, ...change,
  });
  it('goes by the noun, then the title, then the menu', () => {
    expect(isKitchenList(list('recipe'))).toBe(true);
    expect(isKitchenList(list('Sunday supper'))).toBe(true);
    expect(isKitchenList(list('thing', 'Curries to try'))).toBe(true);
    expect(isKitchenList(list('thing', 'Rachel', { formId: 'chalkboard-menu' }))).toBe(true);
    expect(isKitchenList(list('film', 'Kitchen', { formId: 'chalkboard-menu' }))).toBe(false);
    expect(isKitchenList(list('thing'))).toBe(false);
    expect(isKitchenList(list('food', 'Food', { kind: 'checklist' }))).toBe(false);
  });
  it('knows every form that was drawn for cooking, not only the menu', () => {
    expect(isKitchenList(list('thing', 'Rachel', { formId: 'the-hob' }))).toBe(true);
    expect(isKitchenList(list('film', 'Kitchen', { formId: 'the-hob' }))).toBe(false);
    expect(isKitchenList(list('thing', 'Rachel', { formId: 'end-credits' }))).toBe(false);
    // Whatever form the catalogue suggests for recipes is one the rule knows about.
    const forRecipes = Object.values(catalogue).filter(({ topics, alsoAtHome }) => [...topics, ...(alsoAtHome ?? [])].includes('recipe'));
    expect(forRecipes.map(({ id }) => id)).toContain('the-hob');
    for (const { id } of forRecipes) expect(isKitchenList(list('thing', 'Rachel', { formId: id }))).toBe(true);
  });
  it('keeps the page of an item that has a recipe', () => {
    expect(takesRecipe(list('film'), { details: {} })).toBe(true);
    expect(takesRecipe(list('film'), {})).toBe(false);
  });
});
