import { fitText, widthOf } from '../fitText';

const box = { width: 76, maxLines: 3, max: 17, min: 9 };

describe('fitText', () => {
  it('keeps a short name on one line at full size', () => {
    expect(fitText('The Dove', box)).toEqual({ lines: ['The Dove'], size: 17 });
  });

  it('breaks between words before it shrinks', () => {
    const { lines, size } = fitText('The French House', box);
    expect(lines.length).toBeGreaterThan(1);
    expect(size).toBe(17);
  });

  it('never lets a line run over the mat', () => {
    const long = 'The Extraordinarily Long-Named Place That Nobody Could Fit On A Label';
    const { lines, size } = fitText(long, box);
    expect(lines).toHaveLength(3);
    expect(lines[2].endsWith('…')).toBe(true);
    for (const line of lines) expect(widthOf(line, size)).toBeLessThanOrEqual(box.width);
  });

  it('cuts one enormous word rather than overflowing', () => {
    const { lines } = fitText('Llanfairpwllgwyngyllgogerychwyrndrobwll', box);
    expect(lines).toHaveLength(1);
    expect(lines[0].endsWith('…')).toBe(true);
  });

  it('copes with nothing at all', () => {
    expect(fitText('  ', box).lines).toEqual([]);
  });
});
