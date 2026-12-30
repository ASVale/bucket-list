import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { RecipeDetails } from '@/core';
import { useStore } from '@/state/store';

import { CookRecipe } from '../CookRecipe';
import { EditRecipe } from '../EditRecipe';
import { useKitchen } from '../kitchen';
import { RecipePage } from '../RecipePage';
import { ShopFromRecipe } from '../ShopFromRecipe';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true, dismissTo: jest.fn() };
const mockLeave = { prevented: false, attempt: null as (() => void) | null, allowed: jest.fn() };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  usePreventRemove: (prevented: boolean, onTry: (how: { repeat: () => void }) => void) => {
    mockLeave.prevented = prevented;
    mockLeave.attempt = () => onTry({ repeat: mockRouter.back });
    return mockLeave.allowed;
  },
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => {}), deactivateKeepAwake: jest.fn(async () => {}) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock('@/theme/loading', () => ({ useFontsReady: () => true }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('@/forms/shared/Grain', () => ({ Grain: () => null }));
jest.mock('../../sketch/Sketch', () => ({ Sketch: () => null }));
jest.mock('../../layout', () => ({ useLayout: () => ({ size: 'compact', width: 393, height: 852, landscape: false, gutter: 16 }) }));
jest.mock('react-native-gesture-handler', () => ({ GestureDetector: ({ children }: { children: unknown }) => children, usePanGesture: () => ({}) }));
jest.mock('react-native-worklets', () => ({ scheduleOnRN: jest.fn() }));
// Dragging needs native code; the lines themselves do not.
jest.mock('react-native-sortables', () => {
  const { createElement, Fragment } = jest.requireActual<typeof import('react')>('react');
  const Grid = ({ data, renderItem }: { data: { key: string }[]; renderItem: (at: object) => unknown }) =>
    createElement(Fragment, null, ...data.map((item, index) => createElement(Fragment, { key: item.key }, renderItem({ item, index }) as never)));
  return { __esModule: true, default: { Grid, Handle: () => null } };
});
jest.mock('react-native-reanimated', () => {
  const { useRef } = jest.requireActual<typeof import('react')>('react');
  const { View, ScrollView, Text } = jest.requireActual<typeof import('react-native')>('react-native');
  const entering = { duration: () => undefined };
  return {
    __esModule: true,
    default: { View, ScrollView, Text },
    FadeIn: entering,
    FadeInDown: entering,
    useReducedMotion: () => true,
    useSharedValue: (first: number) => useRef({ value: first, set: () => {}, get: () => first }).current,
    useAnimatedStyle: () => ({}),
    useAnimatedRef: () => useRef(null),
    withSpring: (to: number) => to,
    withTiming: (to: number) => to,
  };
});

const RECIPE: RecipeDetails = {
  kind: 'recipe', serves: 2, prepMinutes: 10, cookMinutes: 20,
  ingredients: [{ quantity: '200 g', name: 'flour' }, { quantity: 'a splash of', name: 'milk' }, { name: 'salt' }],
  method: ['Whisk it together.', 'Fry for 2 minutes on each side.'],
  source: 'Gran', sourceUrl: 'https://www.example.com/pancakes',
};
const store = useStore.getState;
let listId: string;
let itemId: string;

const press = (name: string | RegExp) => fireEvent.press(screen.getAllByRole('button', { name }).at(-1)!);
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const kept = () => store().trackers[listId].customItems.find((item) => item.id === itemId)?.details as RecipeDetails | undefined;

beforeEach(() => {
  jest.clearAllMocks();
  useStore.setState({ hydrated: true });
  useKitchen.setState({ cooking: {}, timers: [] });
  listId = store().createList({
    title: 'Suppers', kind: 'queue', formId: 'chalkboard-menu', ranked: true, wording: { done: 'cooked', todo: 'to cook', noun: 'recipe' }, items: ['Pancakes'],
  })!;
  itemId = store().trackers[listId].customItems[0].id;
});
const withRecipe = () => store().setRecipe(listId, itemId, RECIPE);

describe('the recipe page', () => {
  it('invites a recipe that has not been written', async () => {
    await render(<RecipePage listId={listId} itemId={itemId} />);
    expect(screen.getByText('How do you make this one?')).toBeTruthy();
    await press('Write it out');
    expect(mockRouter.push).toHaveBeenCalledWith(`/list/${listId}/recipe/${itemId}/edit`);
  });

  it('works the amounts out for more people and leaves what is kept alone', async () => {
    withRecipe();
    await render(<RecipePage listId={listId} itemId={itemId} />);
    expect(screen.getByLabelText('200 g flour')).toBeTruthy();
    await press('One person more');
    await press('One person more');
    expect(screen.getByLabelText('400 g flour')).toBeTruthy();
    expect(screen.getByLabelText('a splash of milk, amount as written')).toBeTruthy();
    expect(kept()).toEqual(RECIPE);
    await press('Back to 2');
    expect(screen.getByLabelText('200 g flour')).toBeTruthy();
  });

  it('says where a link goes, and goes nowhere by itself', async () => {
    withRecipe();
    await render(<RecipePage listId={listId} itemId={itemId} />);
    expect(screen.getByRole('link', { name: 'Open example.com in your browser' })).toBeTruthy();
  });

  it('says so when there is no such dish', async () => {
    await render(<RecipePage listId={listId} itemId="nothing" />);
    expect(screen.getByText('This card is blank')).toBeTruthy();
  });
});

describe('writing a recipe', () => {
  it('writes one from nothing', async () => {
    await render(<EditRecipe listId={listId} itemId={itemId} />);
    await type('Feeds, people', '4 people');
    await press('The first ingredient');
    await type('Ingredient 1, what it is', '200 g flour');
    await press('The first step');
    await type('Step 1', 'Whisk it.\nRest it.');
    await press('Save the recipe');
    expect(kept()).toEqual({ kind: 'recipe', serves: 4, ingredients: [{ quantity: '200 g', name: 'flour' }], method: ['Whisk it.', 'Rest it.'] });
    expect(mockLeave.allowed).toHaveBeenCalled();
  });

  it('tells several ingredients pasted into one line apart', async () => {
    await render(<EditRecipe listId={listId} itemId={itemId} />);
    await press('The first ingredient');
    await type('Ingredient 1, what it is', '• 2 eggs\n• 200 g flour\nmilk');
    await press('Save the recipe');
    expect(kept()?.ingredients).toEqual([{ quantity: '2', name: 'eggs' }, { quantity: '200 g', name: 'flour' }, { name: 'milk' }]);
  });

  it('asks to make a ready-made set your own before anything on it is changed', async () => {
    const id = store().addList({
      id: 'set-of-suppers', title: 'Ten suppers', kind: 'set', formId: 'chalkboard-menu', ranked: false,
      wording: { done: 'cooked', todo: 'to cook', noun: 'dish' }, items: [{ id: 'pie', title: 'Pie' }],
    });
    await render(<EditRecipe listId={id} itemId="pie" />);
    expect(screen.queryByRole('button', { name: 'Save the recipe' })).toBeNull();
    await press('Make it my own');
    expect(screen.getByRole('button', { name: 'Save the recipe' })).toBeTruthy();
    expect(store().meta[id].fixed).toBe(false);
  });

  it('moves lines, takes them off and puts them back', async () => {
    withRecipe();
    await render(<EditRecipe listId={listId} itemId={itemId} />);
    await fireEvent(screen.getByLabelText('Step 2'), 'focus');
    await press('Move step 2 up');
    expect(screen.getByLabelText('Step 1').props.value).toBe(RECIPE.method[1]);
    await fireEvent(screen.getByLabelText('Ingredient 1, what it is'), 'focus');
    await press('Take off flour');
    expect(screen.getByLabelText('Ingredient 1, what it is').props.value).toBe('milk');
    await press('Put it back');
    expect(screen.getByLabelText('Ingredient 1, what it is').props.value).toBe('flour');
  });

  it('asks before losing what was written, and only then', async () => {
    withRecipe();
    await render(<EditRecipe listId={listId} itemId={itemId} />);
    expect(mockLeave.prevented).toBe(false);
    await type('Step 1', 'Something else.');
    expect(mockLeave.prevented).toBe(true);
    await act(async () => mockLeave.attempt?.());
    expect(screen.getByText('Leave without saving?')).toBeTruthy();
    await press('Leave it');
    expect(mockRouter.back).toHaveBeenCalled();
    expect(kept()).toEqual(RECIPE);
  });

  it('will not keep a link that is not https', async () => {
    withRecipe();
    await render(<EditRecipe listId={listId} itemId={itemId} />);
    await type('A link to the recipe', 'javascript:alert(1)');
    await press('Save the recipe');
    expect(screen.getByText('The link can’t be kept. Change it, or take it out.')).toBeTruthy();
    expect(kept()).toEqual(RECIPE);
  });

  it('takes a pasted recipe in place of what is there', async () => {
    withRecipe();
    await render(<EditRecipe listId={listId} itemId={itemId} paste />);
    await type('Paste here', 'Serves 6\nIngredients\n- 3 eggs\n- 50 g butter\nMethod\n1. Beat.\n2. Fry.');
    expect(screen.getByText('That makes two ingredients and two steps.')).toBeTruthy();
    await press('Put it in place of what’s there');
    await press('Save the recipe');
    expect(kept()).toMatchObject({ serves: 6, ingredients: [{ quantity: '3', name: 'eggs' }, { quantity: '50 g', name: 'butter' }], method: ['Beat.', 'Fry.'], source: 'Gran' });
  });

  it('throws a recipe away only once asked', async () => {
    withRecipe();
    await render(<EditRecipe listId={listId} itemId={itemId} />);
    await press('Throw this recipe away');
    expect(kept()).toEqual(RECIPE);
    await press('Throw it away');
    expect(kept()).toBeUndefined();
  });
});

describe('cooking', () => {
  it('goes from the cupboard to cooked', async () => {
    withRecipe();
    await render(<CookRecipe listId={listId} itemId={itemId} />);
    await fireEvent.press(screen.getByRole('checkbox', { name: '200 g flour' }));
    expect(screen.getByText('For 2 people. 2 to find.')).toBeTruthy();
    await press('Start');
    expect(screen.getByText('Step 1 of 2')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Set a timer/ })).toBeNull();
    await press('Next step');
    await press('Set a timer for 2 minutes');
    expect(useKitchen.getState().timers).toMatchObject([{ title: 'Pancakes', step: 2, seconds: 120 }]);
    await press('Finish');
    await press('Cooked it');
    expect(store().trackers[listId].entries[itemId].status).toBe('done');
    expect(mockRouter.replace).toHaveBeenCalledWith(`/list/${listId}/rate/${itemId}`);
    expect(useKitchen.getState().timers).toEqual([]);
  });

  it('leaves the date of a dish cooked before alone unless told', async () => {
    withRecipe();
    store().tick(listId, itemId, new Date('2026-03-01T18:00:00Z'));
    useKitchen.setState({ cooking: { [`${listId}/${itemId}`]: { got: [], page: 3 } } });
    await render(<CookRecipe listId={listId} itemId={itemId} />);
    await press('All done');
    expect(store().trackers[listId].entries[itemId].doneAt).toBe('2026-03-01T18:00:00.000Z');
  });
});

describe('the shopping', () => {
  it('writes what is needed on the list, and nothing twice', async () => {
    withRecipe();
    const shop = store().createList({
      title: 'Big shop', kind: 'checklist', formId: 'fridge-pad', ranked: false, wording: { done: 'got', todo: 'to get', noun: 'item' }, items: ['Milk'],
    })!;
    await render(<ShopFromRecipe listId={listId} itemId={itemId} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Big shop' }));
    expect(screen.getByRole('checkbox', { name: 'Milk, a splash of, on the list already' })).toBeTruthy();
    await press('Write one thing on the list');
    expect(store().trackers[shop].customItems.map((item) => [item.title, item.facts?.qty])).toEqual([['Milk', undefined], ['Flour', '200 g']]);
    expect(screen.getByText('One thing written on')).toBeTruthy();
    await press('See the list');
    expect(mockRouter.replace).toHaveBeenCalledWith(`/list/${shop}`);
  });

  it('starts a list for someone who has none', async () => {
    withRecipe();
    await render(<ShopFromRecipe listId={listId} itemId={itemId} />);
    await fireEvent.press(screen.getByRole('radio', { name: 'A new shopping list' }));
    const before = store().order.length;
    await press(/^Write two things/);
    expect(store().order).toHaveLength(before + 1);
  });
});
