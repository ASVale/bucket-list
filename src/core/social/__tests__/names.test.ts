import { checkText } from '../filter';
import { isReservedUsername, looksOfficial, RESERVED_USERNAMES } from '../names';
import { changesDirection, cleanLine, foldForSearch, lengthOf, normaliseLine, normaliseParagraphs, skeleton, wordsOf } from '../text';

describe('normalising text', () => {
  it('removes invisible and direction-changing characters', () => {
    expect(normaliseLine('  Sam\u202e \u200bLee\u0000 ')).toBe('Sam Lee');
  });

  it('keeps emoji joiners, so a family stays a family', () => {
    const family = '👩\u200d👧';
    expect(normaliseLine(family)).toBe(family);
  });

  it.each([
    0x3164, 0x1160, 0xffa0, 0x2800, 0xad, 0x61c, 0x180e, 0x34f, 0xfe0f, 0x200c, 0x200d, 0xe0041, 0x206a, 0xd800,
  ])('leaves nothing of a name made only of U+%p', (code) => {
    const char = String.fromCodePoint(code);
    expect(normaliseLine(` ${char}${char} `)).toBe('');
    expect(normaliseParagraphs(`${char}\n${char}`)).toBe('');
    expect(normaliseLine(`Ra${char}chel`)).toBe('Rachel');
  });

  it.each([
    '👩\u200d👧', '👨🏽\u200d⚕\ufe0f', '❤\ufe0f\u200d🔥', '❤\ufe0f', '1\ufe0f\u20e3 thing', '🇬🇧',
    '\u{1f3f4}\u{e0067}\u{e0062}\u{e0073}\u{e0063}\u{e0074}\u{e007f}',
    'می\u200cخواهم', 'क्\u200dष', 'กี่', 'שָׁלוֹם', 'Zoë Ngữ',
  ])('leaves %j as it is', (text) => {
    expect(normaliseLine(text)).toBe(text.normalize('NFC'));
  });

  it('keeps tag characters only as a whole flag', () => {
    const hidden = [...'hello'].map((char) => String.fromCodePoint(0xe0000 + char.charCodeAt(0))).join('');
    expect(normaliseLine(`Sam${hidden}`)).toBe('Sam');
    expect(normaliseLine(`🏴${hidden}`)).toBe('🏴');
  });

  it('cuts short a pile of accents', () => {
    expect(normaliseLine(`x${'\u0336'.repeat(29)}y`)).toBe(`x${'\u0336'.repeat(3)}y`);
    expect(normaliseLine('\u0336\u0336')).toBe('');
  });

  it('gives the same answer when cleaned twice', () => {
    const messy = ' e\u200d\u0301\ufe0f\u034f\u0301 \u200d👩\u200d x\u3164 ';
    expect(normaliseLine(normaliseLine(messy))).toBe(normaliseLine(messy));
  });

  it('cuts a line to length by characters', () => {
    expect(cleanLine(' Milk\u202e\n and   eggs ', 40)).toBe('Milk and eggs');
    expect(cleanLine('Milk and eggs', 5)).toBe('Milk');
    expect(cleanLine('👍'.repeat(5), 3)).toBe('👍👍👍');
    expect(cleanLine('👩\u200d👧', 2)).toBe('👩');
    expect(cleanLine('\u3164', 40)).toBe('');
  });

  it('knows characters that change direction', () => {
    expect(changesDirection('a\u202eb')).toBe(true);
    expect(changesDirection('שלום')).toBe(false);
  });

  it('turns line breaks into spaces for one-line text', () => {
    expect(normaliseLine('a\r\nb\tc')).toBe('a b c');
  });

  it('keeps single blank lines in longer text', () => {
    expect(normaliseParagraphs(' one \r\n\n\n\n two\u200b ')).toBe('one\n\ntwo');
  });

  it('counts characters, not UTF-16 units', () => {
    expect(lengthOf('👍👍')).toBe(2);
  });

  it('ignores case and accents when searching', () => {
    expect(foldForSearch('Amélie')).toBe('amelie');
  });

  it('splits words at punctuation, underscores and emoji', () => {
    expect(wordsOf('wild_swims, été 🌊 2026')).toEqual(['wild', 'swims', 'été', '2026']);
  });
});

describe('skeleton', () => {
  it.each(['admin', 'Adm1n', 'ADMIN', 'аdmіn', '@dm!n'])('reads %s as admin', (name) => {
    expect(skeleton(name)).toBe(skeleton('admin'));
  });

  it('reads rn as m', () => {
    expect(skeleton('adrnin')).toBe(skeleton('admin'));
  });
});

describe('reserved and official-looking names', () => {
  it('refuses every reserved name', () => {
    for (const name of RESERVED_USERNAMES) expect(isReservedUsername(name)).toBe(true);
  });

  it.each(['supp0rt', 'adm1n', 'buck3t_l1st', 'bucketlist', '0fficial'])('refuses %s', (name) => {
    expect(isReservedUsername(name)).toBe(true);
  });

  it.each(['admin_dan', 'dan_supp0rt', 'thebucketlist', 'bucket_list_help', 'Bucket List Team', 'Оfficial Sam'])(
    'sees %s as official-looking',
    (name) => {
      expect(looksOfficial(name)).toBe(true);
    },
  );

  it.each(['badminton_fan', 'rachel_o', 'staffordshire', 'supporter92', 'Rachel Okafor'])(
    'has no quarrel with %s',
    (name) => {
      expect(isReservedUsername(name) || looksOfficial(name)).toBe(false);
    },
  );
});

describe('checkText', () => {
  const rules = { blockedTerms: ['grommet'], maxLinks: 1 };

  it.each(['You GROMMET', 'gr0mmet!', 'big_grommet', 'grömmet'])('refuses %s', (text) => {
    expect(checkText(text, rules)).toEqual({ ok: false, rule: 'blocked-term' });
  });

  it('leaves longer words that contain a blocked one alone', () => {
    expect(checkText('grommeting is a craft', rules)).toEqual({ ok: true });
  });

  it('allows one link but not several', () => {
    expect(checkText('see https://example.com/a', rules).ok).toBe(true);
    expect(checkText('https://a.example www.b.example', rules)).toEqual({
      ok: false,
      rule: 'too-many-links',
    });
  });

  it('ships with no blocked terms of its own', () => {
    expect(checkText('grommet')).toEqual({ ok: true });
  });
});
