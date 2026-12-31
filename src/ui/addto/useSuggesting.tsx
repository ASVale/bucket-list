/** Joins the lookup service to the add sheet: films, series and books only. */
import { useMemo, useRef, useState } from 'react';

import type { Collection, ItemId } from '@/core';
import { RealArt } from '@/forms/shared/RealArt';
import { details, lookupTopicOf, matchOne, suggest, useLookupSetting, type Details, type Match } from '@/services/lookup';
import { useStore } from '@/state/store';

import type { Suggesting, Suggestion } from './suggestion';

/** "1999, Anthony Minghella". */
const detailOf = ({ facts, subtitle }: Details) => [facts.year, subtitle].filter(Boolean).join(', ');

export function useSuggesting(collection: Collection): Suggesting | undefined {
  // Watched, so that the switch and its saved choice are followed.
  useLookupSetting((s) => s.on && s.hydrated);
  const topic = lookupTopicOf(collection);
  const [matches, setMatches] = useState<Match[]>([]);
  const written = useRef('');

  const suggestions = useMemo(
    () =>
      matches.map((match): Suggestion & { match: Match } => {
        const key = `${match.ref.source}:${match.ref.id}`;
        const looked = [...(match.subtitle ? ['subtitle'] : []), ...Object.keys(match.facts)].join(' ');
        const item = { title: match.title, subtitle: match.subtitle, facts: { ...match.facts, looked } };
        return {
          key,
          match,
          item,
          detail: detailOf(match),
          artwork: match.artwork?.url,
          picture: <RealArt collection={collection} item={{ ...item, id: key }} width={36} height={54} fit="cover" fallback={null} />,
        };
      }),
    [matches, collection],
  );

  if (!topic) return undefined;
  return {
    suggestions,
    onText(text) {
      written.current = text;
      if (!text.trim()) setMatches([]);
      void suggest(topic, text).then((found) => {
        if (written.current === text) setMatches(found);
      });
    },
    onAdded(itemId: ItemId, chosen: Suggestion) {
      const { match } = chosen as Suggestion & { match: Match };
      void details(match).then((all) => {
        if (useLookupSetting.getState().on) useStore.getState().fillIn(collection.id, itemId, all, false, match.title);
      });
    },
    async onTyped(itemId, title) {
      const found = await matchOne(topic, title);
      if (!found) return null;
      const put = useStore.getState().fillIn(collection.id, itemId, found, false, title);
      if (!put.subtitle && !put.facts) return null;
      return { detail: detailOf(found) || found.title, undo: () => void useStore.getState().fillIn(collection.id, itemId, put, true) };
    },
  };
}
