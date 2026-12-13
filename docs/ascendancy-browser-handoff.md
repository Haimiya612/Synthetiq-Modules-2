# ASCENDANCY — Browser qualification handoff

Prepared for the owner to send to Dot. No autonomous dispatch has occurred.

The complete initial pending-candidate inventory has received a public documentation screen. A retrieval error means the current tool could not inspect the page, not that the provider is offline or the partner lacks access.

## Scope

Use the operator's ordinary browser interface and documented or explicitly supported partner interfaces. Find the current integration documentation, catalogue and episode identity contract, and whether authorized native HLS/MP4 or permitted source-file delivery is supported. Record evidence and exact limits. Do not circumvent robots restrictions, access controls, authentication, browser session isolation or media protections; do not export credentials, playback tokens or protected media URLs. Stop at any restriction. Use cleared test assets for native delivery verification. No repository or Player modifications.

## Browser queue (17)

- animepahe — documentation-access-unavailable
- Gotaku — documentation-access-unavailable
- AniXo — documentation-access-unavailable
- WeebTube — documentation-access-unavailable
- Anime Nexus — documentation-access-blocked
- anv — documentation-access-unavailable
- bAnime — documentation-access-unavailable
- AniSnatch — documentation-access-unavailable
- AniGato — documentation-access-unavailable
- AniChan — documentation-access-blocked
- Itasha — documentation-access-unavailable
- KOIanime — documentation-access-unavailable
- Way2Movies Anime — documentation-access-blocked
- Tatakai — documentation-access-unavailable
- KoToTV — documentation-access-unavailable
- Kawaii Anime — documentation-access-unavailable
- 9anime — documentation-access-unavailable

## Additional check

Anikura: indexed developer guide documents public read-only catalogue and comments APIs. Direct documentation retrieval returned a Not found page. Documented catalogue example returned HTTP 200, ok:true, 64 episode records, no native media rendition fields. Confirm current documentation and whether an operator-supported native integration contract is available.

## Mandatory live Home and discovery qualification

For every candidate, record whether its supported interface exposes current Home sections, genuine featured/hero items, latest releases, provider-defined popular/trending sections, genres or categories, and artwork. Identify independent provider-backed search and real pagination (page, offset or cursor), including end-of-feed behavior. Do not infer popularity, invent hero items, or treat a search of a static Home snapshot as live search. Distinguish observed provider capabilities from unverified capabilities and note when a provider lacks a section.

Every future on-demand anime module must implement V4 `discovery_v1`, `discoveryHome()` and `discoveryFeed(feedId, page)` with stable identities, refreshed provider-backed data, bounded caching, truthful pagination and failure recovery. A Home screen must not be a static fixture. Reserve `liveHome()` for genuine live broadcasts, not a dynamically refreshed on-demand catalogue. Before publishing, verify fresh Home retrieval, independent search for a title outside Home, distinct successive feed pages where supported, exact episode and language identity, and authorized native playback. Do not mark any of these checks PASS from documentation alone.

## Expected result

For each candidate, return name, reachable/not reachable, first-party evidence location, supported API kind (metadata, embed, native HLS/MP4, permitted original-file input, unknown), stable identity schema, required integration access, and verification limits. Report a usable authorized test resource only if actually available. Do not label normal browser playback as native playback compatibility.

Keep the accepted V7 bridge, Re:ANIME candidate and bundle 22 unchanged. Do not publish unfinished modules.
