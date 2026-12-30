import { useState } from 'react';

import type { ItemView } from '@/core';

import type { ListFormProps } from '../contract';
import { capital } from '../words';

/**
 * The two tabs every form has: what is still to do, which a form always opens
 * on, and what is done. This keeps which one is showing and what to call them;
 * each form draws its own, as whatever suits its world.
 *
 *   const tabs = useFormTab(props);
 *
 *   <View {...tabs.listProps} style={styles.tabs}>
 *     {[tabs.todo, tabs.done].map((one) => (
 *       <Pressable key={one.id} {...one.props} style={[styles.tab, one.selected && styles.up]}>
 *         <Text>{one.label}</Text>
 *         <Text>{one.count}</Text>
 *       </Pressable>
 *     ))}
 *   </View>
 *   <FlatList key={tabs.tab} data={tabs.items} … />
 *
 * Spread `props` before anything of your own, and give a tab 44 pt to be pressed.
 */
export type FormTabId = 'todo' | 'done';

export interface FormTab {
  id: FormTabId;
  /** In the list's own words: "To watch", "Watched". */
  label: string;
  count: number;
  items: ItemView[];
  selected: boolean;
  /** For the Pressable. `aria-selected` and not `accessibilityState`, which the web build ignores. */
  props: {
    accessibilityRole: 'tab';
    /** The label, then the count: "To watch, 18". */
    accessibilityLabel: string;
    'aria-selected': boolean;
    onPress(): void;
  };
}

export interface FormTabs {
  /** The one showing. */
  tab: FormTabId;
  setTab(tab: FormTabId): void;
  todo: FormTab;
  done: FormTab;
  /** What is on the tab showing, in the order it was given. */
  items: ItemView[];
  /** For the View round the two tabs. */
  listProps: { accessibilityRole: 'tablist'; accessibilityLabel: string };
}

export function useFormTab({ collection, todo, done }: Pick<ListFormProps, 'collection' | 'todo' | 'done'>): FormTabs {
  // Which list it was chosen on is kept too, so that another list in the same place opens on its own to-do tab.
  const [chosen, setChosen] = useState<{ on: string; tab: FormTabId }>({ on: collection.id, tab: 'todo' });
  const tab = chosen.on === collection.id ? chosen.tab : 'todo';
  const setTab = (to: FormTabId) => setChosen({ on: collection.id, tab: to });

  const describe = (id: FormTabId, items: ItemView[]): FormTab => {
    const label = capital(collection.wording[id]);
    const selected = tab === id;
    return {
      id, label, count: items.length, items, selected,
      props: {
        accessibilityRole: 'tab',
        accessibilityLabel: `${label}, ${items.length}`,
        'aria-selected': selected,
        onPress: () => setTab(id),
      },
    };
  };
  return {
    tab,
    setTab,
    todo: describe('todo', todo),
    done: describe('done', done),
    items: tab === 'todo' ? todo : done,
    listProps: { accessibilityRole: 'tablist', accessibilityLabel: collection.title },
  };
}
