import { PASTE_LIMIT, readLines, tellLines } from '../paste';

const MAX = 120;

describe('readLines', () => {
  test('one typed line is one title, kept as typed', () => {
    expect(readLines('  3) Men  ', [], MAX).add).toEqual(['3) Men']);
  });

  test('splits on every kind of new line, trims, and drops blanks', () => {
    const read = readLines('Milk\r\n  Eggs \n\n\tButter\r', [], MAX);
    expect(read.add).toEqual(['Milk', 'Eggs', 'Butter']);
    expect(read.blanks).toBe(1);
  });

  test('ignores the new line that ends a paste', () => {
    expect(readLines('Milk\nEggs\n\n', [], MAX).blanks).toBe(0);
  });

  test('drops repeats, ignoring case and accents, against the list and itself', () => {
    const read = readLines('Amélie\namelie\nJaws\nArrival', ['JAWS'], MAX);
    expect(read.add).toEqual(['Amélie', 'Arrival']);
    expect(read.duplicates).toBe(2);
  });

  test('takes off bullets, numbers and tick boxes but not titles that start with a number', () => {
    const read = readLines('- Milk\n2. Eggs\n[x] Butter\n- [ ] Jam\n12 Angry Men\n1917\n☐ Tea', [], MAX);
    expect(read.add).toEqual(['Milk', 'Eggs', 'Butter', 'Jam', '12 Angry Men', '1917', 'Tea']);
  });

  test('cuts long titles without splitting a symbol, and says how many', () => {
    const read = readLines(`${'😀'.repeat(130)}\nShort`, [], MAX);
    expect([...read.add[0]]).toHaveLength(MAX);
    expect(read.shortened).toBe(1);
  });

  test('stops at the limit for one paste', () => {
    const text = Array.from({ length: PASTE_LIMIT + 7 }, (_, index) => `Thing ${index}`).join('\n');
    const read = readLines(text, [], MAX);
    expect(read.add).toHaveLength(PASTE_LIMIT);
    expect(read.over).toBe(7);
  });
});

describe('tellLines', () => {
  const tell = (text: string, existing: string[] = []) => tellLines(readLines(text, existing, MAX), 'film', MAX);

  test('says nothing about a single line or an empty one', () => {
    expect(tell('Jaws')).toBeNull();
    expect(tell('   ')).toBeNull();
  });

  test('counts what was added and why the rest was not', () => {
    expect(tell('Jaws\nJaws\n\nAlien\nArrival')).toBe(
      'Added three films. Skipped 2: 1 already on the list, 1 blank.',
    );
  });

  test('explains a lone repeat', () => {
    expect(tell('jaws', ['Jaws'])).toBe('Nothing added. That one is already on the list.');
  });

  test('mentions titles that were cut', () => {
    expect(tell(`${'a'.repeat(121)}\nJaws`)).toBe(
      'Added two films. 1 was too long, so cut to 120 letters.',
    );
  });
});
