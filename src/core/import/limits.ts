/**
 * How much of a file is ever looked at. A spreadsheet can come from anywhere,
 * so each of these is a wall and not a guideline.
 */
export const IMPORT_LIMITS = {
  /** Size of the file itself. */
  fileBytes: 5 * 1024 * 1024,
  /** What any one part of an .xlsx may unpack to, counted as it unpacks. */
  partBytes: 25 * 1024 * 1024,
  /** What all the parts that are read may unpack to together. */
  totalBytes: 50 * 1024 * 1024,
  /** Parts inside an .xlsx. An ordinary one has about a dozen. */
  parts: 2000,
  /** Rows with something in them that are kept, headings included. */
  rows: 2000,
  columns: 40,
  /** Sheets offered from one workbook. */
  sheets: 30,
  /**
   * Letters kept of one cell: a whole recipe's method, at its longest. Each kind
   * of text is then cut to its own limit.
   */
  cell: 16_000,
  /** Different pieces of text remembered from one workbook. */
  strings: 200_000,
  /** Merged areas looked at. */
  merges: 5000,
} as const;
