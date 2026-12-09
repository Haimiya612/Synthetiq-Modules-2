# KinoGer alpha

Version 0.1.0-alpha.1; origin https://kinoger.bar. No search engine used. Public DLE search, title details, artwork and observed episode identifiers parsed. Live parser results: search, movie, series and home PASS. Fifteen mock checks passed in the publishing JavaScript environment.

Five embed hosts were inspected directly. Dropload and Supervideo expose browser blobs and packed tokenized configurations; Mixdrop exposes a packed browser configuration; VOE exposed a test video rather than the selected feature; DoodStream returned a challenge-related player workflow. No plain feature stream verified. The direct-media resolver accepts only literal same-origin HLS/MP4 elements, without obfuscation decoding or credential/token synthesis. Series native playback is explicitly unavailable rather than misrouting an episode. Actual playback BLOCKED; native import NOT TESTED. Audio and subtitle track availability unverified. KG icon is an original monogram. Main feed unchanged.

## 0.1.0-alpha.2

On-device import failed at package_inspect: missing required handler searchResults. Replaced root aliases with explicit globalThis async function declarations for all five handlers, matching existing modules. Package inspector syntax checks passed; native re-import not yet tested. No change to playback availability.
