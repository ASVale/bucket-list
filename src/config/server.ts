/**
 * The server the app keeps accounts and lists on: a Supabase project in London.
 *
 * Null: there is none, and the app runs by itself on the device, with invented people in
 * it. To turn it on, put the two values from `docs/server-setup.md` here and rebuild:
 *
 *   export const server: ServerConfig | null = {
 *     url: 'https://<project>.supabase.co',
 *     publishableKey: 'sb_publishable_…',
 *   };
 *
 * Both are meant to be seen. Everybody who opens the app is sent them, and they give
 * nobody anything: who may read or change what is decided in the database, by who is
 * signed in (`supabase/migrations`).
 *
 * NEVER here, nor anywhere else in this project, in a chat or in a log: the secret key
 * (`sb_secret_…`, or the older `service_role`), the database's password, or the client
 * secret from Google. Whoever has one of those can read everything. The one from Google is
 * typed into Supabase's own dashboard, and the app has no use for any of them.
 *
 * Not an `EXPO_PUBLIC_` variable: `scripts/publish/public-copy.mjs` takes those out of the
 * build.
 */
export interface ServerConfig {
  /** `https://<project>.supabase.co`, with nothing after it. */
  url: string;
  /** Begins `sb_publishable_`. */
  publishableKey: string;
}

export const server: ServerConfig | null = {
  url: 'https://ftdegqeusrespnrfaveu.supabase.co',
  publishableKey: 'sb_publishable_gxSZnx7snn0aISTMwl6qkg_JlDnYRfA',
};

/** Where the app is on the web: what a link to it begins with when it is made on a phone. */
export const SITE = 'https://asvale.github.io/bucket-list';
