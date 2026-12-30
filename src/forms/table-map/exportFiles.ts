import { csvCell } from '@/core/import';

import { googleLink } from './links';
import { mayExportPosition, type Whereabouts } from './places';

/**
 * A list of places as a file somebody can take to another map: KML (Google My
 * Maps, Google Earth) or CSV (a spreadsheet, or My Maps again).
 *
 * The rule of `places.ts` holds here: a position leaves in a file only when it
 * is the person's own (a pin they dropped, or one that came with the list). A
 * place found with Google's search goes by the name the person gave it and a
 * Google Maps link made from its id, with no coordinates.
 *
 * Everything written is the person's own words, escaped for the format: a name
 * with a `<` or a comma in it cannot break the file, and a cell a spreadsheet
 * would run as a formula is written as text (`csvCell`).
 */
export interface ExportPlace {
  title: string;
  area?: string;
  cuisine?: string;
  price?: string;
  tags: readonly string[];
  done: boolean;
  /** "8.4" */
  score?: string;
  /** "12 Apr 2025" */
  date?: string;
  note?: string;
  where: Whereabouts | null;
}

export interface ExportWords {
  /** The list's name. */
  title: string;
  /** "To try", "Eaten at". */
  todo: string;
  done: string;
  /** What the list calls the section a place is in: "Cuisine" for restaurants, "Section" otherwise. */
  group: string;
}

export interface ExportTally {
  total: number;
  /** In the file with their coordinates: another map will show them. */
  placed: number;
  /** In the file by name and link only, because Google found them. */
  byLink: number;
  /** In the file by name alone: they have no position at all. */
  nowhere: number;
}

export function tally(places: readonly ExportPlace[]): ExportTally {
  let [placed, byLink, nowhere] = [0, 0, 0];
  for (const { where } of places) {
    if (mayExportPosition(where)) placed++;
    else if (where) byLink++;
    else nowhere++;
  }
  return { total: places.length, placed, byLink, nowhere };
}

const xml = (text: string) =>
  text
    // Characters XML 1.0 does not allow at all.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/[&<>"']/g, (one) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[one] as string);

const coord = (value: number) => String(Math.round(value * 1e6) / 1e6);

/** The lines under a place's name in another map. */
function describe(place: ExportPlace, words: ExportWords): string[] {
  const lines: string[] = [];
  const facts = [place.cuisine, place.area, place.price].filter(Boolean).join(' · ');
  if (facts) lines.push(facts);
  if (place.tags.length) lines.push(`Tags: ${place.tags.join(', ')}`);
  if (place.done) lines.push([words.done, place.date, place.score && `${place.score} out of 10`].filter(Boolean).join(' · '));
  if (place.note) lines.push(place.note);
  if (!mayExportPosition(place.where)) lines.push(`Find it: ${googleLink(place)}`);
  return lines;
}

function placemark(place: ExportPlace, words: ExportWords): string {
  const point = mayExportPosition(place.where)
    ? `\n      <Point><coordinates>${coord(place.where.lng)},${coord(place.where.lat)},0</coordinates></Point>`
    : '';
  return (
    `    <Placemark>\n      <name>${xml(place.title)}</name>\n` +
    `      <description>${xml(describe(place, words).join('\n'))}</description>${point}\n    </Placemark>`
  );
}

/** KML 2.2: one folder for what is still to do and one for what is done, each only if it has anything. */
export function toKml(places: readonly ExportPlace[], words: ExportWords): string {
  const folder = (name: string, of: readonly ExportPlace[]) =>
    of.length === 0
      ? ''
      : `  <Folder>\n    <name>${xml(name)}</name>\n${of.map((place) => placemark(place, words)).join('\n')}\n  </Folder>\n`;
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n<Document>\n' +
    `  <name>${xml(words.title)}</name>\n` +
    folder(words.todo, places.filter((place) => !place.done)) +
    folder(words.done, places.filter((place) => place.done)) +
    '</Document>\n</kml>\n'
  );
}

/** A spreadsheet: one place to a line, with a heading line. Excel needs the mark at the front to read accents. */
export function toCsv(places: readonly ExportPlace[], words: ExportWords): string {
  const head = ['Name', 'Status', words.group, 'Area', 'Price', 'Tags', 'Score', 'Date', 'Note', 'Latitude', 'Longitude', 'Google Maps link'];
  const rows = places.map((place) => {
    const own = mayExportPosition(place.where) ? place.where : null;
    return [
      csvCell(place.title),
      csvCell(place.done ? words.done : words.todo),
      csvCell(place.cuisine ?? ''),
      csvCell(place.area ?? ''),
      csvCell(place.price ?? ''),
      csvCell(place.tags.join(', ')),
      csvCell(place.score ?? '', true),
      csvCell(place.date ?? ''),
      csvCell(place.note ?? ''),
      csvCell(own ? coord(own.lat) : '', true),
      csvCell(own ? coord(own.lng) : '', true),
      csvCell(googleLink(place)),
    ];
  });
  return `\ufeff${[head.map((cell) => csvCell(cell)), ...rows].map((row) => row.join(',')).join('\r\n')}\r\n`;
}

/** A file name from the list's own: letters, figures and hyphens only, so that no path can be made of it. */
export function fileName(title: string, extension: 'kml' | 'csv'): string {
  const slug = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'places'}.${extension}`;
}

export const MIME = { kml: 'application/vnd.google-earth.kml+xml', csv: 'text/csv' } as const;
