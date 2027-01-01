import { act, render, screen } from '@testing-library/react-native';

import { lookOfDraft, type Unmade } from '../previewData';
import { StyleCatalogue } from '../StyleCatalogue';
import { STYLE_IDS } from '../info';

const mockDrawn = jest.fn();
jest.mock('../MiniObject', () => {
  const { memo } = jest.requireActual<typeof import('react')>('react');
  return {
    objectFit: () => ({ width: 158, height: 168, scale: 1 }),
    MiniObject: memo(function MiniObject({ formId }: { formId: string }) {
      mockDrawn(formId);
      return null;
    }),
  };
});
jest.mock('react-native-reanimated', () => ({
  useReducedMotion: () => true,
  // One that stays the same from one drawing to the next, as the real one does.
  useSharedValue: (value: unknown) => jest.requireActual<typeof import('react')>('react').useState(() => ({ get: () => value, set() {} }))[0],
}));
jest.mock('@/ui/launcher/miniatures', () => ({ miniatureFor: () => ({ span: 'half', height: 168 }) }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: { tap() {} } }));
jest.mock('@/state/entitlements', () => ({ useEntitlements: () => false }));
jest.mock('../../sketch/Sketch', () => ({ Sketch: () => null }));
jest.mock('../ahead', () => ({ fetchStyleLettering: () => {} }));

const draft: Unmade = { title: 'Books', kind: 'queue', ranked: false, wording: { done: 'read', todo: 'to read', noun: 'book' }, items: [] };
const page = (formId: 'beer-mats' | 'the-hob', title = 'Books') => (
  <StyleCatalogue look={lookOfDraft({ ...draft, title }, formId)} current={formId} onOpen={() => {}} width={360} />
);

/** Every object has had its turn. */
const allDrawn = async () => {
  for (let turn = 0; turn < STYLE_IDS.length; turn++) await act(async () => jest.runOnlyPendingTimers());
};

describe('the catalogue of styles', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockDrawn.mockClear();
  });
  afterEach(() => jest.useRealTimers());

  it('names every style at once, and draws the objects further down one after another', async () => {
    await render(page('beer-mats'));
    expect(screen.getAllByRole('button')).toHaveLength(STYLE_IDS.length);
    expect(new Set(mockDrawn.mock.calls.flat()).size).toBeLessThan(STYLE_IDS.length);
    await allDrawn();
    expect(new Set(mockDrawn.mock.calls.flat()).size).toBe(STYLE_IDS.length);
  });

  it('draws no object again because another style was chosen, and all of them for another name', async () => {
    const { rerender } = await render(page('beer-mats'));
    await allDrawn();
    mockDrawn.mockClear();
    await rerender(page('the-hob'));
    expect(screen.getAllByRole('button', { name: /In use/ })).toHaveLength(1);
    expect(mockDrawn).not.toHaveBeenCalled();
    await rerender(page('the-hob', 'Novels'));
    expect(new Set(mockDrawn.mock.calls.flat()).size).toBe(STYLE_IDS.length);
  });
});
