import { render, screen } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';

import type { Collection, FormId, ItemView } from '@/core';

import { miniatureFor } from '../miniatures';

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  const still = { duration: () => still, reduceMotion: () => still };
  const shared = (value: unknown) => ({ get: () => value, set: () => {} });
  return {
    __esModule: true, default: { View }, FadeIn: still, ReduceMotion: {},
    useSharedValue: shared, useAnimatedStyle: () => ({}),
  };
});
jest.mock('@/forms/shared/Grain', () => ({ Grain: () => null }));
jest.mock('@/theme/loading', () => ({ useObjectFonts: () => true }));

const item = (id: string, title: string): ItemView =>
  ({ id, title, status: 'todo', group: 'Italian', facts: { short: title, colour: '#A3162A' }, lat: 54.4, lng: -3.2 }) as ItemView;

function Drawn({ formId, title, width, height, ours }: { formId: FormId; title: string; width: number; height: number; ours?: boolean }) {
  const { Component } = miniatureFor(formId);
  const collection = { id: formId, title, kind: 'queue', formId, ranked: false, items: [], wording: { done: 'seen', todo: 'to see', noun: 'thing' } } as Collection;
  const next = item('b', 'Paddington');
  return (
    <Component
      collection={collection} stats={{ total: 40, done: 12, todo: 28, percent: 30 }} next={next} todo={[next, item('c', 'Middlemarch')]}
      latest={item('a', 'Slow Horses')} done={[item('a', 'Slow Horses')]} width={width} height={height} press={useSharedValue(0)} ours={ours}
    />
  );
}

const written = () => {
  let words = '';
  const walk = (node: unknown): void => {
    if (typeof node === 'string') words += node;
    else if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === 'object') walk((node as { children?: unknown }).children);
  };
  walk(screen.toJSON());
  return words.toLowerCase().replace(/\s/g, '');
};

const FORMS: readonly FormId[] = [
  'cinema-tickets', 'chalkboard-menu', 'departure-board', 'sticker-album', 'beer-mats', 'water-vials', 'fridge-pad',
  'date-due-slip', 'shadow-board', 'tape-shelf', 'end-credits', 'the-hob', 'world-map', 'scarf-rail', 'fell-skyline',
  'water-map', 'bedside-books', 'table-map', 'contour-map', 'parcel-pile', 'plain',
];
// The smallest phone, a phone, an iPad, and what sign-up and the style catalogue draw.
const SIZES = [[137, 104], [169.5, 128], [208, 157], [158, 172], [331, 118]] as const;

describe.each(FORMS)('%s', (formId) => {
  it.each(['Football teams', 'World Heritage Sites in Greece'])('says "%s", all of it, and nothing else', async (title) => {
    for (const [width, height] of SIZES) {
      const { unmount } = await render(<Drawn formId={formId} title={title} width={width} height={height} />);
      expect([width, written()]).toEqual([width, title.toLowerCase().replace(/\s/g, '')]);
      await unmount();
    }
  });
});

// The ones with an easy second colour. The rest are told apart by the faces on them.
const SECOND = FORMS.filter((formId) => !['end-credits', 'world-map', 'fell-skyline', 'water-map', 'contour-map'].includes(formId));
it.each(SECOND)('%s has another colour for a group’s copy', async (formId) => {
  const colours = async (ours: boolean) => {
    const { unmount } = await render(<Drawn formId={formId} title="London pubs" width={170} height={128} ours={ours} />);
    const tree = JSON.stringify(screen.toJSON());
    await unmount();
    return [...new Set(tree.match(/#[0-9A-F]{6}|"payload":\d+/gi))].sort();
  };
  expect(await colours(true)).not.toEqual(await colours(false));
});
