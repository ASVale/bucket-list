# Spreadsheets in and out

Pure TypeScript. Nothing here touches the network, the store or the screen.

`readFile` / `readPasted` → `Workbook` → `planFor` → `buildRows` → `admit`

| To do this | Go here |
|---|---|
| Teach it another kind of column | Add a `Target` in `extras.ts` (the marked place). It is guessed, offered, read, shown and exported from that one entry |
| Change a limit | `limits.ts`. Every limit has a test in `__tests__/read.test.ts` |
| Change what a person is told about a bad file | `problem.ts` |

## Why not a library

The app needs the values in a workbook and nothing else: no styles, charts, macros or formulas. `fflate` (MIT, no dependencies) unpacks it and about 650 lines here read the four sorts of XML part that hold values. Common full readers do far more with an untrusted file, and the npm copy of `xlsx` is no longer kept up to date.

## Guards

- 5 MB file; 25 MB for any one part and 50 MB in all once unpacked, counted while unpacking and not taken from what the file claims.
- 2,000 rows, 40 columns, 30 sheets, 16,000 letters a cell. What is over is counted and said.
- Any `<!DOCTYPE` or entity declaration refuses the file. Links to anything outside the file are passed over.
- Formulas are never worked out. The answer saved in the file is read, or the cell is empty.
- Nothing from a file is used as the name of an object's property.
- Reading is a generator (`slices.ts`), so the screen is given a turn every few milliseconds.
- On the way out, text that a spreadsheet would run as a formula gets an apostrophe in front, taken off again if it is brought back.
