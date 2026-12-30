/** Why a file could not be read, and the words for it. */

export type ReadProblem =
  | 'too-big'
  | 'unpacks-too-big'
  | 'old-excel'
  | 'numbers-app'
  | 'open-document'
  | 'not-a-sheet'
  | 'damaged'
  | 'unsafe'
  | 'empty'
  /** What Letterboxd hands over, brought to the page for spreadsheets. */
  | 'letterboxd'
  | 'not-letterboxd';

/** The only thing the reader throws. `readFile` turns anything else into one. */
export class SheetError extends Error {
  constructor(readonly problem: ReadProblem) {
    super(problem);
    this.name = 'SheetError';
  }
}

export interface ProblemWords {
  title: string;
  /** What to do about it. */
  advice: string;
}

const WORDS: Record<ReadProblem, ProblemWords> = {
  'too-big': {
    title: 'That file is too big',
    advice: '5 MB is the most that can be read here. Copy just the cells you want and paste them instead.',
  },
  'unpacks-too-big': {
    title: 'There is far too much inside that file',
    advice: 'It is small, but opens out into more than can be read here. Copy just the cells you want and paste them instead.',
  },
  'old-excel': {
    title: 'That is an older Excel file, or one with a password',
    advice: 'Open it in Excel, choose File, Save As, and pick “Excel Workbook (.xlsx)” with no password. Then choose the new file here.',
  },
  'numbers-app': {
    title: 'That is a Numbers file',
    advice: 'Open it in Numbers, choose Export To, then Excel or CSV. Then choose the new file here.',
  },
  'open-document': {
    title: 'That is an OpenDocument file',
    advice: 'Open it, choose Save As, and pick Excel (.xlsx) or CSV. Then choose the new file here.',
  },
  'not-a-sheet': {
    title: 'That is not a spreadsheet',
    advice: 'Files ending in .xlsx, .csv or .tsv can be read. Or copy the cells and paste them.',
  },
  damaged: {
    title: 'That file is damaged, or only part of it arrived',
    advice: 'Open it in Excel or Google Sheets and save a new copy, then try that one.',
  },
  unsafe: {
    title: 'That file has something in it a spreadsheet should not',
    advice: 'It was not opened. Save a new copy from Excel or Google Sheets, or copy the cells and paste them.',
  },
  letterboxd: {
    title: 'That is what Letterboxd gave you',
    advice: 'It has a page of its own, which brings in your diary, ratings, reviews and watchlist together. Press “Bring in from Letterboxd” below and choose it there.',
  },
  'not-letterboxd': {
    title: 'That did not come from Letterboxd',
    advice: 'Choose the zip Letterboxd gave you, just as it arrived.',
  },
  empty: {
    title: 'There is nothing in it',
    advice: 'No cell on any sheet has anything written in it. Is it the right file?',
  },
};

export const problemWords = (problem: ReadProblem): ProblemWords => WORDS[problem];
