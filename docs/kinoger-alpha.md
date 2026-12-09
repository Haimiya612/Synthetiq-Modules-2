# KinoGer alpha

Version 0.1.0-alpha.1; origin https://kinoger.bar. No search engine used. Public DLE search, title details, artwork and observed episode identifiers parsed. Live parser results: search, movie, series and home PASS. Fifteen mock checks passed in the publishing JavaScript environment.

Five embed hosts were inspected directly. Dropload and Supervideo expose browser blobs and packed tokenized configurations; Mixdrop exposes a packed browser configuration; VOE exposed a test video rather than the selected feature; DoodStream returned a challenge-related player workflow. No plain feature stream verified. The direct-media resolver accepts only literal same-origin HLS/MP4 elements, without obfuscation decoding or credential/token synthesis. Series native playback is explicitly unavailable rather than misrouting an episode. Actual playback BLOCKED; native import NOT TESTED. Audio and subtitle track availability unverified. KG icon is an original monogram. Main feed unchanged.

## 0.1.0-alpha.2

On-device import failed at package_inspect: missing required handler searchResults. Replaced root aliases with explicit globalThis async function declarations for all five handlers, matching existing modules. Package inspector syntax checks passed; native re-import not yet tested. No change to playback availability.

## 0.1.0-alpha.3

Kinetiq could import alpha.2, but the user reported Synthetiq failure, missing covers and playback. Added explicit German manifest fields, official MovieDB-style URL/type/season fields, poster aliases, same-origin relative and lazy image handling, exact-title detail fallback and bounded artwork memory. Public search/movie/series HTML passed artwork checks, including four episode rows. The sample poster endpoint was recognized as image/jpeg by Firecrawl. 18 JavaScript checks passed. Actual app display and Synthetiq import are not yet verified; exact Synthetiq failure unknown. Browser-only playback remains blocked; metadata-only episodes explicitly report no verified playable language. Existing native direct media fixtures still pass. No host bypass or unsigned token extraction.
