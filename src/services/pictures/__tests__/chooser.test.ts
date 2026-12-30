import * as ImagePicker from 'expo-image-picker';

import { choosePicture, takePicture } from '..';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const picker = jest.mocked(ImagePicker);
const asset = { uri: 'cache/ImagePicker/a.jpg', width: 40, height: 30, fileSize: 9, fileName: 'IMG_1.jpg', exif: { GPSLatitude: 51 } };
beforeEach(() => jest.clearAllMocks());

it('asks for the camera only when it is wanted, and says when it is refused', async () => {
  expect(picker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
  picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: false } as never);
  expect(await takePicture()).toEqual({ kind: 'refused', ask: false });
  expect(picker.launchCameraAsync).not.toHaveBeenCalled();
});

it('opens the library without asking for the run of it, and takes only what is needed', async () => {
  picker.launchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: [asset] } as never);
  expect(await choosePicture()).toEqual({ kind: 'picked', chosen: { uri: asset.uri, width: 40, height: 30, bytes: 9 } });
  expect(picker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
  expect(picker.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({ exif: false, mediaTypes: ['images'] }));
});

it('takes no for an answer, and survives a phone with no camera', async () => {
  picker.launchImageLibraryAsync.mockResolvedValue({ canceled: true, assets: null } as never);
  expect(await choosePicture()).toEqual({ kind: 'nothing' });
  picker.requestCameraPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true } as never);
  picker.launchCameraAsync.mockRejectedValue(new Error('no camera'));
  expect(await takePicture()).toEqual({ kind: 'unavailable' });
});
