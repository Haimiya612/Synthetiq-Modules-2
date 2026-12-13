# ASCENDANCY A03.002 — Category A catalogue preview development

Development source only. The current main advanced during work with a tested shared Home controller. Preserve that controller at 4955cf3b85b04391f5bea19e7bda011c1401f1f9; remove the duplicate preview composer. All three metadata shapes are tested against the existing controller using fixture loaders, not deployed provider feeds. Real featured items, bounded rows and final grid remain governed by the shared controller. No fabricated ranking or inferred playback availability.

## Provider evidence

### Anikura

Connector-rendered public metadata parsed: featured 1, new releases 2, most popular 12, simulcasts 4. Library 40 distinct title records. No claim that all shelf members were present in initial HTML.

Existing metadata lookup verified 64 episodes, provider ID 69.

Only one current hero observed; no native full discovery/search/paging interface established. Native module transport not tested.

### Gotaku

Connector-rendered public metadata parsed: 8 featured, 14 latest, 23 seasonal, 24 trending. Exact title match to visible hero thumbnail label; no invented artwork.

Prior browser observations only.

Another ordinary connector fetch returned only a JavaScript application shell. Native GET rendering not established. Full catalogue, search and pagination contracts remain unverified.

### 9anime

Public series archive metadata parsed, five title cards per observed page. Episode posts deliberately excluded. No provider-backed hero established.

Two ordinary archive page forms compared: query-parameter page 2 returned five distinct title cards (0 overlap); path-based page 2 repeated first page and was rejected. Fourth artwork shard accepted after local regression test.

Only first two distinct catalogue snapshots tested, end-of-feed and provider-family identity unverified. Full Home and native episode mapping not established.

## Verification

- Node 22.16.0: 8/8 local fixture groups PASS; syntax PASS. Source and tests exact local Git IDs c2d1b23e5e3fdb872c4c74a55250aae97e690b07 and 0b1063aec6cfd48f4c3e3573fe028491ed3a73af. Shared controller matched current main. Fixture integration does not establish a provider feed or search implementation.
- Live public metadata: connector evaluated the same parser functions against current catalogue HTML. Results are limited to the visible records; connector HTML can be browser-rendered and is not evidence that the Synthetiq fetchv2 runtime receives the same body.
- 9anime archive page comparison validates five distinct cards across the two observed query-based pages. A different path-based second-page response repeated the first and failed the overlap guard. No infinite pagination or end-of-feed claim.
- Full npm/check blocked by direct GitHub DNS. Official module tester and physical Player acceptance not run because no new module package exists.

## Release boundary

This preview parser is not an implemented V4 module. It provides metadata presentation only, not complete live Home, independent live search, episode-to-media binding or native playback. No provider media was requested. The three candidates remain blocked for native playback pending supported media input and exact identity/track verification. Existing Anikura lookup, Re:ANIME, V7 and Bundle 22 unchanged. No CI. Do not publish these as playable modules.
