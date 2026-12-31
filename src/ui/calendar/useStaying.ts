import { useCallback, useState } from 'react';

/** Keeps what was open on the screen while it closes. `gone` once it has. */
export function useStaying<T>(value: T | null): { shown: T | null; open: boolean; gone: () => void } {
  const [kept, setKept] = useState(value);
  if (value !== null && value !== kept) setKept(value);
  const gone = useCallback(() => setKept(null), []);
  return { shown: value ?? kept, open: value !== null, gone };
}
