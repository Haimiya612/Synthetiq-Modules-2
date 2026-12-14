# ASCENDANCY — B06 additional developer API lead

Baseline 435c3a81ee79021e5ca5d5d173bebac7301953ff. The owner requested continuation after B05. Live retrieval of FMHY's Anime Streaming directory returned HTTP 200 on December 14, 2026; no obvious new dedicated entries compared to the existing inventory. Preserve the 71-row inventory and existing A/B classifications. No new claims of provider compatibility.

## AnimeDoc — outside FMHY

Operator documents external developer access for home feed, browse, search, details, media sources, playable sample and byte-range MP4 stream proxy. The public API index at https://api.animedoc.cloud/api/v2/ returned HTTP 200; the home, browse, search, detail, media-sources, getting-started and stream-proxy documentation pages were retrieved via connector. Its terms (https://www.animedoc.cloud/terms) state that its content comes from licensed content providers, but this is the operator's representation, not independent verification of the rights for a specific title, territory, or Synthetiq distribution arrangement.

- API docs: https://www.animedoc.cloud/docs
- Pricing: https://www.animedoc.cloud/docs/pricing — published Free plan 20 requests/day and 10/minute, prototype use with attribution; paid stream proxy requires eligible plan ($1 three-day test pass or ongoing plans). No purchase or account creation performed.
- Server-side API key required for every catalogue call. The normal website's visitor-bound access is not a developer credential. Never publish a key in a module, repository or URL.
- Home provides actual banners and browse descriptors; browse and search return pagination. Details use string subjectId and detailPath, seasons and maximum episode numbers. Counts are not individual playback-availability guarantees.
- Media-sources response declares quality, codec, captions, locked entries and requested/resolved season/episode. Its documented automatic season/episode substitution must be rejected when it does not match the requested asset.
- Signed direct media links expire and may refuse hotlinking. Do not circumvent those conditions. Official stream-file endpoint requires paid entitlement and offers byte ranges. Existing Player bridge still requires a supported public-client authorization and expiry contract, exact audio identity and independent media validation. No such integration configured.
- Syln also advertises developer media APIs, but rights provenance was not established; not selected for implementation. No credentials or media requested.

## Implementation and verification

Added a server-only qualification client in scripts/check-animedoc-contract.mjs, not a Player module or deployed service. It queries only documented first-party API paths, does not follow redirects, bounds response sizes and execution time, preserves title IDs as strings, checks page and title identity, validates exact episode selection, omits locked renditions and returns only a capability summary without signed media URLs. No arbitrary proxy, media downloading or access-control bypass. CLI checks Home and anime catalogue pagination only; episode inspection is an explicit call by a server after an asset is cleared.

- Node v22.16.0 syntax PASS; targeted fixture suite 10/10 PASS.
- Exact local Git IDs: source e05ece09f83428c0b08c6f63dc5e2a0b44410168, tests 676507368575f014222bd537efb3cb67798a1eca.
- Live public API index HTTP 200 via connector; this is documentation access, not authenticated API acceptance.
- Authenticated API, actual media bytes, codecs, audio, caption rendering and physical Player playback: NOT TESTED. Missing operator-issued API key and cleared test asset. Direct GitHub checkout retried; DNS failure. Full npm test/check not run. No new ZIP or official module tester run.
- Run fixture suite: node --test tests/animedoc-contract.test.mjs. When a legitimately obtained API key is configured in the private environment variable ANIMEDOC_API_KEY, node scripts/check-animedoc-contract.mjs runs the catalogue preflight. Do not expose the key in public source or chat. No live key configured here.

## Release boundary

This is a new conditional integration lead outside FMHY, not a published anime module. Confirm rights and client distribution terms, secure backend deployment and budget before enabling playback. No changes to V7 or Player; Bundle 22 unchanged. No CI. Original five Category B priorities remain unqualified.
