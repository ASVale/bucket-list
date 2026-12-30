import { isEarlierVersion, isNoticeNews, PRIVACY_NOTICE_VERSION, TERMS_VERSION, validateNoticeVersion } from '../legal';

test.each([
  ['draft-2026-12-29', 'draft2-2026-12-29'],
  ['draft9-2026-12-29', 'draft10-2026-12-29'],
  ['draft3-2026-12-28', 'draft2-2026-12-29'],
  ['v9-2026-12-31', 'v1-2027-01-01'],
])('%s came before %s', (earlier, later) => {
  expect(isEarlierVersion(earlier, later)).toBe(true);
  expect(isEarlierVersion(later, earlier)).toBe(false);
});

test.each([['draft-2026-12-29', 'draft-2026-12-29'], ['draft-2026-12-29', 'v2-2026-12-29'], ['old', 'draft-2026-12-29'], ['old', 'new']])(
  'does not guess between %s and %s', (a, b) => {
    expect([isEarlierVersion(a, b), isEarlierVersion(b, a)]).toEqual([false, false]);
  },
);

test('a notice is news until it, or a later one, has been seen', () => {
  expect(isNoticeNews(null)).toBe(true);
  expect(isNoticeNews('draft-2026-12-29', 'draft2-2026-12-29')).toBe(true);
  expect(isNoticeNews('something', 'draft2-2026-12-29')).toBe(true);
  expect(isNoticeNews(PRIVACY_NOTICE_VERSION)).toBe(false);
  expect(isNoticeNews('v1-2027-02-01', 'draft2-2026-12-29')).toBe(false);
});

test('the versions in use can be recorded', () => {
  for (const version of [TERMS_VERSION, PRIVACY_NOTICE_VERSION, 'a'.repeat(40)]) {
    expect(validateNoticeVersion(version)).toEqual({ ok: true, value: version });
  }
  expect(validateNoticeVersion('a'.repeat(41))).toEqual({ ok: false, reason: 'too-long' });
});
