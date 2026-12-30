import { foldLines } from '../objects/foldLines';
import { allOfYou, belongingTo, inSentence, possessive, stampWords } from '../words';

describe('foldLines', () => {
  it('keeps whole words together and stops at the last row', () => {
    expect(foldLines('SOUTH KOREA', 11, 2)).toEqual(['SOUTH KOREA']);
    expect(foldLines('UNITED KINGDOM', 11, 2)).toEqual(['UNITED', 'KINGDOM']);
    expect(foldLines('A B C', 1, 2)).toEqual(['A', 'B']);
  });
  it('cuts a word longer than the board, and has a line for nothing', () => {
    expect(foldLines('LIECHTENSTEIN', 11, 2)).toEqual(['LIECHTENSTE']);
    expect(foldLines('  ', 11, 2)).toEqual(['']);
  });
});

describe('names in sentences', () => {
  it('treats the stand-ins as words and typed names as names', () => {
    expect([possessive('You'), possessive('Them'), possessive('Rachel')]).toEqual(['your', 'their', "Rachel's"]);
    expect([belongingTo('You'), belongingTo('Them'), belongingTo('Rachel')]).toEqual(['yours', 'theirs', "Rachel's"]);
    expect([inSentence('Them'), inSentence('Mo')]).toEqual(['them', 'Mo']);
  });
  it('counts the company', () => {
    expect([allOfYou(2), allOfYou(3)]).toEqual(['both of you', 'all three of you']);
    expect([stampWords(1, 1), stampWords(1, 2), stampWords(2, 2), stampWords(4, 4)]).toEqual([
      'Picked for you', 'Why not?', 'Both said yes', 'All four said yes',
    ]);
  });
});
