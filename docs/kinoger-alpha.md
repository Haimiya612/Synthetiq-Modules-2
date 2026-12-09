# KinoGer alpha

Version 0.1.0-alpha.1; origin https://kinoger.bar. No search engine used. Public DLE search, title details, artwork and observed episode identifiers parsed. Live parser results: search, movie, series and home PASS. Fifteen mock checks passed in the publishing JavaScript environment.

Five embed hosts were inspected directly. Dropload and Supervideo expose browser blobs and packed tokenized configurations; Mixdrop exposes a packed browser configuration; VOE exposed a test video rather than the selected feature; DoodStream returned a challenge-related player workflow. No plain feature stream verified. The direct-media resolver accepts only literal same-origin HLS/MP4 elements, without obfuscation decoding or credential/token synthesis. Series native playback is explicitly unavailable rather than misrouting an episode. Actual playback BLOCKED; native import NOT TESTED. Audio and subtitle track availability unverified. KG icon is an original monogram. Main feed unchanged.

## 0.1.0-alpha.2

On-device import failed at package_inspect: missing required handler searchResults. Replaced root aliases with explicit globalThis async function declarations for all five handlers, matching existing modules. Package inspector syntax checks passed; native re-import not yet tested. No change to playback availability.

## 0.1.0-alpha.3

Kinetiq could import alpha.2, but the user reported Synthetiq failure, missing covers and playback. Added explicit German manifest fields, official MovieDB-style URL/type/season fields, poster aliases, same-origin relative and lazy image handling, exact-title detail fallback and bounded artwork memory. Public search/movie/series HTML passed artwork checks, including four episode rows. The sample poster endpoint was recognized as image/jpeg by Firecrawl. 18 JavaScript checks passed. Actual app display and Synthetiq import are not yet verified; exact Synthetiq failure unknown. Browser-only playback remains blocked; metadata-only episodes explicitly report no verified playable language. Existing native direct media fixtures still pass. No host bypass or unsigned token extraction.

## Native playback compatibility audit — 2026-12-09

Directly inspected the provider's published documentation, custom movie player and custom episode player. No search engine or protected stream extraction used.

| Interface | Observed result | Native compatibility |
| --- | --- | --- |
| Standard player | HTML embedded player with host choices | Not a direct media interface |
| Custom movie player | HTTP 200; HTML document with iframe; no native media element with a direct HTTPS HLS/MP4 source in retrieved markup | Blocked |
| Custom episode player | HTTP 200; HTML document with iframe; no native media element with a direct HTTPS HLS/MP4 source in retrieved markup | Blocked |
| Documented download page | Provider documentation/demo requires human browser verification; movie-only | Not an established native API |

The custom interface can select an episode, but it does not change the transport into native HLS/MP4. The Kinetiq runtime recognizes embedded references separately from native media. Do not label an HTML player as HLS, return unrelated demonstration media, or circumvent verification. For future native integration, obtain a documented authorized media API or direct media URLs for content the integration is permitted to play; validate the media type, exact title/episode identity, availability, expiry, subtitle/audio metadata, and failure behavior before publication. No playback-capable provider route was established in this audit. No package or bundle version change; alpha.3 remains the published catalogue build.

## Native media diagnostics — 2026-12-09

Reviewed the public API references for [Dropload](https://dropload.co/api.html), [Supervideo](https://supervideo.cc/api.html), [DoodStream](https://doodstream.com/api-docs), [Mixdrop](https://mixdrop.ag/api/) and [VOE](https://voe.sx/api-1-reference-index). They document account/file management and/or player links; no authorized native media interface for KinoGer titles was established. No account keys supplied or used.

Added `scripts/native-media-contract.mjs` as a reusable offline diagnostic for explicit, authorized media responses. It recognizes bounded HLS playlists and MP4/ISO-BMFF prefixes, distinguishes HTML/JSON, rejects incorrect response types and incomplete playlist references, and reports encryption, authentication or rate-limit blockers. It does not retrieve media, follow URLs, validate segment codecs, perform title-identity certification, or guarantee playback. Twenty deterministic fixtures passed in a JavaScript execution environment. The Node test file is included in the repository's existing test glob; the full npm suite and native app playback were not run in this pass. No runtime or feed change; alpha.3 remains current.
