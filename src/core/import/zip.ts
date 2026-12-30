/**
 * Opens the parts of an .xlsx, which is a zip. Reads the zip's own directory
 * and unpacks only what is asked for, counting every byte as it comes out: what
 * a file says about its own size is never believed. Unpacking is `fflate`'s.
 */
import { Inflate } from 'fflate';

import { IMPORT_LIMITS } from './limits';
import { SheetError } from './problem';
import type { Job } from './slices';

interface Part {
  offset: number;
  packed: number;
  method: number;
}

export interface Zip {
  has(name: string): boolean;
  /** Every part's name, in lower case, in the order they were packed. */
  names(): string[];
  /** Any part whose name passes. */
  some(test: (name: string) => boolean): boolean;
  /** Unpack one part. */
  open(name: string): Job<Uint8Array>;
}

const END = 0x06054b50;
const ENTRY = 0x02014b50;
const LOCAL = 0x04034b50;
/** Packed bytes unpacked at a time: at most about 16 MB can come out of these. */
const BITE = 16 * 1024;

const damaged = () => new SheetError('damaged');

function nameOf(bytes: Uint8Array): string {
  let name = '';
  for (const byte of bytes.subarray(0, 300)) name += String.fromCharCode(byte);
  return name.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();
}

export function openZip(bytes: Uint8Array): Zip {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The directory's own place is written at the very end, before a comment.
  let end = bytes.length - 22;
  const earliest = Math.max(0, end - 0xffff);
  while (end >= earliest && view.getUint32(end, true) !== END) end--;
  if (end < earliest || end < 0) throw damaged();
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  if (count > IMPORT_LIMITS.parts) throw new SheetError('unsafe');

  // A Map, so that no name in the file can be mistaken for anything else.
  const parts = new Map<string, Part>();
  for (let index = 0; index < count; index++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== ENTRY) throw damaged();
    const flags = view.getUint16(at + 8, true);
    const nameLength = view.getUint16(at + 28, true);
    const next = at + 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    const name = nameOf(bytes.subarray(at + 46, at + 46 + nameLength));
    // Encrypted. Excel itself wraps a file with a password in another format.
    if (flags & 1) throw new SheetError('old-excel');
    // The first of two parts by one name is the one kept.
    if (!parts.has(name)) {
      parts.set(name, {
        method: view.getUint16(at + 10, true),
        packed: view.getUint32(at + 20, true),
        offset: view.getUint32(at + 42, true),
      });
    }
    at = next;
  }

  let total = 0;
  function* open(name: string): Job<Uint8Array> {
    const part = parts.get(name.toLowerCase());
    if (!part || part.offset + 30 > bytes.length || view.getUint32(part.offset, true) !== LOCAL) throw damaged();
    const start =
      part.offset + 30 + view.getUint16(part.offset + 26, true) + view.getUint16(part.offset + 28, true);
    const stop = start + part.packed;
    if (stop > bytes.length) throw damaged();

    const pieces: Uint8Array[] = [];
    let size = 0;
    const take = (piece: Uint8Array) => {
      size += piece.length;
      total += piece.length;
      if (size > IMPORT_LIMITS.partBytes || total > IMPORT_LIMITS.totalBytes) {
        throw new SheetError('unpacks-too-big');
      }
      pieces.push(piece);
    };

    if (part.method === 0) {
      take(bytes.subarray(start, stop));
    } else if (part.method === 8) {
      const inflate = new Inflate();
      let finished = false;
      inflate.ondata = (piece, final) => {
        // Copied: the library goes on using the memory it hands over.
        take(piece.slice());
        finished = final;
      };
      try {
        for (let from = start; from < stop; from += BITE) {
          const to = Math.min(stop, from + BITE);
          inflate.push(bytes.subarray(from, to), to === stop);
          yield;
        }
      } catch (error) {
        throw error instanceof SheetError ? error : damaged();
      }
      if (!finished) throw damaged();
    } else {
      throw damaged();
    }

    const whole = new Uint8Array(size);
    let filled = 0;
    for (const piece of pieces) {
      whole.set(piece, filled);
      filled += piece.length;
    }
    return whole;
  }

  return {
    has: (name) => parts.has(name.toLowerCase()),
    names: () => [...parts.keys()],
    some: (test) => [...parts.keys()].some(test),
    open,
  };
}
