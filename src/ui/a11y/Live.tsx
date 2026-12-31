import { isValidElement, useEffect, useRef, type ReactNode } from 'react';
import { Platform, Text, View, type TextProps, type ViewProps } from 'react-native';

import { announce } from './announce';

/**
 * Words on the page that are read out when they change.
 *
 * `accessibilityLiveRegion` does this in a browser and on Android, and an iPhone
 * takes no notice of it. So there, and only there, the words are announced: one
 * way of speaking on each platform, never two. Never write
 * `accessibilityLiveRegion` by hand (`__tests__/live.test.tsx` looks).
 */
const SAYS_IT_ITSELF = Platform.OS !== 'ios';

type How = 'polite' | 'assertive';
const region = (how: How) => (SAYS_IT_ITSELF ? { accessibilityLiveRegion: how } : {});

/** What an element says: its label, or else the words in it. Nothing inside a component of its own is seen, so give that `says`. */
export function wordsIn(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) {
    // Words side by side are one line; whole pieces beside each other are not.
    return node.map((one) => (isValidElement(one) ? ` ${wordsIn(one)} ` : wordsIn(one))).join('');
  }
  if (!isValidElement<{ accessibilityLabel?: string; 'aria-label'?: string; 'aria-hidden'?: boolean; children?: ReactNode }>(node)) return '';
  const { props } = node;
  if (props['aria-hidden']) return '';
  return props.accessibilityLabel ?? props['aria-label'] ?? wordsIn(props.children);
}
const tidy = (words: string) => words.replace(/\s+/g, ' ').trim();

export interface LiveOptions {
  /** Whether what is there when it first appears is news: a slip that arrives is, a heading that will change later is not. */
  arrives?: boolean;
}

/** For a view that has to be written out by hand (an animated one): announces on an iPhone, and gives the props that do it elsewhere. */
export function useLive(says: string | null | undefined, { arrives = true, how = 'polite' }: LiveOptions & { how?: How } = {}) {
  const words = tidy(says ?? '');
  const last = useRef(arrives ? '' : words);
  useEffect(() => {
    if (SAYS_IT_ITSELF || words === last.current) return;
    last.current = words;
    announce(words);
  }, [words]);
  return region(how);
}

interface LiveProps extends LiveOptions {
  /** What to say, where it cannot be read off the children. */
  says?: string | null;
  how?: How;
}

export function LiveText({ says, arrives, how, ...props }: TextProps & LiveProps) {
  const live = useLive(says ?? props.accessibilityLabel ?? wordsIn(props.children), { arrives, how });
  return <Text {...props} {...live} />;
}

export function LiveView({ says, arrives, how, ...props }: ViewProps & LiveProps) {
  const live = useLive(says ?? props.accessibilityLabel ?? wordsIn(props.children), { arrives, how });
  return <View {...props} {...live} />;
}
