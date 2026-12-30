/**
 * Date formatting shared by forms. All take the ISO string stored on an entry
 * and return '' for a missing or unparseable date, so forms can render the
 * result without checking. Formatting is fixed to British order and does not
 * depend on the device locale (Hermes locale data varies by platform).
 */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parse(iso: string | undefined): Date | null {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** "14 Mar" */
export function dayMonth(iso: string | undefined): string {
  const date = parse(iso);
  return date ? `${date.getDate()} ${MONTHS[date.getMonth()]}` : '';
}

/** "14 Mar 2026" */
export function dayMonthYear(iso: string | undefined): string {
  const date = parse(iso);
  return date ? `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}` : '';
}

/** "14 MAR 26" — for boards and stamps. */
export function stamp(iso: string | undefined): string {
  const date = parse(iso);
  return date
    ? `${pad(date.getDate())} ${MONTHS[date.getMonth()].toUpperCase()} ${pad(date.getFullYear() % 100)}`
    : '';
}

/** "14.03.26" */
export function numeric(iso: string | undefined): string {
  const date = parse(iso);
  return date
    ? `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${pad(date.getFullYear() % 100)}`
    : '';
}

/** "8.4" — always one decimal place; '' when there is no score. */
export function score(value: number | undefined): string {
  return value === undefined ? '' : value.toFixed(1);
}
