/**
 * Handing the year's picture over on a phone. The picture is made on the
 * device and stays there unless the person sends it: to their own photos
 * (asking only to add, never to look), or to the system's share sheet, where
 * they choose who gets it. `handPicture.web.ts` is the browser's way.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';

export type Handed =
  /** It is in their photos, or (in a browser) saved as a file. */
  | 'saved'
  /** The share sheet took it. */
  | 'shared'
  /** There was no way to share from here, so it was saved as a file instead. */
  | 'saved-instead'
  /** They closed the sheet without choosing. Nothing to say. */
  | 'put-away'
  /** They said no to adding to their photos. */
  | 'refused'
  | 'failed';

/** As with the export (`settings/data/handOver.ts`): Android reports back before the other app has read the file. */
const GRACE_MS = 60_000;
const folder = () => new Directory(Paths.cache, 'wrapped');
let sweeping: ReturnType<typeof setTimeout> | undefined;

/** Delete any picture still waiting in the cache. Safe at any time. */
export function sweepPictures(): void {
  clearTimeout(sweeping);
  try {
    const kept = folder();
    if (kept.exists) kept.delete();
  } catch {
    // The phone empties the cache itself when it needs the room.
  }
}

function written(png: Uint8Array<ArrayBuffer>, name: string): File {
  sweepPictures();
  folder().create({ intermediates: true });
  const file = new File(folder(), name);
  file.create();
  file.write(png);
  return file;
}

/** Into their photo library. Asks for leave to add a picture, and nothing more. */
export async function savePicture(png: Uint8Array<ArrayBuffer>, name: string): Promise<Handed> {
  try {
    const { granted } = await requestPermissionsAsync(true);
    if (!granted) return 'refused';
    await Asset.create(written(png, name).uri);
    sweepPictures();
    return 'saved';
  } catch {
    sweepPictures();
    return 'failed';
  }
}

/** To the system's share sheet: messages, mail, AirDrop, whatever they have. */
export async function sharePicture(png: Uint8Array<ArrayBuffer>, name: string): Promise<Handed> {
  try {
    const file = written(png, name);
    // On iOS the name says what it is; given a type as well, it keeps a second copy.
    await shareAsync(file.uri, Platform.OS === 'android' ? { mimeType: 'image/png', dialogTitle: name } : {});
    if (Platform.OS === 'android') sweeping = setTimeout(sweepPictures, GRACE_MS);
    else sweepPictures();
    return 'shared';
  } catch {
    sweepPictures();
    return 'failed';
  }
}

export const canSaveToPhotos = true;
