/** The names nobody has typed over read as words in a sentence, not as names. */
export const inSentence = (name: string): string =>
  ['You', 'Them', 'Somebody else', 'One more'].includes(name) ? name.toLowerCase() : name;

/** "Rachel's", "James's"; "your" and "their" for the stand-ins. */
export function possessive(name: string): string {
  if (name === 'You') return 'your';
  if (name === 'Them') return 'their';
  return `${inSentence(name)}'s`;
}

/** "Rachel's", "yours", "theirs": whose envelope, without saying envelope. */
export function belongingTo(name: string): string {
  if (name === 'You') return 'yours';
  if (name === 'Them') return 'theirs';
  return possessive(name);
}

export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const numberWord = (count: number): string => NUMBERS[count] ?? String(count);

/** "both of you", "all three of you" */
export const allOfYou = (count: number): string =>
  count === 2 ? 'both of you' : `all ${numberWord(count)} of you`;

/** What the rubber stamp on the winner says. */
export function stampWords(yes: number, choosers: number): string {
  if (choosers === 1) return 'Picked for you';
  if (yes < choosers) return 'Why not?';
  return choosers === 2 ? 'Both said yes' : `All ${numberWord(choosers)} said yes`;
}
