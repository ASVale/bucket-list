import { INTERESTS } from '../interests';
import {
  LIMITS,
  maskEmail,
  validateBio,
  validateComment,
  validateDescription,
  validateDisplayName,
  validateEmail,
  validateGroupName,
  validateInterests,
  validateItemTitle,
  validateListTitle,
  validatePlainId,
  validateReportDetails,
  validateUsername,
} from '../validate';

const reason = (checked: { ok: boolean; reason?: string }) => checked.reason;

describe('validateUsername', () => {
  it('cleans up how people type it', () => {
    expect(validateUsername('  @Rachel_92 ')).toEqual({ ok: true, value: 'rachel_92' });
  });

  it.each([
    ['', 'empty'],
    ['ab', 'too-short'],
    ['a'.repeat(21), 'too-long'],
    ['sam lee', 'bad-characters'],
    ['zoë', 'bad-characters'],
    ['sam-lee', 'bad-characters'],
    ['1234', 'needs-a-letter'],
    ['___', 'needs-a-letter'],
    ['adm1n', 'reserved'],
    ['admin_dan', 'looks-official'],
  ])('refuses %j as %s', (input, expected) => {
    expect(reason(validateUsername(input))).toBe(expected);
  });

  it('accepts both ends of the length range', () => {
    expect(validateUsername('abc').ok).toBe(true);
    expect(validateUsername('a'.repeat(20)).ok).toBe(true);
  });

  it('applies the word filter it is given', () => {
    const rules = { blockedTerms: ['grommet'], maxLinks: 1 };
    expect(reason(validateUsername('big_grommet', rules))).toBe('blocked-term');
  });
});

describe('names, bios and comments', () => {
  it('needs a display name and limits it to 40 characters', () => {
    expect(reason(validateDisplayName(' \u200b '))).toBe('empty');
    expect(validateDisplayName('é'.repeat(40)).ok).toBe(true);
    expect(reason(validateDisplayName('é'.repeat(41)))).toBe('too-long');
    expect(reason(validateDisplayName('Bucket List Support'))).toBe('looks-official');
  });

  it('allows an empty bio and limits it to 160 characters', () => {
    expect(validateBio('  ')).toEqual({ ok: true, value: '' });
    expect(reason(validateBio('x'.repeat(161)))).toBe('too-long');
  });

  it('keeps line breaks in a comment, limited to 500 characters', () => {
    expect(validateComment('one\ntwo')).toEqual({ ok: true, value: 'one\ntwo' });
    expect(reason(validateComment('\n'))).toBe('empty');
    expect(reason(validateComment('x'.repeat(501)))).toBe('too-long');
  });

  it('keeps markup as plain characters', () => {
    expect(validateComment('<b>hi</b>')).toEqual({ ok: true, value: '<b>hi</b>' });
  });

  it.each([
    [validateGroupName, LIMITS.groupName],
    [validateListTitle, LIMITS.listTitle],
    [validateItemTitle, LIMITS.itemTitle],
    [validateDescription, LIMITS.communityDescription],
    [validateReportDetails, LIMITS.reportDetails],
  ])('limits the length of other text (%#)', (validate, max) => {
    expect(validate('x'.repeat(max)).ok).toBe(true);
    expect(reason(validate('x'.repeat(max + 1)))).toBe('too-long');
  });

  it('never filters what a report quotes', () => {
    expect(validateReportDetails('www.a.example www.b.example www.c.example').ok).toBe(true);
  });
});

describe('validateEmail', () => {
  it.each(['jo@example.com', 'jo.bloggs+lists@mail.example.co.uk', "o'neil@example.ie"])(
    'accepts %s',
    (email) => expect(validateEmail(email).ok).toBe(true),
  );

  it('trims and lower-cases', () => {
    expect(validateEmail(' Jo@Example.COM ')).toEqual({ ok: true, value: 'jo@example.com' });
  });

  it.each([
    ['', 'empty'],
    ['jo', 'malformed'],
    ['@example.com', 'malformed'],
    ['jo@', 'malformed'],
    ['jo@example', 'malformed'],
    ['jo@@example.com', 'malformed'],
    ['jo..b@example.com', 'malformed'],
    ['.jo@example.com', 'malformed'],
    ['jo b@example.com', 'malformed'],
    ['jo@-example.com', 'malformed'],
    ['jo@1.2.3.4', 'malformed'],
    ['jo@example.com, sam@example.com', 'malformed'],
    [`${'a'.repeat(250)}@example.com`, 'too-long'],
  ])('refuses %j', (email, expected) => {
    expect(reason(validateEmail(email))).toBe(expected);
  });

  it('masks all but the first letter and the domain', () => {
    expect(maskEmail('jo.bloggs@example.com')).toBe('j•••@example.com');
    expect(maskEmail('nonsense')).toBe('•••');
  });
});

describe('interests and ids', () => {
  it('has 24 interests with unique, stable-looking ids', () => {
    expect(INTERESTS).toHaveLength(24);
    expect(new Set(INTERESTS.map((i) => i.id)).size).toBe(24);
    for (const { id } of INTERESTS) expect(id).toMatch(/^[a-z][a-z-]*$/);
  });

  it('drops repeats and refuses unknown interests', () => {
    expect(validateInterests(['films', 'films'])).toEqual({ ok: true, value: ['films'] });
    expect(reason(validateInterests(['films', 'taxidermy']))).toBe('unknown-interest');
  });

  it('accepts plain ids only', () => {
    expect(validatePlainId('otter-01').ok).toBe(true);
    expect(reason(validatePlainId('<script>'))).toBe('malformed');
  });
});
