/**
 * The lists in the sample Wrapped, and what was done on them. The year is made
 * up for the sample, and so are the restaurants, names and all, on purpose.
 *
 * The hills, waters, walks, countries, films and books are real, and what is
 * said of them is ordinary fact: heights and capitals as in the ready-made
 * lists (Wikidata), areas of water the figures commonly given, rounded, and
 * running times the usual ones, which may be a minute or two out. A water being
 * here is not advice that it is safe or permitted to swim in.
 *
 * What is done has a week, a day and a time and never a date ("28 sun 11:00"),
 * so that the year has the same shape whichever year it is told of. Nothing is
 * later than week 47: see `index.ts`. A "-1" in front is the year before.
 */
import type { Collection, Item, Sentiment } from '@/core/types';

export interface SampleRow extends Omit<Item, 'id'> {
  when?: string;
  how?: Sentiment;
}

export interface SampleList extends Omit<Collection, 'items' | 'ranked'> {
  /** Within loved, liked and meh, best first. What has no `when` is still to do, the first of it next. */
  rows: SampleRow[];
}

const film = (title: string, year: number, minutes: number, when?: string, how?: Sentiment): SampleRow => ({ title, facts: { year, minutes }, when, how });
const hill = (title: string, heightM: number, lat: number, lng: number, when?: string, how?: Sentiment): SampleRow => ({ title, facts: { heightM }, lat, lng, when, how });
const water = (title: string, areaKm2: number, lat: number, lng: number, when?: string, how?: Sentiment): SampleRow => ({ title, facts: { areaKm2 }, lat, lng, when, how });
const country = (title: string, group: string, lat: number, lng: number, when?: string, how?: Sentiment): SampleRow => ({ title, group, lat, lng, when, how });
const table = (title: string, group: string, when?: string, how?: Sentiment): SampleRow => ({ title, group, when, how });
const plain = (title: string, when?: string, how?: Sentiment): SampleRow => ({ title, when, how });

export const LISTS: readonly SampleList[] = [
  {
    id: 'sample-films', title: 'Old films', kind: 'queue', formId: 'cinema-tickets',
    wording: { done: 'watched', todo: 'to watch', noun: 'film' },
    rows: [
      film('Singin’ in the Rain', 1952, 103, '25 fri 20:10', 'loved'),
      film('Local Hero', 1983, 111, '35 thu 20:30', 'loved'),
      film('The Apartment', 1960, 125, '2 fri 20:15', 'loved'),
      film('Bringing Up Baby', 1938, 102, '28 sun 21:00', 'liked'),
      film('Seven Samurai', 1954, 207, '4 wed 18:50', 'liked'),
      film('Rear Window', 1954, 112, '7 tue 20:40'),
      film('Moonstruck', 1987, 102, '10 thu 21:05'),
      film('The Red Shoes', 1948, 135, '12 fri 20:00'),
      film('North by Northwest', 1959, 136, '16 wed 20:20'),
      film('Kind Hearts and Coronets', 1949, 106, '18 tue 21:10'),
      film('It Happened One Night', 1934, 105, '21 thu 20:45'),
      film('Tokyo Story', 1953, 136, '32 wed 19:55'),
      film('Paris, Texas', 1984, 145, '41 fri 20:35'),
      film('Amadeus', 1984, 160, '44 sun 19:20'),
      film('Casablanca', 1942, 102, '-1 46 fri 20:30', 'liked'),
      film('The Third Man', 1949, 104, '-1 48 fri 20:30'),
      film('Roman Holiday', 1953, 118),
      film('Some Like It Hot', 1959, 121),
      film('The Lady Vanishes', 1938, 96),
    ],
  },
  {
    id: 'sample-munros', title: 'A few Munros', kind: 'set', formId: 'contour-map',
    wording: { done: 'climbed', todo: 'to climb', noun: 'munro' },
    rows: [
      hill('Schiehallion', 1083, 56.6669, -4.1002, '20 sun 12:10', 'loved'),
      hill('Cairn Gorm', 1245, 57.1167, -3.6445, '26 sun 11:30', 'loved'),
      hill('Ben Nevis', 1345, 56.7969, -5.0037, '35 sun 12:50', 'liked'),
      hill('Ben Lawers', 1214, 56.5449, -4.2209, '23 sun 12:05', 'liked'),
      hill('Ben Lomond', 974, 56.1903, -4.633, '17 sun 11:40', 'liked'),
      hill('Beinn Ghlas', 1103, 56.536, -4.237, '23 sun 10:50'),
      hill('Bynack More', 1090, 57.1382, -3.5847, '26 sat 13:20'),
      hill('Ben Vorlich', 985, 56.3427, -4.2195, '31 sun 12:15'),
      hill('Ben Chonzie', 931, 56.4539, -3.9921, '38 sun 12:00'),
      hill('The Cairnwell', 933, 56.8795, -3.4212, '-1 31 sun 11:15'),
      hill('Ben Hope', 927, 58.4136, -4.6087),
      hill('Slioch', 981, 57.6672, -5.347),
      hill('Ben Macdui', 1309, 57.0704, -3.6691),
      hill('Mount Keen', 939, 56.9698, -2.9736),
    ],
  },
  {
    id: 'sample-waters', title: 'Lakes and lochs', kind: 'set', formId: 'water-map',
    wording: { done: 'swum', todo: 'to swim', noun: 'lake' },
    rows: [
      water('Loch Morlich', 1.2, 57.167, -3.7, '26 sun 15:40', 'liked'),
      water('Windermere', 14.7, 54.362, -2.94, '29 sat 09:30', 'liked'),
      water('Loch Tay', 26.4, 56.52, -4.13, '23 sun 16:10', 'liked'),
      water('Coniston Water', 4.7, 54.34, -3.07, '29 sun 10:00'),
      water('Bala Lake', 4.8, 52.89, -3.62, '33 sun 11:20'),
      water('Ullswater', 8.9, 54.58, -2.88, '-1 30 sat 10:00', 'liked'),
      water('Derwentwater', 5.3, 54.58, -3.14, '-1 30 sun 10:00'),
      water('Loch Lomond', 71, 56.1, -4.6),
      water('Loch Ness', 56, 57.3, -4.45),
      water('Loch Awe', 38.5, 56.3, -5.2),
      water('Loch Morar', 26.7, 56.95, -5.7),
    ],
  },
  {
    id: 'sample-countries', title: 'Countries', kind: 'set', formId: 'world-map',
    wording: { done: 'been to', todo: 'to go to', noun: 'country' },
    rows: [
      country('Japan', 'Asia', 35.6894, 139.6917, '40 sat 09:30', 'loved'),
      country('Portugal', 'Europe', 38.708, -9.139, '14 fri 15:20', 'liked'),
      country('Norway', 'Europe', 59.9133, 10.7389, '8 fri 14:10', 'liked'),
      country('Ireland', 'Europe', 53.3497, -6.2603, '-1 21 fri 13:00'),
      country('Italy', 'Europe', 41.8931, 12.4828, '-1 37 sat 16:00'),
      country('Slovenia', 'Europe', 46.0514, 14.5061),
      country('Iceland', 'Europe', 64.1475, -21.935),
      country('Morocco', 'Africa', 34.0211, -6.8414),
    ],
  },
  {
    id: 'sample-walks', title: 'Walks near home', kind: 'set', formId: 'plain',
    wording: { done: 'walked', todo: 'to walk', noun: 'walk' },
    rows: [
      plain('Jesmond Dene', '4 sun 11:10'),
      plain('Druridge Bay', '6 sun 10:45', 'liked'),
      plain('Tynemouth to Whitley Bay', '10 fri 17:15'),
      plain('Allen Banks', '11 sun 11:30'),
      plain('Hareshaw Linn', '19 sun 10:20'),
      plain('Craster to Dunstanburgh', '22 fri 18:05'),
      plain('Crag Lough', '28 sun 11:00', 'liked'),
    ],
  },
  {
    id: 'sample-suppers', title: 'Somewhere for supper', kind: 'queue', formId: 'table-map',
    wording: { done: 'eaten at', todo: 'to try', noun: 'restaurant' },
    rows: [
      table('Walnut and Thunder', 'Georgian', '12 sat 19:40', 'liked'),
      table('The Patient Lentil', 'Ethiopian', '28 sun 18:30', 'liked'),
      table('The Third Dumpling', 'Korean', '3 sat 19:15'),
      table('Paper Lemon', 'Lebanese', '7 sat 19:30'),
      table('The Loud Aubergine', 'Turkish', '18 sat 20:00'),
      table('Llama on the Landing', 'Peruvian', '34 sat 19:45'),
      table('Forty Kinds of Mint', 'Vietnamese', '39 sat 19:20'),
      table('Coconut Post Office', 'Sri Lankan', '45 sat 19:50'),
      table('The Folded Napkin', 'French', '-1 42 sat 19:30', 'liked'),
      table('Saffron and Sons', 'Persian'),
      table('The Late Pancake', 'Dutch'),
    ],
  },
  {
    id: 'sample-dishes', title: 'Cook it properly', kind: 'queue', formId: 'the-hob',
    wording: { done: 'cooked', todo: 'to cook', noun: 'dish' },
    rows: [
      plain('Mushroom pie', '5 sun 13:10', 'liked'),
      plain('Pan con tomate', '28 sun 13:30', 'liked'),
      plain('Marmalade', '6 sun 15:30', 'liked'),
      plain('Gnocchi', '21 wed 19:00', 'meh'),
      plain('Hollandaise', '12 sun 10:30', 'meh'),
      plain('Baked Alaska', '42 sun 14:20', 'meh'),
      plain('Dal, the slow way', '33 thu 18:40'),
      plain('Apple strudel', '46 sun 15:15'),
      plain('Sourdough', '-1 11 sun 09:00'),
      plain('Fish soup'),
      plain('Croissants'),
    ],
  },
  {
    id: 'sample-books', title: 'Books by the bed', kind: 'queue', formId: 'bedside-books',
    wording: { done: 'read', todo: 'to read', noun: 'book' },
    rows: [
      plain('I Capture the Castle', '37 sun 09:40', 'liked'),
      plain('A Room with a View', '28 sun 08:20', 'liked'),
      plain('The Moonstone', '3 sun 21:15'),
      plain('Cold Comfort Farm', '8 wed 22:00'),
      plain('Persuasion', '16 mon 21:30'),
      plain('Rebecca', '42 sun 21:50'),
      plain('Emma', '-1 9 sun 21:00', 'liked'),
      plain('Middlemarch', '-1 50 sun 20:30'),
      plain('Jamaica Inn'),
      plain('The Woman in White'),
    ],
  },
];
