import AsyncStorage from '@react-native-async-storage/async-storage';

import { requestPermission } from '@/services/notifications';
import { useSettings } from '@/state/settings';

import { useReminderOffer } from '../reminderOffer';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/services/notifications', () => ({ requestPermission: jest.fn() }));

const permission = requestPermission as jest.Mock;
const offer = () => useReminderOffer.getState();

beforeEach(async () => {
  await AsyncStorage.clear();
  permission.mockReset();
  offer().close();
  useSettings.setState({ hydrated: true });
  useSettings.getState().reset();
});

it('offers after the first date and never again, and asks the phone nothing by itself', async () => {
  await offer().dateSet('item');
  expect(offer().place).toBe('item');
  expect(permission).not.toHaveBeenCalled();
  offer().close();
  await offer().dateSet('timeline');
  expect(offer().place).toBeNull();
});

it('says nothing when reminders are already on', async () => {
  useSettings.getState().setReminders({ enabled: true });
  await offer().dateSet('list');
  expect(offer().place).toBeNull();
});

it.each([
  ['granted', true, 'on'],
  ['unsupported', true, 'in-app'],
  ['denied', false, 'denied'],
  ['undetermined', false, 'denied'],
] as const)('when the phone says %s, reminders on = %s', async (answer, enabled, phase) => {
  permission.mockResolvedValue(answer);
  await offer().dateSet('item');
  await offer().accept();
  expect(useSettings.getState().reminders.enabled).toBe(enabled);
  expect(offer().phase).toBe(phase);
});
