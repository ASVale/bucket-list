/** Handing the export over on a phone, as a real file. `handOver.web.ts` downloads it. */
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { Platform } from 'react-native';

import type { Handed } from './copyOfData';

/**
 * Android says the share is over as soon as its sheet closes, when the app that
 * was chosen may not have read the file yet. iOS waits until it has.
 */
const GRACE_MS = 60_000;

const folder = () => new Directory(Paths.cache, 'export');
let sweeping: ReturnType<typeof setTimeout> | undefined;

/**
 * Delete any export still in the cache. Safe to call at any time: it also runs
 * when the export page opens and when anything is erased, in case the app was
 * closed before it could tidy up after itself.
 */
export function sweepExports(): void {
  clearTimeout(sweeping);
  try {
    const kept = folder();
    if (kept.exists) kept.delete();
  } catch {
    // The phone empties the cache itself when it needs the room.
  }
}

export const handOverFile = (name: string, text: string, mimeType = 'application/json'): Promise<Handed> =>
  handOver(name, mimeType, (file) => file.write(text));

/** The same for a zip, written a piece at a time so that it is never all in memory. */
export const handOverZip = (name: string, fill: (write: (chunk: Uint8Array) => Promise<void>) => Promise<unknown>): Promise<Handed> =>
  handOver(name, 'application/zip', async (file) => {
    const handle = file.open(FileMode.WriteOnly);
    try {
      await fill((chunk) => handle.writeBytes(chunk));
    } finally {
      handle.close();
    }
  });

async function handOver(name: string, mimeType: string, fill: (file: File) => unknown): Promise<Handed> {
  sweepExports();
  try {
    folder().create({ intermediates: true });
    const file = new File(folder(), name);
    file.create();
    await fill(file);
    // On iOS the name says what it is; given a type as well, it keeps a second copy.
    await shareAsync(file.uri, Platform.OS === 'android' ? { mimeType, dialogTitle: name } : {});
    if (Platform.OS === 'android') sweeping = setTimeout(sweepExports, GRACE_MS);
    else sweepExports();
    return 'shared';
  } catch {
    sweepExports();
    return 'failed';
  }
}
