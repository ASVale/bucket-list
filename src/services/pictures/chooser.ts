/**
 * The camera and the photo library. Nothing here runs, and no permission is
 * asked for, until the person presses a button that says so. Choosing from the
 * library needs no permission at all: the phone shows its own picker and hands
 * over only what was picked.
 */
import * as ImagePicker from 'expo-image-picker';
import { Linking, Platform } from 'react-native';

import type { Chosen } from './darkroom';

export type Picked =
  | { kind: 'picked'; chosen: Chosen }
  /** Closed without choosing. */
  | { kind: 'nothing' }
  /** The camera is not allowed. `ask` when pressing again would ask again. */
  | { kind: 'refused'; ask: boolean }
  /** No camera, or the system would not open it. */
  | { kind: 'unavailable' };

const OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsMultipleSelection: false,
  // Cropping is done in the app, to the shape the list needs.
  allowsEditing: false,
  quality: 1,
  // Never even read.
  exif: false,
  base64: false,
};

function outcome({ canceled, assets }: ImagePicker.ImagePickerResult): Picked {
  const asset = canceled ? undefined : assets?.[0];
  if (!asset) return { kind: 'nothing' };
  return { kind: 'picked', chosen: { uri: asset.uri, width: asset.width, height: asset.height, bytes: asset.fileSize } };
}

/** A computer's browser would only open the file chooser again. */
export const hasCamera = (): boolean =>
  Platform.OS !== 'web' || (typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches);

export async function takePicture(): Promise<Picked> {
  try {
    const { granted, canAskAgain } = await ImagePicker.requestCameraPermissionsAsync();
    if (!granted) return { kind: 'refused', ask: canAskAgain };
    return outcome(await ImagePicker.launchCameraAsync(OPTIONS));
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function choosePicture(): Promise<Picked> {
  try {
    return outcome(await ImagePicker.launchImageLibraryAsync(OPTIONS));
  } catch {
    return { kind: 'unavailable' };
  }
}

/** Where the camera can be allowed after all. */
export const openPhoneSettings = (): void => void Linking.openSettings().catch(() => {});
