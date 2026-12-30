# Google's map in the map of tables

Written 30 Dec 2026 from Google's, Expo's and `react-native-webview`'s documentation (the notes are in `.omc/autopilot/maps-research.md`). There was no key, so **none of this has been seen running against Google**. What was tested, and what could not be, is at the end.

## The pieces

| File | What it is |
| --- | --- |
| `pageScript.ts` | The one script that drives the map (`PAGE_SCRIPT`, plain JavaScript as text), and `pageHtml()`, the page a web view is given. |
| `protocol.ts` | The messages between the app and that script. Everything that arrives is checked; anything else is dropped. |
| `useGoogleMap.ts` | All that is not transport: which markers, how places pile up, flights, search by name. |
| `GoogleMap.web.tsx` | Browser: Google's loader and the page script go into the app's own page. |
| `GoogleMap.tsx` | Phone: the same script in a `react-native-webview`. |
| `navigation.ts` | Where that web view may go (nowhere but its own page). |

Both components take `MapSurfaceProps` (`../provider/types.ts`) plus `apiKey`, and optionally `searchRef`, `marks`, `words` and `mapId`.

## What is sent to Google, and when

Nothing at all until the person has said yes to the first-use notice (`../provider/decide.ts` shows the drawing until then).

After that:

1. **The request for Google's script**, once per page: `https://maps.googleapis.com/maps/api/js?key=…&v=weekly&loading=async&callback=__tableMapBoot`. It carries the key and, as any web request does, the device's IP address, browser and language, and a referrer (the site's address in a browser; `https://bucket-list.localhost/table-map/` in the web view).
2. **Map tiles** for wherever is being looked at, as the map is moved. This is how Google learns the area of interest.
3. **Search**: each pause in typing sends what has been typed so far, with the area in view as a bias. Choosing a suggestion sends one request for that place's id and position.
4. **Renewing a position**: for a place kept by id whose coordinates are more than 30 days old, one request for its position.

Never sent: the list, its names, notes, tags, scores, pictures or which places are done. Our pins are drawn in the page from our own SVG; Google's script can see them in the page, as any script in a page can, but nothing sends them.

The web view runs `incognito` with cookies not shared, so nothing is kept between visits and the page has none of the person's other browsing.

## The fields asked for, and why

| Call | Fields | Tier (pricing read 30 Dec 2026) |
| --- | --- | --- |
| Suggestions while typing | `AutocompleteSuggestion.fetchAutocompleteSuggestions` | Autocomplete: free within a session that ends in a place request |
| The chosen place | `fetchFields({ fields: ['id', 'location'] })` | `id` free, `location` Essentials |
| A kept place, again | `new Place({ id }).fetchFields({ fields: ['location'] })` | Essentials |

`displayName` (Pro) and `formattedAddress` are never asked for, for cost and because Google's terms do not let its names and addresses be kept: the name on the list is what the person typed. A test (`pageScript.test.ts`) fails if the script ever names another field.

Suggestion text (`mainText`, `secondaryText`) is passed to the app to be shown while the search is open, beside Google's map, and is not kept.

## The session token rule

One `AutocompleteSessionToken` per search: made at the first keystroke, sent with every suggestion request, and carried by `prediction.toPlace()` into the place request that ends the session. A new one is made after a choice or after `cancel`. That makes a whole search one charge instead of one per keystroke. The app must call `PlaceSearch.cancel()` when the search is closed without a choice, and should wait for a pause in typing (about 350 ms) before `suggest`: on a demo key every call counts against 100 a day.

## The key

- It is written in exactly one place: the address of Google's loader script. It is not in the settings the page script reads, the script never posts or logs it, and a reason for failure is stripped of anything that looks like a key before it is passed on.
- A browser key is public by nature (it is in the address of a script any page can read). What protects it is the restriction set on it in Google's console: restrict it to the Maps JavaScript API and Places API (New), and by website.
- **Referrer caveat for the web view.** Google says a website restriction "is not guaranteed to work correctly unless your web app is loaded using HTTP or HTTPS from a website that you control". The web view's page is text with a pretend address (`PAGE_BASE_URL` in `navigation.ts`), so whether a referrer-restricted key is accepted there is undocumented. If Google refuses the key on the phone but not in the browser, that is the first suspect. The lasting answer is to serve the map page from a domain the owner controls and restrict the key to it.
- A Maps Demo Key is for evaluation only: Google forbids production use of it.

## Things to try first if the map is blank

1. `NO_POLICY` in `GoogleMap.tsx`: set it to `true`. The page carries a Content-Security-Policy shaped after Google's guidance; it has not been tried against the real map and may be too tight.
2. The referrer caveat above.
3. `DEMO_MAP_ID`: custom HTML pins (`AdvancedMarkerElement`) need a map id; pass `mapId` when the owner has one of their own.

## Tested without Google (194 tests in seven files, with the key store, `decide` and the sums for Apple's regions)

- The page script is run for real against a hand-made stand-in for `google.maps`: it says `ready`; pins are made, changed and removed by id; a drawing that is not one of ours is shown as an inert picture; presses, map presses and the map coming to rest are reported; one session token per search and a new one after a choice or a cancel; exactly `['id', 'location']` and `['location']` asked for; failures are short and never contain the key; nonsense is ignored.
- Every message the page posts is checked against `decodeFromPage`, so the two sides agree.
- `pageHtml` has the key exactly once, and neither a hostile key nor hostile settings can break out of the page.
- The markers built for Google (`pagePins`), where the web view may go (`mayLoad`), and the hook itself with the page played by the test: what it sends once ready, flights, piles, search answers finding their questions, timeouts, and failing only once.

## Not tested, because it needs a key or a phone

- That Google's real API behaves as documented: `importLibrary`, `AdvancedMarkerElement` with HTML content and `gmp-click`, `AutocompleteSuggestion`, `toPlace()`, `fetchFields`, `gm_authFailure`.
- The Content-Security-Policy against the real map.
- The web view itself: that the page loads from text with a base address, that `injectJavaScript` and `postMessage` carry the messages, that `onShouldStartLoadWithRequest` sees what `mayLoad` expects on each platform.
- `GoogleMap.web.tsx` in a browser: the loader, and the map drawing into a React Native Web view.
- How it looks: our pins on Google's map, the fonts in the web view (the page does not have the app's faces, so the plate's letters fall back to a narrow system sans).
- Google's attribution rules for suggestions shown outside the map ("Powered by Google"): re-read before publishing.
