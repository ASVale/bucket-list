import { useEffect, useState } from 'react';

const left = (until: number) => Math.max(0, until - Date.now());

/** Milliseconds until a moment, counted down once a second; 0 when it is past. */
export function useCountdown(until: number | null): number {
  const [, tick] = useState(0);
  useEffect(() => {
    if (until === null) return;
    const timer = setInterval(() => {
      tick((n) => n + 1);
      if (left(until) === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [until]);
  return until === null ? 0 : left(until);
}
