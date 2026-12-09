# Ani.pm partner catalogue qualification

Scope: the FMHY Anime Streaming row for Ani.pm only. The provider publishes a read-only partner API and a browser iframe API at https://ani.nz/developers. The metadata endpoints returned HTTP 200 on direct inspection on 2026-12-10; a sample series had 28 episode records. Advertised sub/dub/hard-sub flags are provider metadata, not media verification.

The new source implements bounded, coalesced and cached catalogue requests with strict explicit adult=false, family-rating and genre checks, exact series ID validation, stable title IDs and real episode numbers. It intentionally discards embed URLs and returns metadata-only records. Unknown ratings fail closed. The limited filter is not a guarantee of content suitability.

## Playback blocker

The documented player must run unmodified inside an iframe; top-level navigation redirects to a title page. The developer terms prohibit scraping, re-hosting or re-streaming the player. The player also contains third-party popover advertising. The current Kinetiq source (ModulePlayerView.swift, ModuleEphemeralWebView.makeUIView) loads non-direct web fallback URLs as top-level URLRequests, not as iframe documents. The documented direct native V3 HLS/MP4 contract cannot be satisfied from the catalogue API. Underlying content rights and Synthetiq iframe compatibility are not established. Do not mark this candidate playable or create an installable package from this catalogue-only code.

Tests: npm test; npm run check; npm run probe:anime-catalogue. The last command contacts only the documented catalogue endpoints, does not request video or player pages, and emits a metadata-only evidence report.

## Verification result

Run [48427905220](https://github.com/Haimiya612/Synthetiq-Modules-2/actions/runs/48427905220) passed all 33 Node.js tests, including the five Ani.pm catalogue tests, and the index consistency check. The network step returned HTTP 403 at the documented `/top` endpoint from the GitHub runner. This is recorded as BLOCKED, distinct from the direct catalogue inspection's HTTP 200 responses. No alternate host, proxy or access-control workaround was used. No new module was published.
