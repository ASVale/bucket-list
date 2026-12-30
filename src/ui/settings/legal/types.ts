/**
 * What the legal pages are written in. Text may hold three marks:
 * `**bold**`, `[words](https://…)`, and `[BLANK]` for something the owner still
 * has to supply, which is shown as a gap and never hidden.
 */
export type LegalBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'text'; text: string }
  | { kind: 'bullets'; items: string[] }
  | { kind: 'table'; head: string[]; rows: string[][] };

export interface LegalPage {
  title: string;
  blocks: LegalBlock[];
}

export type Run =
  | { kind: 'plain' | 'bold' | 'blank'; text: string }
  | { kind: 'link'; text: string; url: string };

const MARKS = /\*\*(.+?)\*\*|\[([^\]]+)\]\((https:\/\/[^)]+)\)|(\[[A-Z][^\]]*\])/g;

/** Split a line into its plain, bold, linked and still-blank parts. */
export function runsOf(line: string): Run[] {
  const runs: Run[] = [];
  let at = 0;
  for (const match of line.matchAll(MARKS)) {
    if (match.index > at) runs.push({ kind: 'plain', text: line.slice(at, match.index) });
    const [all, bold, words, url, blank] = match;
    if (bold) runs.push({ kind: 'bold', text: bold });
    else if (words && url) runs.push({ kind: 'link', text: words, url });
    else if (blank) runs.push({ kind: 'blank', text: blank });
    at = match.index + all.length;
  }
  if (at < line.length) runs.push({ kind: 'plain', text: line.slice(at) });
  return runs;
}

/** Every line of text on a page, in order. */
export function linesOf(page: LegalPage): string[] {
  return page.blocks.flatMap((block) => {
    switch (block.kind) {
      case 'bullets':
        return block.items;
      case 'table':
        return [...block.head, ...block.rows.flat()];
      default:
        return [block.text];
    }
  });
}

export function countBlanks(page: LegalPage): number {
  return linesOf(page).flatMap(runsOf).filter((run) => run.kind === 'blank').length;
}

/** "draft-2026-12-29" → "29 December 2026" */
export function dateOf(version: string): string {
  const [, year, month, day] = /(\d{4})-(\d{2})-(\d{2})$/.exec(version) ?? [];
  if (!year) return version;
  const name = new Date(Date.UTC(Number(year), Number(month) - 1, 1)).toLocaleDateString('en-GB', {
    month: 'long',
    timeZone: 'UTC',
  });
  return `${Number(day)} ${name} ${year}`;
}

/**
 * Fill in the version and date at the top of a page, from the version people
 * accept. Only there: further down, `[NUMBER]` stands for days of notice and
 * years of keeping, which the app cannot know.
 */
export function stamped(page: LegalPage, version: string): LegalPage {
  const [first, ...rest] = page.blocks;
  if (first?.kind !== 'text') return page;
  const text = first.text.replace('[NUMBER]', version).replace('[DATE]', dateOf(version));
  return { ...page, blocks: [{ ...first, text }, ...rest] };
}
