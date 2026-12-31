import { render } from '@testing-library/react-native';
import { FlatList } from 'react-native';

import { ListsRail, railOffset } from '../ListsRail';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockLists = Array.from({ length: 40 }, (_, index) => ({ id: `list-${index}`, title: `List ${index}` }));
jest.mock('@/state/useList', () => ({ useCollections: () => mockLists }));
jest.mock('@/forms/registry', () => ({ preloadForm: jest.fn() }));
jest.mock('@/forms/shared/haptics', () => ({ haptic: {} }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('../../home/Spine', () => ({ Spine: () => null, spineHeight: () => 58 }));
jest.mock('../../launcher/DeskPaper', () => ({ DeskPaper: () => null }));
jest.mock('../../launcher/ListObject', () => ({ useSpokenList: () => '' }));
jest.mock('../../sketch/buttons', () => ({ TextButton: () => null }));
jest.mock('../NewListPencil', () => ({ NewListPencil: () => null }));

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
  await render(<ListsRail current="list-30" wide onChoose={nothing} onDesk={nothing} onNew={nothing} />);
  expect(scroll).toHaveBeenCalledTimes(1);
  expect(scroll.mock.calls[0][0]).toMatchObject({ animated: false });
  expect(scroll.mock.calls[0][0].offset).toBeGreaterThan(0);
  jest.useRealTimers();
});
