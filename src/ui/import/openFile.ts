/** Getting at the bytes of a spreadsheet the person has chosen, on this device. */
import { getDocumentAsync, type DocumentPickerAsset } from 'expo-document-picker';
import { File as StoredFile } from 'expo-file-system';
import { Platform } from 'react-native';

import {
  checkSize, problemWords, readFile, readPasted, runInSlices, SheetError, type Job, type ProblemWords, type Workbook,
} from '@/core/import';

import type { Source } from './sheetStore';

export interface Opened {
  name: string;
  bytes: Uint8Array;
}

/** A file from the browser: chosen, or dropped on the page. */
export async function openBlob(file: File): Promise<Opened> {
  // Asked before it is read, so that a huge one never comes into memory.
  checkSize(file.size);
  return { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) };
}

/**
 * The system's own file picker. Every kind of file can be chosen, so that an
 * old .xls or a Numbers file gets told what to do instead of being greyed out.
 */
export async function chooseFile(): Promise<Opened | null> {
  const files = await choose(false);
  return files && files[0];
}

/** The same for several at once. */
export const chooseFiles = (): Promise<Opened[] | null> => choose(true);

async function choose(multiple: boolean): Promise<Opened[] | null> {
  const result = await getDocumentAsync({ type: '*/*', multiple, copyToCacheDirectory: true, base64: false });
  if (result.canceled) return null;
  const files: Opened[] = [];
  // One after another, so that each copy is deleted before the next is read.
  for (const asset of result.assets) files.push(await openAsset(asset));
  return files;
}

async function openAsset(asset: DocumentPickerAsset): Promise<Opened> {
  if (Platform.OS === 'web') {
    if (asset.uri.startsWith('blob:')) URL.revokeObjectURL(asset.uri);
    if (!asset.file) throw new SheetError('damaged');
    return openBlob(asset.file);
  }
  const copy = new StoredFile(asset.uri);
  try {
    checkSize(asset.size ?? copy.size ?? 0);
    return { name: asset.name, bytes: await copy.bytes() };
  } finally {
    try {
      copy.delete();
    } catch {
      // The phone empties its cache itself.
    }
  }
}

const rest = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Run one of the reader's jobs without holding the screen up. */
export const inSlices = <T>(job: Job<T>, stopped?: () => boolean): Promise<T | null> =>
  runInSlices(job, { now: Date.now, rest, stopped });

export type Outcome = { ok: true; source: Source } | { ok: false; problem: ProblemWords } | null;

/** Read whatever `open` comes back with. Null if there was nothing, or it was given up. */
export async function readFrom(open: () => Promise<Opened | string | null>, stopped: () => boolean): Promise<Outcome> {
  try {
    const opened = await open();
    if (opened === null || stopped()) return null;
    const pasted = typeof opened === 'string';
    const book: Workbook | null = await inSlices(pasted ? readPasted(opened) : readFile(opened.bytes, opened.name), stopped);
    return book && { ok: true, source: { fileName: pasted ? '' : opened.name, book } };
  } catch (error) {
    // Only ever the kind of problem: nothing from the file is written down.
    return { ok: false, problem: problemWords(error instanceof SheetError ? error.problem : 'damaged') };
  }
}
