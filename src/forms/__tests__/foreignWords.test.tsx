/* eslint-disable @typescript-eslint/no-require-imports -- each form is loaded after its mocks */
import { act, fireEvent, render } from '@testing-library/react-native';
import type { ComponentType } from 'react';

import { createTracker, nextUp, statsOf, toViews, type Collection, type FormId } from '@/core';

import { StageProvider } from '@/ui/shell/stage';

// Loaded here and not in a test, so that no test's time goes on loading.
import type { ListFormProps } from '../contract';
import { said, type Node } from '../testing';
import BedsideBooks from '../bedside-books';
import BeerMats from '../beer-mats';
import ChalkboardMenu from '../chalkboard-menu';
import CinemaTickets from '../cinema-tickets';
import ContourMap from '../contour-map';
import DateDueSlip from '../date-due-slip';
import DepartureBoard from '../departure-board';
import EndCredits from '../end-credits';
import FellSkyline from '../fell-skyline';
import FridgePad from '../fridge-pad';
import ParcelPile from '../parcel-pile';
import ScarfRail from '../scarf-rail';
import ShadowBoard from '../shadow-board';
import StickerAlbum from '../sticker-album';
import TableMap from '../table-map';
import TapeShelf from '../tape-shelf';
import TheHob from '../the-hob';
import WaterMap from '../water-map';
import WaterVials from '../water-vials';
import WorldMap from '../world-map';

// Each case renders a whole form. On a busy machine one can pass the default five seconds (seen 29 Dec 2026).
jest.setTimeout(30_000);

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
// In at once, so that what is painted with it is read as well.
jest.mock('@/forms/shared/typeface', () => ({ useSharedTypeface: () => require('@shopify/react-native-skia').Skia }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: new Proxy({}, { get: () => () => {} }) }));
jest.mock('react-native-gesture-handler', () => require('../testing').noGestures());
jest.mock('react-native-reanimated', () => require('../testing').standingStill());
jest.mock('@shopify/react-native-skia', () => require('../testing').drawsNothing());

/**
 * Any list can be given any style, so a form may only use its own trade's words
 * ("Swum it?", "Tonight's special") for a list that is about that trade. Here
 * each one is given lists about something else, in each state, and everything
 * it writes, paints or says aloud is read through for its trade's words.
 */
type Dress = Exclude<FormId, 'plain'>;

const FORMS: Record<Dress, ComponentType<ListFormProps>> = {
  'cinema-tickets': CinemaTickets,
  'chalkboard-menu': ChalkboardMenu,
  'departure-board': DepartureBoard,
  'sticker-album': StickerAlbum,
  'beer-mats': BeerMats,
  'water-vials': WaterVials,
  'date-due-slip': DateDueSlip,
  'shadow-board': ShadowBoard,
  'fridge-pad': FridgePad,
  'tape-shelf': TapeShelf,
  'end-credits': EndCredits,
  'the-hob': TheHob,
  'world-map': WorldMap,
  'scarf-rail': ScarfRail,
  'fell-skyline': FellSkyline,
  'water-map': WaterMap,
  'bedside-books': BedsideBooks,
  'table-map': TableMap,
  'contour-map': ContourMap,
  'parcel-pile': ParcelPile,
};

const TRADE: Record<Dress, RegExp> = {
  'cinema-tickets': /\b(films?|movies?|cinema|watch(ed|ing)?|screening|now showing|matin[ée]e|tonight|tonight’s|seats?)\b/i,
  'chalkboard-menu': /\b(recipes?|cook(ed|ing)?|dish(es)?|meals?|menu|kitchen|courses?|starters?|mains?|puddings?|specials?|tonight|tonight’s|serve[sd]?|supper|dinner|chef)\b/i,
  'departure-board': /\b(departures?|arrivals?|land(ed)?|boarding|flights?|gates?|countr(y|ies)|trips?|dep|arr|booked|return)\b/i,
  'sticker-album': /\b(football|grounds?|stadiums?|teams?|clubs?|away day|fixtures?|match(es)?)\b/i,
  'beer-mats': /\b(pubs?|pints?|beers?|rounds?|last orders|drink|drunk|tonight|bartender)\b/i,
  'water-vials': /\b(sw[iua]m(s|ming)?|waters?|lakes?|rivers?|sea|dips?|dipped)\b/i,
  'date-due-slip': /\b(books?|read(er|ing)?|unread|authors?|librar(y|ian)|librarian’s|loan|borrow|returned|returns|reserved?|shelves)\b/i,
  'shadow-board': /\b(jobs?|tools?|hammer|spanner|screwdriver|drill|saw|workshop|repairs?|do next)\b/i,
  'fridge-pad': /\b(shops?|shopping|groceries|aisles?|basket|trolley|usuals|to get|got)\b/i,
  'tape-shelf': /\b(telly|tv|television|series|episodes?|box ?sets?|watch(ed|ing)?|tonight)\b/i,
  'end-credits': /\b(films?|movies?|cinema|watch(ed|ing)?|screening|directed by|starring|tonight)\b/i,
  'the-hob': /\b(recipes?|cook(ed|ing)?|dish(es)?|meals?|kitchen|ingredients?|simmer(ing)?|plated?|supper|dinner|tonight)\b/i,
  'world-map': /\b(countr(y|ies)|trips?|travel(s|led)?|passport|abroad|visas?|flights?)\b/i,
  'scarf-rail': /\b(football|grounds?|stadiums?|teams?|clubs?|away day|fixtures?|match(es)?|kick-off)\b/i,
  'fell-skyline': /\b(fells?|peaks?|summits?|climb(ed|ing)?|walk(ed|ing)?|wainwrights?|mountains?|hills?)\b/i,
  'water-map': /\b(sw[iua]m(s|ming)?|waters?|lakes?|rivers?|sea|dips?|dipped)\b/i,
  'bedside-books': /\b(books?|read(er|ing)?|unread|authors?|chapters?|paperbacks?|bedtime)\b/i,
  'table-map': /\b(restaurants?|tables?|eat(en|ing)?|cuisines?|dinner|lunch|bookings?|waiter|tonight)\b/i,
  'contour-map': /\b(parks?|boots|ranger|trails?|rambl(e|er|ing))\b/i,
  'parcel-pile': /\b(gifts?|presents?|wrap(ped|ping)?|birthdays?|christmas|given)\b/i,
};

const LISTS = {
  pubs: { title: 'Around town', wording: { done: 'visited', todo: 'to visit', noun: 'pub' } },
  albums: { title: 'My albums', wording: { done: 'heard', todo: 'to hear', noun: 'album' } },
};
/** What each form is dressed for. */
const HOME: Record<Dress, [title: string, done: string, todo: string, noun: string]> = {
  'cinema-tickets': ['Films', 'watched', 'to watch', 'film'],
  'chalkboard-menu': ['Recipes', 'cooked', 'to try', 'recipe'],
  'departure-board': ['Countries', 'visited', 'to visit', 'country'],
  'sticker-album': ['Grounds', 'got', 'need', 'ground'],
  'beer-mats': ['Pubs', 'visited', 'to visit', 'pub'],
  'water-vials': ['Swims', 'swum', 'to swim', 'swim'],
  'date-due-slip': ['Books', 'read', 'to read', 'book'],
  'shadow-board': ['Jobs', 'done', 'to do', 'job'],
  'fridge-pad': ['Weekly shop', 'got', 'to get', 'item'],
  'tape-shelf': ['TV series', 'watched', 'to watch', 'series'],
  'end-credits': ['Films', 'watched', 'to watch', 'film'],
  'the-hob': ['Recipes', 'cooked', 'to try', 'recipe'],
  'world-map': ['Countries', 'visited', 'to visit', 'country'],
  'scarf-rail': ['Grounds', 'got', 'need', 'ground'],
  'fell-skyline': ['Fells', 'climbed', 'to climb', 'fell'],
  'water-map': ['Swims', 'swum', 'to swim', 'swim'],
  'bedside-books': ['Books', 'read', 'to read', 'book'],
  'table-map': ['Restaurants', 'eaten at', 'to try', 'restaurant'],
  'contour-map': ['National parks', 'visited', 'to visit', 'park'],
  'parcel-pile': ['Gift ideas', 'given', 'to give', 'present'],
};
const STATES = { mixed: 4, 'none done': 0, 'all done': 9, empty: 0 } as const;

const NAMES = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India'];

function propsFor(formId: Dress, list: Pick<Collection, 'title' | 'wording'>, state: keyof typeof STATES): ListFormProps {
  const collection: Collection = {
    id: 'c', kind: 'set', ranked: true, formId, ...list,
    items: (state === 'empty' ? [] : NAMES).map((title, at) => ({ id: title, title, group: at < 5 ? 'North' : at < 8 ? 'South' : undefined })),
  };
  const tracker = createTracker(collection, {
    done: collection.items.slice(0, STATES[state]).map(({ id }, at) => ({ itemId: id, doneAt: `2026-0${at + 1}-02T12:00:00Z` })),
  });
  const items = toViews(collection, tracker);
  const next = nextUp(items);
  const queue = items.filter(({ status }) => status === 'todo');
  return {
    collection,
    items,
    stats: statsOf(items),
    next,
    todo: queue,
    shortlist: queue.filter((item) => item.shortlisted),
    rest: queue.filter((item) => !item.shortlisted),
    done: items.filter(({ status }) => status === 'done').reverse(),
    actions: {
      tick: jest.fn(), untick: jest.fn(), openItem: jest.fn(), makeNext: jest.fn(), shortlist: jest.fn(), unshortlist: jest.fn(), add: jest.fn(), flip: jest.fn(), back: jest.fn(),
      pick: () => queue[1] ?? items[0] ?? null, together: jest.fn(),
    },
  };
}

/** On the label that stands in for a form nobody has built, which gives the form's own name. */
const NOT_YET = 'not built yet';

/** Whatever each form calls the control that chooses for you. */
const PICKS = /pick|spin|swing|choose|pull a card|open a packet|which one|ring|draw|shuffle/i;

/** Draws a form once and reads it; then, if asked, has it choose one and reads what it says to that. */
async function read(formId: Dress, props: ListFormProps, width: number, choose = false): Promise<string[]> {
  const Form = FORMS[formId];
  // Time is only moved on by hand: nothing here waits.
  const settle = () => act(async () => void jest.advanceTimersByTime(3000));
  const view = await render(<StageProvider width={width} height={820}><Form {...props} /></StageProvider>);
  try {
    await settle();
    const words = new Set(said(view.root as unknown as Node));
    const button = choose && view.queryAllByRole('button').find(({ props: own }) => PICKS.test(own.accessibilityLabel ?? own['aria-label'] ?? ''));
    if (button) {
      await fireEvent.press(button);
      await settle();
      said(view.root as unknown as Node).forEach((one) => words.add(one));
    }
    return [...words];
  } finally {
    await view.unmount();
  }
}

const painted: Set<string> = require('@shopify/react-native-skia').said;

beforeEach(() => void jest.useFakeTimers());
afterEach(() => void jest.useRealTimers());

describe.each(Object.keys(FORMS) as Dress[])('%s', (formId) => {
  const other = formId === 'beer-mats' ? LISTS.albums : LISTS.pubs;
  // Each state once, between them at both widths and about both topics.
  test.each([
    ['mixed', 760, other, true],
    ['mixed', 393, LISTS.albums, true],
    ['all done', 760, LISTS.albums, false],
    ['none done', 393, other, false],
    ['empty', 393, other, false],
  ] as const)('keeps its own trade out of somebody else’s list (%s, %i wide)', async (state, width, list, choose) => {
    painted.clear();
    const words = await read(formId, propsFor(formId, list, state), width, choose);
    expect(words.length).toBeGreaterThan(2);
    expect([...words, ...painted].filter((one) => TRADE[formId].test(one) && !one.includes(NOT_YET))).toEqual([]);
  });

  test('still speaks its own language at home', async () => {
    const [title, done, todo, noun] = HOME[formId];
    const words = await read(formId, propsFor(formId, { title, wording: { done, todo, noun } }, 'mixed'), 393);
    expect(words.some((one) => TRADE[formId].test(one))).toBe(true);
  });
});
