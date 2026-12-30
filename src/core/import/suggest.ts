/** What to call the list, going by what the file and its sheets are called. */
import { cleanLine } from '../social/text';

/** What programs call a sheet or a file before anybody has. */
const NOBODY_CHOSE =
  /^(sheet|blad|tabelle|feuil|foglio|hoja|planilha|arkusz|ark|book|workbook|untitled( spreadsheet)?|export|download|data|list|table)[\s_-]*\d*$/i;

export function suggestName(fileName: string, sheetName: string, severalSheets: boolean, most: number): string {
  const file = cleanLine(
    fileName
      .replace(/\.(xlsx|xlsm|csv|tsv|txt)$/i, '')
      .replace(/[_]+/g, ' ')
      .replace(/(\w)-(?=\w)/g, '$1 ')
      // "films (2)", "films - Copy"
      .replace(/\s*\(\d+\)\s*$|\s*-?\s*copy$/i, ''),
    most,
  );
  const sheet = cleanLine(sheetName, most);
  const named = (name: string) => name !== '' && !NOBODY_CHOSE.test(name);
  const [first, second] = severalSheets ? [sheet, file] : [file, sheet];
  const name = named(first) ? first : named(second) ? second : '';
  return name.charAt(0).toUpperCase() + name.slice(1);
}
