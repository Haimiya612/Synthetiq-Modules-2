# Player module handlers

Assign each function directly to `globalThis` in the local entry script. `async` is supported. Resolve to JSON-compatible data, including strings and arrays where specified. Keep output free of nested promises, Response objects, DOM elements and binary payloads. Treat the runtime as local JavaScript with documented Player globals. The same opaque or absolute reference must identify the same item, episode, chapter or track through every handler. [Official handler table](https://synthetiq.uk/modules/#index-js-and-handler-contract)

| Required export | Signature | Authoring return shape |
| --- | --- | --- |
| `searchResults` (Video and baseline Live TV) | `(query)` | `[{id,href,title,image}]`. The documented baseline uses the same stable value for `id` and `href`. `image` can be empty. |
| `searchResults` (Image and Text) | `(query, zeroBasedPage)` | Array of the same search cards. Return `[]` for no results or the end of pagination. |
| `searchResults` (Music-capable target) | `(query, page)` | Search cards with truthful item type and track or album metadata. The guide does not specify the base of Music `page` or every accepted field. |
| `extractDetails` (all) | `(itemRef)` | Object with the same identity, `title`, `description` and optional artwork. Video may pass a URL reference normalized against the source base, making an absolute stable reference the safest documented baseline. |
| `extractEpisodes` (Video and baseline Live TV) | `(itemRef)` | `[{number,href,title,subAvailable,dubAvailable}]`. Positive numbers for ordinary episodes, explicit booleans for actual variants, and distinct references across seasons. |
| `extractStreamUrl` (Video and baseline Live TV) | `(episodeHref, language, bypassCache?)` | Simple public HTTP(S) media URL string, or structured result below. An optional `true` third argument requests fresh resolution of the same episode/language. The guide does not enumerate every client spelling or case of `language`. |
| `extractChapters` (Image and Text) | `(itemRef)` | Ordered `[{number,href,title}]` with exact chapter references. |
| `extractImages` (Image) | `(chapterHref)` | Ordered array of actual image URL strings, with the full chapter page sequence. |
| `extractText` (Text) | `(chapterHref)` | Actual chapter text as a string. Preserve paragraph breaks. |
| `extractTracks` (Music-capable target) | `(containerId)` | `[{id,title,...metadata}]` using real track identity and known album, artist or duration. |
| `extractAudioUrl` (Music-capable target) | `(trackId, quality)` | `{url,headers,...metadata}` giving the exact track and actual quality/format. The guide does not enumerate the accepted `quality` input values. |

For Video prefer `{url,streamType,headers,subtitles,isLive}`. Use a clean, authorized absolute HTTP(S) media URL and `streamType: "hls"` or `"mp4"` when known. A caption descriptor can use `{url,label,lang,kind:"subtitles",headers:{}}`. Use its own permitted headers for any separate caption origin. A plain public stream can use `headers: {}`. The guide’s compatible `streams` form is a flat alternating array `[label, url, label, url]` for distinct real qualities. Use the actual adaptive master for one adaptive presentation. Use `isLive: true` for a verified ongoing stream. Playback delivery and `fetchv2` metadata requests have distinct header paths. [Guide stream shape and native handoff](https://synthetiq.uk/modules/guide.md) · [Local playback route reference](../../ascendancy-player-playback-routes.md)

## Optional Player catalogues

| Handler or capability | Version and opt-in | Input, output and behavior |
| --- | --- | --- |
| `discoveryHome()` | Effective contract ≥3 and `config.capabilities.discovery_v1: true`. Use V4 for this repository’s on-demand video modules. | `{sections:[{id,title,style,items,viewAll?}]}` with regular search cards. Limits are 12 sections, 30 items per section, 8 hero items and 10 `top10` items. |
| `discoveryFeed(feedId, page)` | Same discovery opt-in. Required with Home for this repository’s on-demand modules. | `{items,page,hasMore}` with a **one-based** `page` and at most 50 cards per response. Verify distinct page 2 items, empty final pages when appropriate, and accurate `hasMore`. |
| `liveHome()` | Video plus `config.capabilities.live_discovery_v1: true` on a build that supports Live TV. The guide provides no exact numeric Live TV minimum. | `{items:[...]}` with stable `id`, `title`, `kind: "channel"` or `"event"`, honest availability, category and verified timing where applicable. Decoder ceiling is 1,000 inputs. Resolve the exact channel or event on Play and keep media URLs out of this catalogue. |
| `live_sports_v1` | Separate display capability on supporting builds. | Article documents it as display metadata. It describes no playback export. Signed calendar/guide and artwork metadata are separate from a module ZIP. |

The guide documents optional `viewAll` and selected limit/style names. The project’s [`shared-home.mjs`](../../../src/anime/shared-home.mjs) uses `{mode:"feed",feedId}`. Validate the exact target before adopting further styles, timers, event availability fields, `viewAll` modes or a live-specific playback reference mapping. The pinned inspector never calls optional handlers. [Guide discovery section](https://synthetiq.uk/modules/#optional-discovery-and-live-catalogue) · [Pinned inspector](https://github.com/kas021/synthetiq-module-tester/blob/b4686e8c592a1e73eb0c940f4cc7730bf745dac3/lib/inspect.js) · [Discovery and Kinetiq decoder evidence](DISCOVERY_CAPABILITIES.md)

## Empty results and failures

- Return `[]` for an actual search miss. The official text demo returns its one book for a blank query on the first page, `[]` for a nonmatch or a subsequent page, and rejects unknown book and chapter references. Its details shape uses the same identity in `id` and `url`. The guide’s video fixture keeps `href` through its card and details. Match the return contract of the exact target and test blank search separately from no matches. [Official text entry](https://synthetiq.uk/modules/example/local-text-demo/index.js) · [Text runtime checks](https://synthetiq.uk/modules/tools/test_example.cjs)
- For a denied, unavailable or mismatched content reference, throw a clear redacted error. Keep unavailable episodes, editions, audio, captions or qualities out of results and retain the exact requested identity on retries. Test unknown reference, expiry, blocked source, malformed response and unplayable media separately. The public guide does not specify the app UI consequence of every thrown handler error. [Player handler contract](https://synthetiq.uk/modules/#index-js-and-handler-contract) · [Guide failure examples](https://synthetiq.uk/modules/#troubleshooting-fixes)
- Exercise ordinary search/details when optional discovery is absent, empty or fails. Keep the optional Feed page separate from Reader search’s zero-based page. Discovery V4 import alone leaves content refresh, repeated pages, fallback and native playback unverified. [Discovery specification](https://synthetiq.uk/modules/#optional-discovery-and-live-catalogue)

## Independent Books return shapes

In Books contract 1, `globalThis.SynthetiqModule` supplies `searchResults(query, page)` (one-based `{items,hasMore}`), `extractDetails(id)`, and the capability-specific functions below. Search and details retain a stable identity. Handle `__feed:popular` and `__feed:latest` when a separate feed is absent. `extractChapters(id)` returns `{id,title,href,number?,language?}` records. Optional multilingual editions add `workID`, `defaultEditionID`, `availableEditions` and `extractChapters(id,{editionID,language})` for the exact edition. [Official Books guide](https://synthetiq.uk/books/docs/)

| Books `contentType` | Extra capabilities | Required leaf exports |
| --- | --- | --- |
| `pageImages` | `chapters`, `images` | `extractChapters` and `extractImages(chapterID)`, which returns ordered HTTPS URLs or `{url,headers?}`. |
| `text` | `chapters`, `text` | `extractChapters` and `extractText(chapterID)`, which returns `{content,isHTML}`. |
| `publication` | `resources` | `extractResources(id)` returns resource records with `{format:"pdf"\|"epub",url,...}`. |
| `audio` | `chapters`, `audio` | `extractChapters` and `extractAudio(chapterID)`, which returns `{id,title,url,format,...}` in stable order. |

Downloads and Aroki expose declarative operations. AniGo uses a hosted catalogue and resolver URL template, and Shionami configuration selects native engine profiles. See [the family contract map](MODULE_CONTRACTS.md) for the applicable manifests and validators.
