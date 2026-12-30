/** A steady whole number from an id, so everything about a job stays put. */
export function hashOf(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  // Neighbouring ids must not get neighbouring numbers.
  hash ^= hash >>> 15;
  return Math.imul(hash, 2246822519) >>> 0;
}

/** Between -most and +most, always the same for the same words. */
export const leanOf = (text: string, most: number): number =>
  ((hashOf(text) % 2001) / 1000 - 1) * most;

/** Repeatable random numbers. */
export function randomFrom(seed: number): () => number {
  let state = (seed * 7919 + 104729) & 0x7fffffff;
  return () => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
}
