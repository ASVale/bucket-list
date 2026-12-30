import type { ItemView } from '@/core';
import { blankTemplate, sheetFileName, toSpreadsheet } from '@/core/import';

import type { Handed } from '../settings/data/copyOfData';
import { handOverFile } from '../settings/data/handOver';

const CSV = 'text/csv';

/** The whole list as a file Excel, Numbers and Google Sheets all open. */
export const saveAsSpreadsheet = (title: string, items: readonly ItemView[]): Promise<Handed> =>
  handOverFile(sheetFileName(title), toSpreadsheet(items), CSV);

export const saveTemplate = (): Promise<Handed> => handOverFile('Blank list.csv', blankTemplate(), CSV);
