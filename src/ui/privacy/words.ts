import { dateOf } from '../settings/legal/types';

const DAY_OF = /(\d{4})-(\d{2})-(\d{2})$/;
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** What the note says, from the version it is about. `now` decides "has" or "will". */
export function noticeWords(version: string, now: Date): { title: string; text: string; stamp: string | null } {
  const about = 'It says what is kept about you, who sees it, and what you can do about it.';
  const [, year, month, day] = DAY_OF.exec(version) ?? [];
  if (!year) return { title: 'The privacy notice has changed', text: about, stamp: null };
  const ahead = new Date(Number(year), Number(month) - 1, Number(day)) > now;
  return {
    title: ahead ? 'The privacy notice is changing' : 'The privacy notice has changed',
    text: `${ahead ? 'The new one starts on' : 'The new one is dated'} ${dateOf(version)}. ${about}`,
    stamp: `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`,
  };
}
