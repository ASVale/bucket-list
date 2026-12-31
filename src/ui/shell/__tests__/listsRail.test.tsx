import { render, screen } from '@testing-library/react-native';
import { FlatList } from 'react-native';

import { ListsRail, nameSize, railOffset } from '../ListsRail';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockLists = Array.from({ length: 40 }, (_, index) => ({ id: `list-${index}`, title: `List ${index}`, formId: 'plain' }));
jest.mock('@/state/useList', () => ({ useCollections: () => mockLists, useListMeta: () => undefined }));
jest.mock('@/forms/registry', () => ({ preloadForm: jest.fn() }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: {} }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/theme/loading', () => ({ useObjectFonts: () => true }));
jest.mock('../../home/Spine', () => ({ spineHeight: () => 58 }));
jest.mock('../../home/spineLook', () => ({ spineLook: () => ({ body: '#fff', ink: '#000', band: '#ccc', trim: '#999', family: 'x', scale: 1 }) }));
jest.mock('../../launcher/Paper', () => ({ Paper: () => null }));
jest.mock('../../sketch/buttons', () => ({ TextButton: () => null }));

describe('railOffset', () => {
  it('stays exactly where it is when the row shows', () => {
    expect(railOffset(200, 680, 200, 68)).toBe(200);
    expect(railOffset(200, 680, 500, 68)).toBe(200);
    // The last row that shows whole.
    expect(railOffset(200, 680, 812, 68)).toBe(200);
    expect(railOffset(0, 680, 0, 68)).toBe(0);
  });

  it('goes no further than it takes, up or down', () => {
    expect(railOffset(200, 680, 190, 68)).toBe(156);
    expect(railOffset(200, 680, 813, 68)).toBe(235);
    expect(railOffset(200, 680, 0, 68)).toBe(0);
  });
});

it('is in its place before it is painted, not a moment later', async () => {
  jest.useFakeTimers();
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => {});
  const nothing = () => {};
  // Far down, so that it cannot be seen from the top. No timers are run.
  await render(<ListsRail current="list-30" wide onChoose={nothing} onHome={nothing} />);
  expect(scroll).toHaveBeenCalledTimes(1);
  expect(scroll.mock.calls[0][0]).toMatchObject({ animated: false });
  expect(scroll.mock.calls[0][0].offset).toBeGreaterThan(0);
  jest.useRealTimers();
});

it('has the name of each list and nothing more, to read and to hear', async () => {
  const nothing = () => {};
  await render(<ListsRail current="list-0" wide onChoose={nothing} onHome={nothing} />);
  const row = screen.getByRole('button', { name: 'List 1' });
  expect(row).toHaveTextContent('List 1');
});

describe('nameSize', () => {
  const strip = { width: 76, height: 64, lines: 4, k: 1, caps: false, scale: 1 };

  it('has room for the longest word', () => {
    for (const [name, caps] of [['Countries', true], ['Restaurants', false], ['World Heritage Sites in Greece', false]] as const) {
      const longest = Math.max(...name.split(' ').map((word) => word.length));
      expect(longest * (caps ? 0.74 : 0.62) * nameSize(name, { ...strip, caps })).toBeLessThanOrEqual(76);
    }
  });

  it('leaves room for the device’s own larger text', () => {
    expect(nameSize('Countries', { ...strip, caps: true, k: 2 })).toBeLessThanOrEqual(nameSize('Countries', { ...strip, caps: true }) / 2 + 0.5);
  });
});
