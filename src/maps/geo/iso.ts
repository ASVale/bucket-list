import { ISO_NUMERIC, SHAPES_DRAWN_WITH, TOO_SMALL_AT_110M } from '../data/isoNumeric';

/** The Natural Earth shape id (ISO 3166-1 numeric, zero-padded) for an alpha-2 code. */
export function numericFor(iso2: string | number | undefined): string | undefined {
  if (typeof iso2 !== 'string') return undefined;
  return ISO_NUMERIC[iso2.trim().toUpperCase()];
}

const BY_NUMERIC: Record<string, string> = Object.fromEntries(
  Object.entries(ISO_NUMERIC).map(([iso2, numeric]) => [numeric, iso2]),
);

/**
 * The alpha-2 code a shape belongs to, from its id and (for the shapes that
 * have no id) its Natural Earth name. Undefined for land that is on nobody's
 * list of countries: Antarctica, Greenland, Western Sahara, Taiwan, Kosovo.
 */
export function iso2ForShape(id: string | number | undefined, name?: string): string | undefined {
  if (id !== undefined && id !== null) {
    const found = BY_NUMERIC[String(id).padStart(3, '0')];
    if (found) return found;
  }
  return name ? SHAPES_DRAWN_WITH[name] : undefined;
}

/** True for a country drawn as a dot because it has no shape at world scale. */
export function isDotCountry(iso2: string | number | undefined): boolean {
  return typeof iso2 === 'string' && TOO_SMALL_AT_110M.has(iso2.trim().toUpperCase());
}

export function isIso2(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z]{2}$/.test(value.trim());
}
