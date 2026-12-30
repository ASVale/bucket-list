import { strToU8, zipSync } from 'fflate';

import { DOTNET_PACKAGING, PYTHON_ZIPFILE } from '../__fixtures__/otherWriters';
import { DATE, OWN_DATE, PERCENT, xlsx, type Made } from '../__fixtures__/makeXlsx';
import { IMPORT_LIMITS } from '../limits';
import { problemWords, SheetError, type ReadProblem } from '../problem';
import { readFile, readPasted } from '../read';
import type { Cell, Sheet } from '../sheet';
import { runInSlices, runNow } from '../slices';

const fromBase64 = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
const book = (bytes: Uint8Array, name = 'test.xlsx') => runNow(readFile(bytes, name));
const made = (options: Made) => book(xlsx(options));
const cells = (sheet: Sheet): Cell[][] => sheet.rows.map((row) => row.cells);
const csv = (text: string, name = 'test.csv') => cells(book(strToU8(text), name).sheets[0]);

function problemWith(read: () => unknown): ReadProblem | 'fine' {
  try {
    read();
    return 'fine';
  } catch (error) {
    // Nothing but this may ever come out.
    if (!(error instanceof SheetError)) throw error;
    return error.problem;
  }
}

describe('an .xlsx', () => {
  it('gives text, numbers, yes and no, percentages and dates', () => {
    const { sheets } = made({
      sheets: [{ rows: [['Film', 7.5, true, false, { v: 45292, s: DATE }, { v: 45292.75, s: OWN_DATE }, { v: 0.85, s: PERCENT }]] }],
    });
    expect(cells(sheets[0])).toEqual([['Film', 7.5, true, false, { on: '2024-01-01' }, { on: '2024-01-01', at: '18:00' }, '85%']]);
  });

  it('counts dates from 1904 where the workbook says so, and gets round 29 February 1900', () => {
    const rows = [[{ v: 43830, s: DATE }], [{ v: 1, s: DATE }], [{ v: 59, s: DATE }], [{ v: 61, s: DATE }]];
    expect(cells(made({ sheets: [{ rows }], date1904: true }).sheets[0])[0]).toEqual([{ on: '2024-01-01' }]);
    expect(cells(made({ sheets: [{ rows }] }).sheets[0]).slice(1)).toEqual([
      [{ on: '1900-01-01' }], [{ on: '1900-02-28' }], [{ on: '1900-03-01' }],
    ]);
  });

  it('puts shared text together from its runs, without the guide to saying it', () => {
    const strings =
      '<si><t>Plain &amp; simple</t></si><si><r><t>Two </t></r><r><rPr><b/></rPr><t>runs</t></r><rPh sb="0" eb="1"><t>no</t></rPh></si><si><t>a_x000A_b</t></si><si/>';
    const data = '<row><c t="s"><v>0</v></c><c t="s"><v>1</v></c><c t="s"><v>2</v></c><c t="s"><v>3</v></c><c t="s"><v>99</v></c></row>';
    expect(cells(made({ sheets: [{ data }], strings }).sheets[0])).toEqual([['Plain & simple', 'Two runs', 'a\nb']]);
  });

  it('reads the answer to a formula and never the formula', () => {
    const sheet = made({
      sheets: [{ rows: [[
        { raw: '<c r="REF" t="str"><f>HYPERLINK("https://example.com/steal","Seven")</f><v>Seven</v></c>' },
        { raw: '<c r="REF"><f>1+1</f><v>2</v></c>' },
        { raw: '<c r="REF"><f>1+1</f></c>' },
        { raw: '<c r="REF" t="e"><f>1/0</f><v>#DIV/0!</v></c>' },
      ]] }],
    }).sheets[0];
    expect(cells(sheet)).toEqual([['Seven', 2]]);
    expect(sheet).toMatchObject({ unanswered: 1, faults: 1 });
  });

  it('keeps gaps, and the numbers rows have in the spreadsheet', () => {
    const data = '<row r="3"><c r="B3"><v>1</v></c></row><row r="7"/><row r="9"><c r="D9"><v>2</v></c></row>';
    const [sheet] = made({ sheets: [{ data }] }).sheets;
    expect(sheet.rows).toEqual([{ number: 3, cells: [null, 1] }, { number: 9, cells: [null, null, null, 2] }]);
    expect(sheet.width).toBe(4);
  });

  it('reads every sheet but the hidden ones', () => {
    const { sheets, hidden } = made({
      sheets: [{ name: 'Seen', rows: [['a']] }, { name: 'Not', rows: [['b']], hidden: true }, { name: 'To see &amp; do', rows: [['c']] }, { rows: [] }],
    });
    expect(sheets.map(({ name }) => name)).toEqual(['Seen', 'To see & do']);
    expect(hidden).toBe(1);
  });

  it('takes merged cells to say what their top left one does', () => {
    const [sheet] = made({
      sheets: [{
        rows: [['Mains', 'Pie'], [null, 'Curry'], [null, 'Stew'], ['Puddings', 'Crumble']],
        after: '<mergeCells><mergeCell ref="A1:A3"/><mergeCell ref="A4:B4"/><mergeCell ref="nonsense"/><mergeCell ref="A2:XFD1048576"/></mergeCells>',
      }],
    }).sheets;
    expect(cells(sheet)).toEqual([['Mains', 'Pie'], ['Mains', 'Curry'], ['Mains', 'Stew'], ['Puddings', 'Crumble']]);
  });

  it.each([
    ['Python', PYTHON_ZIPFILE, 'Watched', [
      ['Film', 'Watched on', 'Stars', 'Notes'],
      ['Paddington 2', { on: '2024-01-01' }, 5, 'Marmalade & kindness'],
      ['Aftersun', { on: '2024-03-15', at: '18:00' }, 4],
      ['Amélie', null, null, '“Très” good'],
    ]],
    ['.NET', DOTNET_PACKAGING, 'Pubs', [
      ['Pub', 'Visited', 'When'], ['The Mayflower ', true, { on: '2024-01-01' }], ['The Eagle', false],
    ]],
  ])('reads one written by %s', (_, file, name, expected) => {
    const { sheets } = book(fromBase64(file));
    expect(sheets.map((sheet) => sheet.name)).toEqual([name]);
    expect(cells(sheets[0])).toEqual(expected);
  });
});

describe('the guards', () => {
  it('refuses a file over 5 MB unread', () => {
    expect(problemWith(() => book(new Uint8Array(IMPORT_LIMITS.fileBytes + 1)))).toBe('too-big');
    expect(problemWith(() => runNow(readPasted('a'.repeat(IMPORT_LIMITS.fileBytes + 1))))).toBe('too-big');
  });

  it('stops a part that unpacks past the limit, whatever size it claims to be', () => {
    const bomb = xlsx({ sheets: [{ rows: [['a']] }], parts: { 'xl/sharedStrings.xml': new Uint8Array(IMPORT_LIMITS.partBytes + 10) } });
    expect(bomb.length).toBeLessThan(200_000);
    expect(problemWith(() => book(bomb))).toBe('unpacks-too-big');
    // The same, with every size in the directory set to 12 bytes.
    const view = new DataView(bomb.buffer);
    for (let at = 0; at + 46 < bomb.length; at++) if (view.getUint32(at, true) === 0x02014b50) view.setUint32(at + 24, 12, true);
    expect(problemWith(() => book(bomb))).toBe('unpacks-too-big');
  });

  it('stops parts that are each allowed but too much together', () => {
    const spaces = new Uint8Array(IMPORT_LIMITS.partBytes - 100).fill(32);
    const sheets = [{ name: 'a' }, { name: 'b' }, { name: 'c' }];
    const parts = Object.fromEntries(sheets.map((_, i) => [`xl/worksheets/sheet${i + 1}.xml`, spaces]));
    expect(problemWith(() => book(xlsx({ sheets, parts })))).toBe('unpacks-too-big');
  });

  it('never opens a part it has no use for', () => {
    const parts = { 'xl/media/image1.png': new Uint8Array(IMPORT_LIMITS.partBytes * 2), 'xl/vbaProject.bin': new Uint8Array(9) };
    expect(cells(made({ sheets: [{ rows: [['a']] }], parts }).sheets[0])).toEqual([['a']]);
  });

  it('reads 2,000 rows and 40 columns, and says that there was more', () => {
    const [sheet] = made({ sheets: [{ rows: Array.from({ length: 5000 }, (_, i) => [`Film ${i}`]) }] }).sheets;
    expect(sheet).toMatchObject({ width: 1, rowsOver: 3000, columnsOver: false });
    expect(sheet.rows).toHaveLength(2000);
    const [wide] = made({ sheets: [{ rows: [Array.from({ length: 60 }, (_, i) => i)] }] }).sheets;
    expect(wide).toMatchObject({ width: 40, columnsOver: true });
    const text = book(strToU8('a,b\n'.repeat(5000)), 'a.csv').sheets[0];
    expect([text.rows.length, text.rowsOver]).toEqual([2000, 3000]);
    expect(book(strToU8(`${'a,'.repeat(60)}a\n`), 'a.csv').sheets[0]).toMatchObject({ width: 40, columnsOver: true });
  });

  it('is not made to build a million rows by a row number', () => {
    const data = '<row r="1048576"><c r="XFD1048576"><v>1</v></c><c r="A1048576"><v>1</v></c></row>';
    const [sheet] = made({ sheets: [{ data }] }).sheets;
    expect(sheet.rows).toEqual([{ number: 1048576, cells: [1] }]);
    expect(sheet.columnsOver).toBe(true);
  });

  it('keeps only so much of one cell', () => {
    const [[cell]] = cells(made({ sheets: [{ rows: [['x'.repeat(200_000)]] }] }).sheets[0]);
    expect((cell as string).length).toBeLessThanOrEqual(IMPORT_LIMITS.cell + 1);
    const [[quoted]] = csv(`"${'x""'.repeat(50_000)}"`);
    expect((quoted as string).length).toBeLessThan(IMPORT_LIMITS.cell * 8);
  });

  it.each([
    '<!DOCTYPE x [<!ENTITY a "aaaa"><!ENTITY b "&a;&a;&a;">]>',
    '<!doctype worksheet SYSTEM "https://example.com/x.dtd">',
    '<!ENTITY a SYSTEM "file:///etc/passwd">',
  ])('refuses definitions: %s', (definition) => {
    for (const part of ['xl/workbook.xml', 'xl/sharedStrings.xml', 'xl/worksheets/sheet1.xml', 'xl/styles.xml', '_rels/.rels']) {
      expect(problemWith(() => made({ sheets: [{ rows: [['a']] }], parts: { [part]: `<?xml version="1.0"?>${definition}<x/>` } }))).toBe('unsafe');
    }
    // Nor hidden in another alphabet.
    const wide = new Uint8Array([0xff, 0xfe, ...[...definition].flatMap((char) => [char.charCodeAt(0), 0])]);
    expect(problemWith(() => made({ sheets: [{}], parts: { 'xl/worksheets/sheet1.xml': wide } }))).toBe('unsafe');
  });

  it('leaves entities it was not born with as they are', () => {
    const data = '<row><c t="inlineStr"><is><t>&xxe; &#65;&#x42; &lt;b&gt;</t></is></c></row>';
    expect(cells(made({ sheets: [{ data }] }).sheets[0])).toEqual([['&xxe; AB <b>']]);
  });

  it('goes nowhere outside the file', () => {
    const fetched = jest.fn();
    const before = globalThis.fetch;
    globalThis.fetch = fetched as never;
    const parts = {
      'xl/_rels/workbook.xml.rels':
        '<Relationships><Relationship Id="s0" Type="x/worksheet" Target="https://example.com/s.xml" TargetMode="External"/></Relationships>',
    };
    expect(problemWith(() => made({ sheets: [{ rows: [['a']] }], parts }))).toBe('empty');
    globalThis.fetch = before;
    expect(fetched).not.toHaveBeenCalled();
  });

  it('lets no name in a file become a property', () => {
    const strings = '<si><t>__proto__</t></si><si><t>constructor</t></si>';
    const { sheets } = made({
      sheets: [{ name: '__proto__', rows: [['__proto__', 'constructor', 'toString'], ['polluted', 'yes', 'no']] }],
      strings,
      parts: { '__proto__': 'x', '__proto__/polluted': 'x', 'constructor/prototype/polluted': 'x' },
    });
    expect(sheets[0].name).toBe('__proto__');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.keys(Object.prototype)).toEqual([]);
  });

  it('refuses too many parts, and a zip that is locked', () => {
    const crowd = Object.fromEntries(Array.from({ length: IMPORT_LIMITS.parts + 1 }, (_, i) => [`${i}`, new Uint8Array(0)]));
    expect(problemWith(() => book(zipSync(crowd)))).toBe('unsafe');
    const locked = xlsx({ sheets: [{ rows: [['a']] }] });
    const view = new DataView(locked.buffer);
    for (let at = 0; at + 46 < locked.length; at++) if (view.getUint32(at, true) === 0x02014b50) view.setUint16(at + 8, 1, true);
    expect(problemWith(() => book(locked))).toBe('old-excel');
  });

  it('is not slowed to a crawl by awkward markup', () => {
    const started = Date.now();
    const awkward = [
      `<row ${'a '.repeat(400_000)}>`,
      `<row a${'='.repeat(400_000)}>`,
      '<c'.repeat(400_000),
      '<c r="'.repeat(200_000),
      `<c t="inlineStr"><is><t>${'&'.repeat(500_000)}</t></is></c>`,
      '<![CDATA[]]>'.repeat(100_000),
      `<mergeCells>${'<mergeCell ref="A1:A1048576"/>'.repeat(20_000)}</mergeCells>`,
    ];
    for (const data of awkward) problemWith(() => made({ sheets: [{ data }] }));
    for (const text of ['"'.repeat(1_000_001), '",'.repeat(500_000), '\n'.repeat(1_000_000), '"a'.repeat(400_000)]) {
      problemWith(() => csv(text));
    }
    expect(Date.now() - started).toBeLessThan(10_000);
  });

  it('has something to say about files that are not spreadsheets', () => {
    const zip = (...names: string[]) => zipSync(Object.fromEntries(names.map((name) => [name, strToU8('x')])));
    const cases: [ReadProblem, Uint8Array][] = [
      ['old-excel', new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0])],
      ['numbers-app', zip('Index/Document.iwa', 'Metadata/Properties.plist')],
      ['open-document', zip('mimetype', 'content.xml')],
      ['not-a-sheet', zip('word/document.xml', '[Content_Types].xml')],
      ['not-a-sheet', strToU8('%PDF-1.7 hello')],
      ['not-a-sheet', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 13])],
      ['not-a-sheet', strToU8('<!DOCTYPE html><table><tr><td>a</td></tr></table>')],
      ['empty', new Uint8Array(0)],
      ['empty', strToU8(' , ,\n,,')],
      ['empty', xlsx({ sheets: [{}] })],
      ['damaged', strToU8('PK and then nothing')],
    ];
    for (const [problem, bytes] of cases) {
      expect(problemWith(() => book(bytes))).toBe(problem);
      expect(problemWords(problem).advice).toMatch(/[.?]$/);
    }
  });

  /** Seeded, so that a failure can be run again. */
  const random = (seed: number) => () => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };

  it('comes back with an answer or a reason for any broken file', () => {
    const good = [
      xlsx({ sheets: [{ rows: [['Film', 'Date'], ['Aftersun', { v: 45292, s: DATE }], ['Up', 'x']] }], strings: '<si><t>a</t></si>' }),
      fromBase64(PYTHON_ZIPFILE),
      fromBase64(DOTNET_PACKAGING),
      strToU8('Film,"Date, seen"\r\n"Lock, Stock",01/02/2024\r\n"a ""b""",é\r\n'),
    ];
    const next = random(20261229);
    const seen = new Map<string, number>();
    const note = (bytes: Uint8Array) => {
      const problem = problemWith(() => book(bytes));
      seen.set(problem, (seen.get(problem) ?? 0) + 1);
    };
    for (const file of good) {
      for (let length = 0; length < file.length; length += Math.max(1, Math.floor(file.length / 150))) note(file.slice(0, length));
      for (let round = 0; round < 600; round++) {
        const bent = file.slice();
        for (let flips = 1 + Math.floor(next() * 8); flips > 0; flips--) {
          bent[Math.floor(next() * bent.length)] ^= 1 << Math.floor(next() * 8);
        }
        note(bent);
      }
    }
    // Broken inside as well: the zip is sound and what is in it is not.
    const sheet = '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Film &amp; more</t></is></c><c r="B1" s="1"><v>45292</v></c></row></sheetData></worksheet>';
    for (let round = 0; round < 600; round++) {
      const letters = [...sheet];
      for (let flips = 1 + Math.floor(next() * 5); flips > 0; flips--) {
        letters[Math.floor(next() * letters.length)] = String.fromCharCode(32 + Math.floor(next() * 95));
      }
      const text = next() < 0.4 ? letters.slice(0, Math.floor(next() * letters.length)).join('') : letters.join('');
      note(xlsx({ sheets: [{}], parts: { 'xl/worksheets/sheet1.xml': text } }));
    }
    expect([...seen.values()].reduce((a, b) => a + b)).toBeGreaterThan(3000);
    expect(seen.get('damaged')).toBeGreaterThan(100);
  });
});

describe('text files', () => {
  it('reads quotes, commas and new lines inside cells', () => {
    expect(csv('Film,Note\r\n"Lock, Stock","He said ""no"".\r\nTwice."\r\nUp,\r\n')).toEqual([
      ['Film', 'Note'], ['Lock, Stock', 'He said "no".\nTwice.'], ['Up'],
    ]);
  });

  it('works out what is between the cells', () => {
    expect(csv('a;b;c\n1,5;2;3\n')).toEqual([['a', 'b', 'c'], ['1,5', '2', '3']]);
    expect(csv('a\tb\n1, 2\t3\n')).toEqual([['a', 'b'], ['1, 2', '3']]);
    expect(csv('a,b\n"x;y;z",2\n')).toEqual([['a', 'b'], ['x;y;z', '2']]);
    expect(csv('sep=|\na|b\n')).toEqual([['a', 'b']]);
    expect(csv('a,b\tc\n', 'x.tsv')).toEqual([['a,b', 'c']]);
    // A list of names, one with a comma in it, is still one column.
    expect(csv('Up\nLock, Stock and Two Smoking Barrels\nHeat\nSeven\n')).toEqual([
      ['Up'], ['Lock, Stock and Two Smoking Barrels'], ['Heat'], ['Seven'],
    ]);
  });

  it('takes a quote that is never closed for an ordinary character', () => {
    expect(csv('Name,Size\n"Heroes,12\nHeat,7\n')).toEqual([['Name', 'Size'], ['"Heroes', '12'], ['Heat', '7']]);
  });

  it('knows its alphabets', () => {
    expect(csv('\ufeffFilm\nAmélie\n')).toEqual([['Film'], ['Amélie']]);
    const windows = new Uint8Array([...strToU8('Film\nAm'), 0xe9, ...strToU8('lie '), 0x93, 0x31, 0x94, 0x80, 10]);
    expect(cells(book(windows, 'a.csv').sheets[0])).toEqual([['Film'], ['Amélie “1”€']]);
    const text = 'Film\tDate\nAmélie\t1';
    const wide = new Uint8Array([0xff, 0xfe, ...[...text].flatMap((char) => [char.charCodeAt(0) & 255, char.charCodeAt(0) >> 8])]);
    expect(cells(book(wide, 'a.txt').sheets[0])).toEqual([['Film', 'Date'], ['Amélie', '1']]);
  });

  it('reads cells copied from a spreadsheet, and a plain list', () => {
    const pasted = (text: string) => cells(runNow(readPasted(text)).sheets[0]);
    expect(pasted('Film\tNote\nUp\t"Two\nlines"\n')).toEqual([['Film', 'Note'], ['Up', 'Two\nlines']]);
    expect(pasted('Lock, Stock and Two Smoking Barrels')).toEqual([['Lock, Stock and Two Smoking Barrels']]);
    expect(pasted('Me, Myself\nUp')).toEqual([['Me, Myself'], ['Up']]);
    expect(pasted('Up, yes\nHeat, no\n')).toEqual([['Up', ' yes'], ['Heat', ' no']]);
    expect(problemWith(() => pasted('  \n'))).toBe('empty');
  });
});

describe('doing it in slices', () => {
  it('rests between pieces of work, and can be given up', async () => {
    let time = 0;
    let rests = 0;
    const bytes = xlsx({ sheets: [{ rows: Array.from({ length: 1900 }, (_, i) => [`Film ${i}`, i, i, i, i]) }] });
    const pace = { now: () => (time += 5), rest: async () => void rests++ };
    const read = await runInSlices(readFile(bytes, 'a.xlsx'), pace);
    expect(read?.sheets[0].rows).toHaveLength(1900);
    expect(rests).toBeGreaterThan(5);
    expect(await runInSlices(readFile(bytes, 'a.xlsx'), { ...pace, stopped: () => true })).toBeNull();
    await expect(runInSlices(readFile(strToU8('PK'), 'a.xlsx'), pace)).rejects.toBeInstanceOf(SheetError);
  });
});
