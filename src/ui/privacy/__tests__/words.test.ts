import { PRIVACY_NOTICE_VERSION } from '@/core';

import { noticeWords } from '../words';

it('says when it changed, and stamps the date', () => {
  const words = noticeWords('draft2-2026-12-29', new Date(2026, 11, 29, 9));
  expect(words.title).toBe('The privacy notice has changed');
  expect(words.text).toContain('is dated 29 December 2026.');
  expect(words.stamp).toBe('29 DEC 2026');
});

it('says so beforehand when the new one has not started', () => {
  const words = noticeWords('v1-2027-02-01', new Date(2027, 0, 10));
  expect(words.title).toBe('The privacy notice is changing');
  expect(words.text).toContain('starts on 1 February 2027.');
});

it('has a date for the notice in use, and manages without one', () => {
  expect(noticeWords(PRIVACY_NOTICE_VERSION, new Date()).stamp).not.toBeNull();
  expect(noticeWords('final', new Date())).toMatchObject({ title: 'The privacy notice has changed', stamp: null });
});
