import { renderHook } from '@testing-library/react-native';

import { wholeWords } from '../larger';
import { TAB_BAR_HEIGHT, tabPlaces, useTabBarHeight } from '../TabBar';
import { TABS } from '../tabs';

jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => require('@/forms/testing').standingStill());
jest.mock('@/forms/shared/haptics', () => ({ haptic: {} }));
jest.mock('@/forms/shared/Grain', () => ({ Grain: () => null }));
let mockScale = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 393, height: 852, scale: 3, fontScale: mockScale }),
}));

const total = (widths: number[]) => widths.reduce((sum, width) => sum + width, 0);

describe('the tab bar in larger text', () => {
  it('is as it always was at the usual size', async () => {
    mockScale = 1;
    const { size, widths } = tabPlaces(393, 1);
    expect(size).toBe(11.5);
    expect(new Set(widths).size).toBe(1);
    const { result } = await renderHook(() => useTabBarHeight());
    expect(result.current).toBe(TAB_BAR_HEIGHT);
    expect(TAB_BAR_HEIGHT).toBe(62);
  });

  it('is taller, and says so to whatever keeps clear of it', async () => {
    mockScale = 2;
    const { result } = await renderHook(() => useTabBarHeight());
    expect(result.current).toBeGreaterThan(TAB_BAR_HEIGHT);
  });

  it.each([320, 393, 520])('gives every word the width it needs, in the same bar, %i wide', (inner) => {
    const { size, widths } = tabPlaces(inner, 3);
    expect(size).toBeGreaterThan(11.5);
    expect(size).toBeLessThanOrEqual(23);
    TABS.forEach((tab, index) => expect(widths[index]).toBeGreaterThanOrEqual(tab.ems * size + 10 - 0.01));
    expect(total(widths)).toBeCloseTo(total(tabPlaces(inner, 1).widths));
  });
});

it('holds a word back only when it would be broken', () => {
  expect(wholeWords('The Harp', 40, 300)).toBe(40);
  expect(wholeWords('Encyclopaedias', 40, 200) * 14 * 0.6).toBeLessThanOrEqual(200);
});
