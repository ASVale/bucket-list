/** Dates as a spreadsheet stores them: days counted from a start, and a format. */
import type { DateCell } from './sheet';

const DAY_MS = 86_400_000;
const pad = (value: number) => String(value).padStart(2, '0');

/** Past this it is year 10000, which no spreadsheet can write. */
const LAST_DAY = 2_958_465;

/**
 * Day number → date. The 1900 system thinks 1900 was a leap year (it copied the
 * fault from Lotus 1-2-3), so its first two months are a day out.
 */
export function fromSerial(serial: number, from1904: boolean): DateCell | null {
  if (!Number.isFinite(serial) || serial < 0 || serial > LAST_DAY) return null;
  // To the minute first: 0.999999 of a day is midnight, not 23:59.
  const minutes = Math.round(serial * 1440);
  const day = Math.floor(minutes / 1440);
  const left = minutes - day * 1440;
  if (!from1904 && day < 1) return null;
  const start = from1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, day < 60 ? 31 : 30);
  const on = new Date(start + day * DAY_MS).toISOString().slice(0, 10);
  return left === 0 ? { on } : { on, at: `${pad(Math.floor(left / 60))}:${pad(left % 60)}` };
}

export type NumberLook = 'date' | 'time' | 'percent' | null;

/** The looks every workbook has without saying so, by number. */
function builtIn(id: number): NumberLook {
  if ((id >= 14 && id <= 17) || id === 22) return 'date';
  // East Asian dates.
  if ((id >= 27 && id <= 36) || (id >= 50 && id <= 58)) return 'date';
  if ((id >= 18 && id <= 21) || (id >= 45 && id <= 47)) return 'time';
  return id === 9 || id === 10 ? 'percent' : null;
}

/** What a format shows a number as: "dd/mm/yyyy" a date, "0%" a percentage. */
export function lookOfFormat(id: number, code: string | undefined): NumberLook {
  if (code === undefined) return builtIn(id);
  // Only what is for positive numbers, without quoted words, colours and escapes.
  const bare = code
    .slice(0, 255)
    .split(';')[0]
    .replace(/"[^"]*"/g, '')
    .replace(/[\\_*]./g, '')
    .replace(/\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, '')
    .toLowerCase();
  if (/general/.test(bare)) return null;
  if (/[yd]/.test(bare) || (/m/.test(bare) && !/[hs]/.test(bare))) return 'date';
  if (/[hs]/.test(bare)) return 'time';
  return bare.includes('%') ? 'percent' : null;
}
