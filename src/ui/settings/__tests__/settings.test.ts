import { PRIVACY_NOTICE_VERSION, TERMS_VERSION } from '@/core';
import { good, join, setUp } from '@/services/backend/testing';

import { LIST_SOURCES, PACKAGES } from '../about/generated';
import { categoriesOf, fileName, sizeOf } from '../data/copyOfData';
import { privacyPolicy } from '../legal/privacyPolicy';
import { terms } from '../legal/terms';
import { countBlanks, dateOf, linesOf, runsOf, stamped, type LegalPage } from '../legal/types';
import { moved, quietParts } from '../reminders/clock';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

/** Node's own; the project has no type definitions for Node. */
const fs = jest.requireActual<{
  readFileSync(file: string, encoding: 'utf8'): string;
  readdirSync(folder: string): string[];
}>('fs');

/** The words of a draft between its two rules, without Markdown's layout marks. */
function wordsOf(file: string): string[] {
  const [, body = ''] = fs.readFileSync(file, 'utf8').replace(/\r/g, '').split(/^---$/m);
  return body
    .split('\n')
    .filter((line) => !/^\|[-|]+\|$/.test(line))
    .flatMap((line) => (line.startsWith('|') ? line.slice(1, -1).split('|') : [line.replace(/^(#+|-) /, '')]))
    .map((line) => line.trim())
    .filter(Boolean);
}

describe('legal pages', () => {
  const pages: [string, LegalPage, string][] = [
    ['terms', terms, 'docs/privacy/terms-draft.md'],
    ['privacy policy', privacyPolicy, 'docs/privacy/privacy-policy-draft.md'],
  ];

  test.each(pages)('the %s is the draft, word for word', (_name, page, file) => {
    expect([page.title, ...linesOf(page)]).toEqual(wordsOf(file));
  });

  test('only the version line at the top is filled in', () => {
    const filled = stamped(terms, TERMS_VERSION);
    expect(linesOf(filled)[0]).toBe(`Version ${TERMS_VERSION}, ${dateOf(TERMS_VERSION)}`);
    expect(linesOf(filled).slice(1)).toEqual(linesOf(terms).slice(1));
    expect(countBlanks(filled)).toBe(countBlanks(terms) - 2);
    expect(linesOf(stamped(privacyPolicy, PRIVACY_NOTICE_VERSION))[0]).toBe('Last updated: 29 December 2026');
  });

  test('marks are read, and a blank is never mistaken for a link', () => {
    expect(runsOf('**A** b [C D] at [e](https://f.uk/).')).toEqual([
      { kind: 'bold', text: 'A' },
      { kind: 'plain', text: ' b ' },
      { kind: 'blank', text: '[C D]' },
      { kind: 'plain', text: ' at ' },
      { kind: 'link', text: 'e', url: 'https://f.uk/' },
      { kind: 'plain', text: '.' },
    ]);
  });
});

describe('credits (if this fails: node src/ui/settings/about/generate.mjs)', () => {
  test('name every package the app is built from', () => {
    const { dependencies } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    expect(PACKAGES.map(({ name }) => name)).toEqual(Object.keys(dependencies).sort());
    expect(PACKAGES.filter(({ licence }) => !licence)).toEqual([]);
  });

  test('name every ready-made list that has a source', () => {
    const lists = fs
      .readdirSync('src/data/community')
      .filter((file) => file.endsWith('.json'))
      .map((file) => JSON.parse(fs.readFileSync(`src/data/community/${file}`, 'utf8')))
      .filter((list) => list.source);
    const facts = (all: { title: string; retrieved: string }[]) => all.map((one) => `${one.title} ${one.retrieved}`).sort();
    expect(facts(LIST_SOURCES)).toEqual(
      facts(lists.map(({ title, source }) => ({ title, retrieved: source.retrieved }))),
    );
  });
});

describe('a copy of the data', () => {
  test('counts what is in the real export, which says what is missing', async () => {
    const setup = setUp();
    await join(setup);
    const data = await good(setup.backend.auth.exportMyData());
    const count = (label: string) => categoriesOf(data).find((one) => one.label === label)?.count;
    expect(count('Lists')).toBe(data.lists.length);
    expect(count('Friends')).toBe(data.friends.length);
    expect(count('Times noted')).toBeGreaterThan(0);
    expect(data.omitted.length).toBeGreaterThan(0);
    expect(fileName(data)).toBe('bucket-list-2026-12-29.json');
  });

  test('sizes', () => {
    expect([12, 1500, 2_340_000].map(sizeOf)).toEqual(['12 B', '2 kB', '2.3 MB']);
  });
});

describe('quiet hours', () => {
  test('wrap past midnight', () => {
    expect(moved('23:30', 30)).toBe('00:00');
    expect(moved('00:00', -30)).toBe('23:30');
    expect(quietParts('18:00', '06:00')).toEqual([{ start: 0, end: 0.25 }, { start: 0.75, end: 1 }]);
    expect(quietParts('06:00', '18:00')).toEqual([{ start: 0.25, end: 0.75 }]);
    expect(quietParts('09:00', '09:00')).toEqual([]);
  });
});
