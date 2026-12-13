# ASCENDANCY A03.003 — Category A runtime composition

Baseline f3a6de5e77441cb2cba109380cfa1a372d678fe0. The three Category A providers are Anikura, Gotaku and 9anime (queued domain only; provider-family identity unverified). Preserve all existing Home and preview source and the V7 bridge.

## Implemented

`src/anime/category-a-runtime.mjs` composes the existing shared Home engine and playback bridge behind the six V4 on-demand handlers. It uses provider-isolated title and episode references, validates artwork origins and exact title/episode identity, requires an explicit language availability list, refreshes episode binding before resolution and delegates compatible media selection/verification to V7. A metadata-only configuration does not advertise SUB/DUB availability or return media URLs. It contains no guessed network endpoints.

Anikura's previously implemented ID lookup is wired through createAnikuraCatalogue. The catalogue API returns metadata; any separately provided operator audio-availability contract must match its exact episode numbers. Discovery still requires supported Home, feed and search callbacks. The current visible-HTML preview parsers are not configured live module transports.

## Why native media input is unresolved

Anikura's [indexed developer guide](https://anikura.club/api) describes catalogue and comments endpoints. Its [About page](https://www.anikura.club/about) states video is delivered by independent third parties, not Anikura's servers. The guide's live page could not be opened by the current web tool, but the indexed copy was readable. A supported media response has not been supplied. This is not a proven codec failure or a judgment about the owner's stated partner access.

Preferred solution: Anikura or its authorized media partner supplies a supported exact-asset resolver, available audio and caption tracks, a native HLS/MP4 rendition, and an authorized playable resource. A separately licensed media partner can be used if the mapping is exact and permitted, never by title similarity alone. No need to modify Player. An ordinary browser player page is not a native input. If existing Player functionality permits opening a normal web page, that can be a separate external-viewing path, not native playback acceptance.

Gotaku and 9anime likewise need their actual discovery/search, episode/language, and supported media contracts. No further guessed provider endpoints, fabricated hero content or fake playable entries.

## Verification

Node 22.16.0: 10/10 local tests PASS with synthetic callbacks, exact tested Git source/test IDs 71be35d5181fb39e939673d6553920bb5c15a7c9 and 2f8c00b5310176f32b7602bc3bb2d6c6817eefc4. Dependencies matched main: shared-home 4955cf3b85b04391f5bea19e7bda011c1401f1f9 and playback-bridge 0d524e2a795d3c327e2c77f828073c5dbc31d378. Syntax PASS. Tests cover three fixture handler chains, independent search, pagination, provider isolation, exact binding, artwork, unavailable languages, denied media, failed verification, and Anikura metadata/availability wiring. This does not establish actual media decoding, provider transport, or device acceptance.

Direct checkout retried: DNS failure. Full npm test/check, official tester, actual provider media decode and physical device acceptance not run. No new importable package. Bundle 22 unchanged. Zero CI usage. Category A remains incomplete; Category B not started.
