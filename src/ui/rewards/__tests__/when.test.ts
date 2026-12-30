import { isBusy } from '../ceremony/when';

it('holds a ceremony back wherever something could be lost or is being filled in', () => {
  for (const path of [
    '(onboarding)/username', 'settings', 'settings/account', 'settings/delete-account', 'premium', 'new', 'import',
    'friends/blocked', 'group/new', 'group/[id]', 'group/[id]/list/[listId]', 'user/[id]', 'community/[id]',
    'list/[id]/item/[itemId]', 'list/[id]/rate/[itemId]', 'list/[id]/picture/[itemId]', 'list/[id]/picture/[itemId]/view', 'list/[id]/edit', 'list/[id]/settings', 'list/[id]/together', 'me/edit', 'me/year',
  ]) expect([path, isBusy(path)]).toEqual([path, true]);
});

it('lets one play on the lists, the tabs and the cabinet', () => {
  for (const path of ['(tabs)', '(tabs)/friends', '(tabs)/me', 'list/[id]', 'list/[id]/stats', 'me/trophies', 'me/trophies/[id]', 'me/quests']) {
    expect([path, isBusy(path)]).toEqual([path, false]);
  }
});
