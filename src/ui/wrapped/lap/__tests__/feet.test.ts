import 'react-native-gesture-handler/jestSetup';

import { FEET } from '../../Story';
import { CARDS } from '../cards';
import { GROUP_CARDS } from '../cards/group';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@shopify/react-native-skia', () => ({}));
jest.mock('react-native-worklets', () => jest.requireActual('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => jest.requireActual('@/forms/testing').standingStill());

it('knows for every kind of card what Back and Next are drawn over', () => {
  const feet = [...Object.entries(CARDS), ...Object.entries(GROUP_CARDS)].map(([kind, { foot }]) => [kind, foot in FEET]);
  expect(feet).toHaveLength(46);
  expect(feet.filter(([, known]) => !known)).toEqual([]);
});
