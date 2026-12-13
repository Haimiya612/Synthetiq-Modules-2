# ASCENDANCY A03.004 — Gotaku and 9anime playback qualification

Baseline 6b9ff7a9f600d49bae30d529c1001ca0cb429720. Owner paused Anikura; its source and audit row are untouched. Continue Gotaku and 9anime (queued domain only; provider-family identity unverified). Category B not started.

## Gotaku

The operator's indexed install page advertises an installable PWA. The About page was readable via connector HTTP 200. No supported native external-player API or partner media contract was established. Existing browser catalogue and preview evidence remains valid but does not establish Player transport or complete search/paging. Do not treat PWA installation as native video integration.

## 9anime

Public episode pages advertise multiple independent hosting services. That is not verification of the account owner, title identity, rights, or playable assets. An important new lead is Uqload: its official developer guide (https://uqload.vc/api.html) was retrieved successfully via connector HTTP 200. The operator's premium documentation expressly offers HLS and MP4 for custom players. Its direct-link API is account-authenticated and can return a collection of MP4 versions plus an optional HLS manifest. Premium entitlement AND remaining premium bandwidth are required; otherwise the API may substitute a short promotional video. The guide's sample media URLs use HTTP, so actual HTTPS transport needs verification. No live API request with credentials or content was made.

This is conditional native-interface evidence, not proof of working 9anime integration. File ownership, allowed external playback, exact title/episode/language binding and actual media rendition must be confirmed by the operator. Keep API keys server-side; never package account secrets into the public module. V7 already accepts verified HLS/MP4 from approved origins; no new speculative resolver or simulated media is necessary.

MP4Upload documents owner-only direct download and prohibits hotlinking in its FAQ. No general native streaming contract established. VikingFile documents file management and downloads, not confirmed native streaming. Byse's indexed documentation refers to an HLS API but could not be retrieved directly; eligibility and contract unverified.

## Acceptance

Use a partner-supplied authorized test resource and its exact expected identity. Verify HTTPS, playlist/segments or MP4 byte ranges, audio/subtitle tracks, actual content identity (not only URL or HTTP status, and never a promo clip), startup and seek. Check the existing V7 contract for URL authentication and expiry; do not strip signatures or rewrite URLs to evade restrictions. Device acceptance must follow independent decoding. Use current diagnostics rather than adding new fixture-only modules.

## Verification and release

Local Node 22.16.0: re-ran existing Category A runtime suite, 10/10 tests PASS; source syntax PASS. All four local input Git blob hashes match the pinned main runtime, Home engine, playback bridge and runtime tests. This is a regression check, not new live provider playback. Direct GitHub and both provider DNS lookups failed from the local container. Full repository npm test/check, official tester, actual provider decoding, complete live discovery and device acceptance remain BLOCKED or NOT TESTED. No code change, new package, Player modification, or CI. Bundle 22 unchanged. No account keys or actual provider media URLs stored.
