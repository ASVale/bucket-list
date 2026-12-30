/** Finding "simmer for 10 minutes" in a step, so a timer can be offered for it. */
import { NUMBER, numberIn } from './quantity';

export interface StepDuration {
  /** As it is written: "10-12 minutes". */
  text: string;
  /** The shorter end of a range: better to look too soon than too late. */
  seconds: number;
}

const HOUR = '(?:hours?|hrs?|h)';
const MINUTE = '(?:minutes?|mins?|min|m)';
const SECOND = '(?:seconds?|secs?|sec)';
const RANGE = `(?:\\s*(?:-|–|—|to|or)\\s*${NUMBER})?`;
const FIND = new RegExp(
  `(?:(half an hour|an hour and a half|an hour|a minute)|(${NUMBER})${RANGE}[\\s-]*${HOUR}(?:,?\\s*(?:and\\s*)?(${NUMBER})[\\s-]*${MINUTE})?|(${NUMBER})${RANGE}[\\s-]*${MINUTE}|(${NUMBER})${RANGE}[\\s-]*${SECOND})(?![a-z])`,
  'gi',
);
const IN_WORDS: Record<string, number> = { 'half an hour': 1800, 'an hour': 3600, 'an hour and a half': 5400, 'a minute': 60 };
const LONGEST = 24 * 3600;

/**
 * Every length of time in a step, in order. "Every 10 minutes" is how often and
 * not how long, so it is left out, as is anything over a day.
 */
export function durationsIn(step: string): StepDuration[] {
  const found: StepDuration[] = [];
  for (const match of step.matchAll(FIND)) {
    const [text, words, hours, extra, minutes, seconds] = match;
    const before = step.slice(0, match.index);
    if (/\b(?:every|each)\s+$/i.test(before) || /[\d.,/]$/.test(before)) continue;
    const length = Math.round(
      words
        ? IN_WORDS[words.toLowerCase()]
        : hours
          ? numberIn(hours) * 3600 + (extra ? numberIn(extra) * 60 : 0)
          : minutes ? numberIn(minutes) * 60 : numberIn(seconds),
    );
    if (length > 0 && length <= LONGEST && !found.some((one) => one.seconds === length)) found.push({ text, seconds: length });
  }
  return found;
}

/** What is left on a timer: "9:05", "1:20:00". */
export function clockFace(seconds: number): string {
  const left = Math.max(0, Math.ceil(seconds));
  const [h, m, s] = [Math.floor(left / 3600), Math.floor((left % 3600) / 60), left % 60];
  const two = (value: number) => String(value).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}
