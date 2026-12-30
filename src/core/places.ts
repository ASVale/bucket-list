/** Where a thing is, if that is somewhere on earth: both numbers or neither. */
export function positionOf({ lat, lng }: { lat?: unknown; lng?: unknown }): { lat: number; lng: number } | null {
  const within = (value: unknown, most: number): value is number =>
    typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= most;
  return within(lat, 90) && within(lng, 180) ? { lat, lng } : null;
}
