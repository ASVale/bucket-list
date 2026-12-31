/** For something to press that a screen reader is not told of, because what it does is offered on the thing it hangs from. */
export const QUIET = { accessible: false, focusable: false, tabIndex: -1, 'aria-hidden': true, importantForAccessibility: 'no-hide-descendants' } as const;
