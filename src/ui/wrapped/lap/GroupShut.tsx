/**
 * What a group's address shows when there is no story to open at it.
 *
 * None of these say the group's name, or that there is such a group: somebody
 * who has only been invited, a stranger with the address and an address that
 * was never a group's all see the same sign.
 */
import { daysToGo, Shut, type NotYetProps } from './NotYet';

/** A member, before there is a year to open. */
export function GroupNotYet({ waiting, onLeave }: NotYetProps) {
  const days = daysToGo(waiting);
  const said = waiting
    ? `The group’s ${waiting.year} is not ready to open yet. It opens on the first of December, with ${days}.`
    : 'The group has no year to open yet. It opens on the first of December.';
  return <Shut label={waiting ? String(waiting.year) : 'Soon'} line="opens on the first of December" tag={days} said={said} back="Back to the group" onLeave={onLeave} />;
}

/** Nobody's to open: `not-yours` for anybody who is not in the group, `unread` when it could not be fetched. */
export function GroupUnavailable({ why, onLeave }: { why: 'not-yours' | 'unread'; onLeave(): void }) {
  return why === 'unread' ? (
    <Shut label="Closed" line="this year could not be fetched" tag="try again soon" said="This could not be fetched just now. Go back and try again in a little while." back="Back to Friends" onLeave={onLeave} />
  ) : (
    <Shut label="Closed" line="only the people in a group can look in" tag="members only" said="There is nothing to open here. Only the people in a group can open its year." back="Back to Friends" onLeave={onLeave} />
  );
}
