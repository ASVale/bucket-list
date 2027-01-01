/**
 * When somebody signs in to the server on a device that had the demo: the invented people
 * go, with their groups and the account that was made there. Their own lists do not.
 */
import type { Engine } from './engine';

export const demoLeft = ({ data }: Engine): boolean =>
  data.accounts.some((account) => account.kind === 'account' || account.groups.length > 0);

/**
 * Also forgets whoever was using the app as a guest: from now on there is an account. What
 * they did with a group's list that is not on one of their own is kept, as a list of their
 * own. Nothing they made, ticked, wrote or rated is lost by this.
 */
export async function putAwayDemo(engine: Engine): Promise<null> {
  const { lists } = engine.options;
  if (demoLeft(engine)) {
    const theirs = new Set(engine.data.accounts.flatMap((account) => account.groups.map((group) => group.id)));
    for (const own of lists.all()) {
      const { id } = own.collection;
      if (own.visibility === 'group') {
        // Any group there was: the server has not been asked for one yet.
        if (own.groupId === null || theirs.has(own.groupId)) lists.letGo(id, own.tracker.customItems.length > 0);
      } else if (own.visibility !== 'private') {
        // Shown to invented friends is not a yes to showing it to real ones.
        lists.setVisibility(id, 'groups', null);
      }
    }
  }
  engine.data.accounts = [];
  engine.data.codes = {};
  engine.touch();
  await engine.endSession();
  return null;
}
