/** Usernames to offer someone, made from the name they have just written. */
import { validateUsername } from '@/core';

/** When there is no name to go on (or none in letters a username can use). */
const PLAIN = ['pencil_case', 'tick_by_tick', 'list_keeper', 'sunday_lists', 'one_more_tick', 'paperclip_pal'];

/** Best first, all allowed, none twice. Whether they are free is not known yet. */
export function usernameIdeas(displayName: string): string[] {
  const words = displayName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .match(/[a-z0-9]+/g);
  const ideas: string[] = [];
  if (words) {
    const [first] = words;
    const last = words.length > 1 ? words[words.length - 1] : null;
    if (last) ideas.push(`${first}_${last}`, `${first}${last[0]}`, `${first}${last}`);
    else ideas.push(first);
    ideas.push(`${first}_lists`, `${first}_ticks`, `${first}_and_co`, `just_${first}`, `${first}_keeps_lists`);
  }
  const allowed = [...ideas, ...PLAIN].flatMap((idea) => {
    const checked = validateUsername(idea);
    return checked.ok ? [checked.value] : [];
  });
  return [...new Set(allowed)];
}
