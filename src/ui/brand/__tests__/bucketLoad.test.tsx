/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { render, screen } from '@testing-library/react-native';

import type * as Testing from '@/forms/testing';

import type * as Loader from '../BucketLoad';
import { LOGO, LOGO_WORD, REST, WRITTEN } from '../logo';

jest.mock('react-native-reanimated', () => ({ ...jest.requireActual<typeof Testing>('@/forms/testing').standingStill(), cubicBezier: () => 'ease-out' }));
// Every other test gets a stand-in for it: see jest.setup.js.
const { BucketLine, BucketLoad } = jest.requireActual<typeof Loader>('../BucketLoad');

const root = join(__dirname, '../../../..');

it('says what is being waited for, once', async () => {
  await render(<BucketLoad label="Finding your groups" />);
  expect(screen.getByRole('progressbar', { name: 'Finding your groups' })).toBeTruthy();
  expect(screen.getByText('Finding your groups')).toBeTruthy();
});

it('keeps its words to itself when the page has said them', async () => {
  await render(<BucketLoad label="Opening Films" quiet />);
  expect(screen.getByRole('progressbar', { name: 'Opening Films' })).toBeTruthy();
  expect(screen.queryByText('Opening Films')).toBeNull();
});

it('has a line of its own for a small wait', async () => {
  await render(<BucketLine label="Finding everyone" dark />);
  expect(screen.getByRole('progressbar', { name: 'Finding everyone' })).toBeTruthy();
});

it('writes every piece before it rests', () => {
  for (const [from, to] of Object.values(WRITTEN)) {
    expect(from).toBeLessThan(to);
    expect(to).toBeLessThan(REST);
  }
});

it('is the drawing on the start-up card too: run `npm run logo` after changing it', () => {
  const html = readFileSync(join(root, 'public/index.html'), 'utf8');
  for (const { strokes } of LOGO) for (const { d } of strokes) expect(html).toContain(`d="${d}"`);
  expect(html).toContain(LOGO_WORD);
  for (const [from, to] of Object.values(WRITTEN)) expect(html).toMatch(new RegExp(`0%, ${from}% .* ${to}%, ${REST}%`));
});

/** The rule for the whole app: anything that loads shows the logo being written. */
it('is the only thing that turns while something loads', () => {
  // These two are being written again elsewhere; take them off the list when they use the logo.
  const known = ['TakeHome.tsx', 'usePages.tsx'];
  const spinning = readdirSync(join(root, 'src'), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx') && !file.includes('__tests__') && !known.some((name) => file.endsWith(name)))
    .filter((file) => readFileSync(join(root, 'src', file), 'utf8').includes('ActivityIndicator'));
  expect(spinning).toEqual([]);
});
