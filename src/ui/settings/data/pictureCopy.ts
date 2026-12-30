/** The export when there are pictures: a folder with the data file and each picture in it, as a zip. */
import { strToU8, Zip, ZipPassThrough } from 'fflate';

import { ownPicturesOf, pictureFile, type PictureId, type Tracker, type Collection } from '@/core';
import { allItems } from '@/core/tracker';
import { readPicture } from '@/services/pictures';

export interface CopiedPicture {
  id: PictureId;
  /** Where it goes in the folder; the data file says the same against the item. */
  file: string;
}

/** Every picture of the person's that something on a list has, by the name the data file gives it. */
export function picturesToCopy(lists: Record<string, Collection>, trackers: Record<string, Tracker>): CopiedPicture[] {
  return Object.values(lists).flatMap((list) => {
    const tracker = trackers[list.id];
    if (!tracker) return [];
    return allItems(list, tracker).flatMap(({ id, title }) =>
      ownPicturesOf(tracker.entries[id]).map((picture) => ({ id: picture.id, file: pictureFile(title, picture) })),
    );
  });
}

/**
 * Written a piece at a time, and one picture in memory at a time, however many
 * there are. JPEGs do not get smaller, so nothing is compressed. Answers with
 * how many pictures could not be read.
 */
export async function writeCopy(
  data: { name: string; text: string },
  pictures: readonly CopiedPicture[],
  write: (chunk: Uint8Array) => Promise<void>,
): Promise<number> {
  let ready: Uint8Array[] = [];
  let failed: Error | null = null;
  const zip = new Zip((error, chunk) => {
    if (error) failed = error;
    else ready.push(chunk);
  });
  const send = async () => {
    if (failed) throw failed;
    const chunks = ready;
    ready = [];
    for (const chunk of chunks) if (chunk.length > 0) await write(chunk);
  };
  const add = (name: string, bytes: Uint8Array) => {
    const file = new ZipPassThrough(name);
    zip.add(file);
    file.push(bytes as Uint8Array<ArrayBuffer>, true);
    return send();
  };
  await add(data.name, strToU8(data.text));
  let missing = 0;
  for (const { id, file } of pictures) {
    const bytes = await readPicture(id, 'whole').catch(() => null);
    if (bytes) await add(file, bytes);
    else missing += 1;
  }
  zip.end();
  await send();
  return missing;
}
