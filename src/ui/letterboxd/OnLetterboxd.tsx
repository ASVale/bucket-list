import { Linking, Text } from 'react-native';

import type { ItemId } from '@/core';
import { readFilmLink } from '@/core/letterboxd';
import type { ListState } from '@/state/useList';

import { scrapText } from '../listsettings/scraps';
import { Entry } from '../sheets/Sheet';
import { TextButton } from '../sketch/buttons';
import { starsSpoken, starsText } from './words';

/** On a film's card: what Letterboxd said of it, and the way to its page there. Nothing for any other. */
export function OnLetterboxd({ list, itemId }: { list: ListState; itemId: ItemId }) {
  const said = list.tracker.entries[itemId]?.letterboxd;
  if (!said) return null;
  // Read again, because it was saved: only a film's own page is ever opened.
  const link = said.link && readFilmLink(said.link);
  const facts = [
    said.stars && `${starsText(said.stars)} there`,
    said.times && said.times > 1 && `in your diary ${said.times} times`,
  ].filter(Boolean).join(', ');
  if (!link && !facts) return null;
  return (
    <Entry label="On Letterboxd">
      {facts ? (
        <Text style={scrapText.quiet} accessibilityLabel={said.stars ? facts.replace(starsText(said.stars), starsSpoken(said.stars)) : facts}>
          {facts.charAt(0).toUpperCase() + facts.slice(1)}
        </Text>
      ) : null}
      {link ? (
        <TextButton
          label="See its page"
          accessibilityLabel="See its page on Letterboxd"
          onPress={() => void Linking.openURL(link).catch(() => {})}
        />
      ) : null}
    </Entry>
  );
}
