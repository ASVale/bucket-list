import { render } from '@testing-library/react-native';
import { Platform, Text } from 'react-native';

import { announce } from '../announce';
import { LiveText, LiveView, wordsIn } from '../Live';

jest.mock('../announce', () => ({ announce: jest.fn() }));
const said = jest.mocked(announce);
beforeEach(() => said.mockClear());

it('reads the words out of what it is given', () => {
  expect(wordsIn(<Text>{4} of {20}</Text>)).toBe('4 of 20');
  expect(wordsIn(<Text accessibilityLabel="Four of twenty">4/20</Text>)).toBe('Four of twenty');
  expect(wordsIn([<Text key="a">One</Text>, <Text key="b" aria-hidden>*</Text>, <Text key="c">two</Text>]).replace(/\s+/g, ' ').trim()).toBe('One two');
});

it('announces on an iPhone what arrives and what changes, once each, and never through a live region as well', async () => {
  const page = await render(<LiveText>Two down</LiveText>);
  expect(said.mock.calls).toEqual([['Two down']]);
  expect(page.getByText('Two down').props.accessibilityLiveRegion).toBeUndefined();
  await page.rerender(<LiveText>Two down</LiveText>);
  expect(said).toHaveBeenCalledTimes(1);
  await page.rerender(<LiveText>Three down</LiveText>);
  expect(said).toHaveBeenLastCalledWith('Three down');
});

it('says nothing of what was only there from the start', async () => {
  const page = await render(<LiveView arrives={false} says="4 of 20"><Text>4/20</Text></LiveView>);
  expect(said).not.toHaveBeenCalled();
  await page.rerender(<LiveView arrives={false} says="5 of 20"><Text>5/20</Text></LiveView>);
  expect(said.mock.calls).toEqual([['5 of 20']]);
});

interface Fs { readFileSync(path: string, encoding: 'utf8'): string; readdirSync(path: string, options: { recursive: true }): string[] }
const fs = jest.requireActual<Fs>('fs');
const files = fs.readdirSync('src', { recursive: true })
  .map((path) => path.replace(/\\/g, '/'))
  .filter((path) => /\.tsx?$/.test(path) && !path.includes('__tests__') && !path.startsWith('ui/a11y/'));
const using = (words: RegExp) => files.filter((path) => words.test(fs.readFileSync(`src/${path}`, 'utf8')));

it('is the only way anything is spoken: nothing writes a live region or an announcement by hand', () => {
  expect(Platform.OS).toBe('ios');
  expect(files.length).toBeGreaterThan(500);
  expect(using(/accessibilityLiveRegion|aria-live|announceForAccessibility/)).toEqual([]);
});

it('everything laid over the page can be left by a scrub or Escape: it uses `useModal`, or is one of two that do it themselves', () => {
  expect(using(/accessibilityViewIsModal|aria-modal/).sort()).toEqual([
    // Goes back into its place first, and hands the focus back there.
    'forms/shared/PullOut.tsx',
    // A route, in a browser only.
    'ui/shell/SheetFrame.tsx',
  ]);
  // The slip is laid by `Over`, whose own test says how it is left.
  expect(fs.readFileSync('src/ui/premium/PaperSlip.tsx', 'utf8')).toMatch(/<Over label=\{title\} onClose=\{onClose\}>/);
});
