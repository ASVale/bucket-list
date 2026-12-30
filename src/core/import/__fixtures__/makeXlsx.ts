/** Writes small workbooks for the tests, with whatever oddity is being tested. */
import { strToU8, zipSync, type Zippable } from 'fflate';

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006/relationships';

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Styles: 0 general, 1 a date, 2 a percentage, 3 a date in the person's own format. */
export const DATE = 1;
export const PERCENT = 2;
export const OWN_DATE = 3;

export type Written = string | number | boolean | null | { v: number; s: number } | { raw: string };

export function cellXml(value: Written, reference: string): string {
  if (value === null) return '';
  if (typeof value === 'string') return `<c r="${reference}" t="inlineStr"><is><t>${escape(value)}</t></is></c>`;
  if (typeof value === 'number') return `<c r="${reference}"><v>${value}</v></c>`;
  if (typeof value === 'boolean') return `<c r="${reference}" t="b"><v>${value ? 1 : 0}</v></c>`;
  if ('raw' in value) return value.raw.replace('REF', reference);
  return `<c r="${reference}" s="${value.s}"><v>${value.v}</v></c>`;
}

const letter = (index: number): string =>
  (index >= 26 ? letter(Math.floor(index / 26) - 1) : '') + String.fromCharCode(65 + (index % 26));

export const rowsXml = (rows: readonly (readonly Written[])[], from = 1) =>
  rows
    .map((cells, at) => `<row r="${from + at}">${cells.map((cell, c) => cellXml(cell, `${letter(c)}${from + at}`)).join('')}</row>`)
    .join('');

export interface MadeSheet {
  name?: string;
  rows?: readonly (readonly Written[])[];
  /** Instead of `rows`. */
  data?: string;
  /** After the rows: merged cells and the like. */
  after?: string;
  hidden?: boolean;
}

export interface Made {
  sheets: MadeSheet[];
  date1904?: boolean;
  strings?: string;
  /** Extra or replaced parts. */
  parts?: Record<string, string | Uint8Array>;
}

export function xlsx({ sheets, date1904, strings, parts = {} }: Made): Uint8Array {
  const files: Record<string, string | Uint8Array> = {
    '_rels/.rels': `<Relationships xmlns="${PACKAGE}"><Relationship Id="a" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml':
      `<?xml version="1.0"?><workbook xmlns="${MAIN}" xmlns:r="${REL}"><workbookPr${date1904 ? ' date1904="1"' : ''}/><sheets>` +
      sheets.map(({ name, hidden }, i) => `<sheet name="${name ?? `Sheet${i + 1}`}" sheetId="${i + 1}"${hidden ? ' state="hidden"' : ''} r:id="s${i}"/>`).join('') +
      '</sheets></workbook>',
    'xl/_rels/workbook.xml.rels':
      `<Relationships xmlns="${PACKAGE}">` +
      sheets.map((_, i) => `<Relationship Id="s${i}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
      `<Relationship Id="t" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/><Relationship Id="y" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    'xl/sharedStrings.xml': `<sst xmlns="${MAIN}">${strings ?? ''}</sst>`,
    'xl/styles.xml':
      `<styleSheet xmlns="${MAIN}"><numFmts><numFmt numFmtId="170" formatCode="[$-809]dddd\\ d\\ mmmm&quot; in &quot;yyyy;@"/></numFmts>` +
      '<cellStyleXfs><xf numFmtId="14"/></cellStyleXfs>' +
      '<cellXfs><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="9"/><xf numFmtId="170"/></cellXfs></styleSheet>',
    ...Object.fromEntries(
      sheets.map(({ rows = [], data, after = '' }, i) => [
        `xl/worksheets/sheet${i + 1}.xml`,
        `<worksheet xmlns="${MAIN}"><sheetData>${data ?? rowsXml(rows)}</sheetData>${after}</worksheet>`,
      ]),
    ),
    ...parts,
  };
  const zipped: Zippable = {};
  for (const [name, text] of Object.entries(files)) zipped[name] = typeof text === 'string' ? strToU8(text) : text;
  return zipSync(zipped);
}
