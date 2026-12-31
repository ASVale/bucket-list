/** The two sorts of list, wherever the app has to name them: which is which is for `looksBack` to say. */
export const LIST_SORTS = {
  lookBack: { one: 'Bucket list', many: 'Bucket lists', line: 'Goes on your calendar and counts in Wrapped.' },
  errands: { one: 'Errands', many: 'Errands', line: 'Stays off your calendar and out of Wrapped.' },
} as const;
