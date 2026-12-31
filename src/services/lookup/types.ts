/** The topics that are looked up while somebody types. */
export type LookupTopic = 'film' | 'series' | 'book';

export type LookupSource = 'tvmaze' | 'openlibrary' | 'tmdb' | 'wikipedia';
/** Where a picture can come from: the clubs' and pubs' are only worked out ahead. */
export type ArtworkSource = LookupSource | 'thesportsdb' | 'commons';

export interface Artwork {
  /** An https address of the picture, on the service that has it. */
  url: string;
  /** To be shown where the picture's credit goes. */
  credit: string;
  /** The page about it there. */
  sourceUrl: string;
}

/** What is known of the real thing. `facts.art` is the artwork, as a short code. */
export interface Details {
  title: string;
  /** The director of a film, the author of a book. */
  subtitle?: string;
  facts: Record<string, string | number>;
  artwork?: Artwork;
  ref: { source: LookupSource; id: string };
}

export interface Match extends Details {
  topic: LookupTopic;
  /** Directors or authors, as far as the search says, with other spellings. */
  by?: string[];
  /** Books: how many editions, to tell the book from its namesakes. */
  editions?: number;
  /** Films from Wikipedia: its entry in Wikidata, where the facts are. */
  wikidata?: string;
}

/** What a list already says about a thing. */
export interface Known {
  year?: number;
  /** Director or author, as the list has it: "Villeneuve", "George Eliot". */
  by?: string;
}
