import type { PersonCard } from '@/services/backend/types';

import { othersTicks } from '../useTickedBy';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const person = (id: string, displayName: string): PersonCard => ({ id, displayName, username: id, avatarId: null, titleId: null });
const at = '2026-12-28T16:00:00.000Z';

it('names the others by first name and leaves the user’s own ticks out', () => {
  const ticks = {
    milk: { by: person('me', 'Sam Hill'), at },
    eggs: { by: person('r', 'Rachel Marlowe'), at },
    feta: { by: null, at },
  };
  expect(othersTicks(ticks, 'me')).toEqual({ eggs: 'Rachel', feta: 'Someone' });
});
