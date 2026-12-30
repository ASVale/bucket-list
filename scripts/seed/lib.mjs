/**
 * Shared plumbing for the seed pipeline: polite cached fetching, SPARQL rows
 * grouped into one object per thing, and the helpers list definitions use.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
const CACHE = path.join(HERE, '.cache');
const ENDPOINT = 'https://query.wikidata.org/sparql';
/** Deliberately generic: never put a name, email or project URL in here. */
const USER_AGENT = 'bucket-list-seed/1.0 (open-data list builder)';
const CACHE_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** `--fresh` makes this true: ignore anything cached. */
export const options = { fresh: false };

let lastRequest = 0;

/** One request at a time, spaced out, retried with growing waits. */
async function politeFetch(url, init, gapMs) {
  for (let attempt = 1; ; attempt += 1) {
    await sleep(Math.max(0, lastRequest + gapMs - Date.now()));
    let problem;
    let retryAfter = 0;
    try {
      const response = await fetch(url, {
        ...init,
        headers: { 'User-Agent': USER_AGENT, ...init?.headers },
        signal: AbortSignal.timeout(90_000),
      });
      const body = await response.text();
      if (response.ok) return body;
      problem = `${response.status} ${body.slice(0, 200)}`;
      retryAfter = Number(response.headers.get('retry-after')) || 0;
      if (response.status !== 429 && response.status < 500) throw Object.assign(new Error(problem), { fatal: true });
    } catch (error) {
      if (error.fatal) throw error;
      problem ??= String(error);
    } finally {
      lastRequest = Date.now();
    }
    if (attempt === 5) throw new Error(`Gave up after ${attempt} tries: ${problem}`);
    await sleep(Math.max(retryAfter * 1000, attempt * 10_000));
  }
}

/** Fetch text through the cache. Returns `{ body, retrieved }` (YYYY-MM-DD). */
async function cached(kind, key, load) {
  mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, `${kind}-${createHash('sha1').update(key).digest('hex').slice(0, 16)}.json`);
  if (!options.fresh && existsSync(file)) {
    const hit = JSON.parse(readFileSync(file, 'utf8'));
    if (Date.now() - Date.parse(hit.at) < CACHE_DAYS * DAY) return { body: hit.body, retrieved: hit.at.slice(0, 10) };
  }
  const body = await load();
  const at = new Date().toISOString();
  writeFileSync(file, JSON.stringify({ at, key, body }));
  return { body, retrieved: at.slice(0, 10) };
}

const PREFIX = 'http://www.wikidata.org/entity/';

/**
 * UK English first, then English, then "mul": since 2025 many names that are
 * the same in every language are only stored under "mul".
 */
const LABELS = 'SERVICE wikibase:label { bd:serviceParam wikibase:language "en-gb,en,mul". }';

export async function sparql(query) {
  const full = query.replaceAll('$LABELS', LABELS);
  const { body, retrieved } = await cached('sparql', full, () =>
    politeFetch(
      ENDPOINT,
      {
        method: 'POST',
        headers: {
          Accept: 'application/sparql-results+json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: `query=${encodeURIComponent(full)}`,
      },
      1500,
    ),
  );
  const rows = JSON.parse(body).results.bindings.map((binding) =>
    Object.fromEntries(Object.entries(binding).map(([name, cell]) => [name, cell.value.replace(PREFIX, '')])),
  );
  return { rows, retrieved };
}

/** Everything the query said about one thing (`?i`), whatever the row count. */
export class Thing {
  constructor(qid) {
    this.qid = qid;
    this.rows = [];
    this.notes = [];
  }

  /** Distinct values, sorted so that the output never depends on row order. */
  all(name) {
    return [...new Set(this.rows.map((row) => row[name]).filter((v) => v !== undefined && !/^Q\d+$/.test(v)))].sort();
  }

  /** The only value; if there are several, the first, and it is reported. */
  one(name) {
    const values = this.all(name);
    if (values.length > 1) this.notes.push(`${name}: ${values.join(' | ')}`);
    return values[0];
  }

  get label() {
    return this.one('iLabel');
  }

  years(name) {
    return this.all(name)
      .map((value) => Number(value.slice(0, 4)))
      .filter((year) => year > 0)
      .sort((a, b) => a - b);
  }

  /** Earliest year of a date. */
  year(name) {
    return this.years(name)[0];
  }

  /** A number, only when every value agrees to within `spread`. */
  number(name, spread = 0) {
    const values = this.all(name).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
    if (!values.length) return undefined;
    if (values.at(-1) - values[0] > spread) {
      this.notes.push(`${name} disagrees: ${values.join(' | ')}`);
      return undefined;
    }
    return values[Math.floor((values.length - 1) / 2)];
  }

  /** Names joined for a subtitle: "Joel Coen and Ethan Coen". */
  names(name, max = 3) {
    const values = this.all(name);
    if (!values.length || values.length > max) return undefined;
    return values.length === 1 ? values[0] : `${values.slice(0, -1).join(', ')} and ${values.at(-1)}`;
  }

  /**
   * `{ lat, lng }` from a "Point(lng lat)" value. A site spread over several
   * countries has several: `within` = [south, west, north, east] picks ours.
   */
  coords(name = 'coord', within) {
    let points = this.all(name).map(parsePoint).filter(Boolean);
    const [south, west, north, east] = within ?? [-90, -180, 90, 180];
    const inside = points.filter((p) => p.lat >= south && p.lat <= north && p.lng >= west && p.lng <= east);
    if (inside.length) points = inside;
    if (!points.length) return {};
    if (points.some((p) => Math.abs(p.lat - points[0].lat) > 0.2 || Math.abs(p.lng - points[0].lng) > 0.2)) {
      this.notes.push(`coordinates disagree: ${points.map((p) => `${p.lat},${p.lng}`).join(' | ')}`);
    }
    return points[0];
  }
}

export function parsePoint(text) {
  const match = /^Point\((-?[\d.E-]+) (-?[\d.E-]+)\)$/.exec(text ?? '');
  return match ? { lat: round4(match[2]), lng: round4(match[1]) } : undefined;
}

const round4 = (value) => Math.round(Number(value) * 10_000) / 10_000;

/** Group rows into one Thing per distinct `key(row)` (default: the item). */
export function things(rows, key = (row) => row.i) {
  const found = new Map();
  for (const row of rows) {
    const id = key(row);
    if (id === undefined) continue;
    if (!found.has(id)) found.set(id, new Thing(row.i));
    found.get(id).rows.push(row);
  }
  return [...found.values()];
}

export const slug = (title) =>
  title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[øØ]/g, 'o')
    .replace(/[łŁ]/g, 'l')
    .replace(/[æÆ]/g, 'ae')
    .replace(/ß/g, 'ss')
    .toLowerCase()
    .replace(/['’‘ʻ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const capitalise = (text) => text && text[0].toUpperCase() + text.slice(1);
export const decade = (year) => year && `${Math.floor(year / 10) * 10}s`;

/** Wikipedia, for checking only. Nothing read here is ever written to a list. */
async function wikipedia(params) {
  const url = `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ format: 'json', formatversion: '2', redirects: '1', ...params })}`;
  const { body } = await cached('wikipedia', url, () => politeFetch(url, {}, 5000));
  return JSON.parse(body);
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', ndash: '–', mdash: '—' };

/** The article as plain text. */
export async function articleText(page) {
  const { parse } = await wikipedia({ action: 'parse', page, prop: 'text' });
  return parse.text
    .replace(/<(style|script)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<sup[^>]*class="[^"]*reference[\s\S]*?<\/sup>/g, '')
    .replace(/<\/?(i|b|em|span|a|abbr|small|sup|sub|bdi)\b[^>]*>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&(\w+);/g, (all, name) => ENTITIES[name] ?? all)
    .replace(/\s+/g, ' ');
}

/** Every article the page links to: Wikidata id to article title. */
export async function articleLinks(page) {
  const ids = new Map();
  let more = {};
  do {
    const reply = await wikipedia({
      action: 'query', titles: page, generator: 'links', gpllimit: 'max', gplnamespace: '0',
      prop: 'pageprops', ppprop: 'wikibase_item', ...more,
    });
    for (const link of reply.query?.pages ?? []) if (link.pageprops) ids.set(link.pageprops.wikibase_item, link.title);
    more = reply.continue;
  } while (more);
  return ids;
}
