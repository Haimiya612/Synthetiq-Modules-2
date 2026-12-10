# Ani.pm partner catalogue qualification

Scope: the FMHY Anime Streaming row for Ani.pm only. The provider publishes a read-only partner API and a browser iframe API at https://ani.nz/developers. The metadata endpoints returned HTTP 200 on direct inspection on 2026-12-10; a sample series had 28 episode records. Advertised sub/dub/hard-sub flags are provider metadata, not media verification.

The new source implements bounded, coalesced and cached catalogue requests with strict explicit adult=false, family-rating and genre checks, exact series ID validation, stable title IDs and real episode numbers. It intentionally discards embed URLs and returns metadata-only records. Unknown ratings fail closed. The limited filter is not a guarantee of content suitability.

## Playback blocker

The documented player must run unmodified inside an iframe; top-level navigation redirects to a title page. The developer terms prohibit scraping, re-hosting or re-streaming the player. The player also contains third-party popover advertising. The current Kinetiq source (ModulePlayerView.swift, ModuleEphemeralWebView.makeUIView) loads non-direct web fallback URLs as top-level URLRequests, not as iframe documents. The documented direct native V3 HLS/MP4 contract cannot be satisfied from the catalogue API. Underlying content rights and Synthetiq iframe compatibility are not established. Do not mark this candidate playable or create an installable package from this catalogue-only code.

Tests: npm test; npm run check; npm run probe:anime-catalogue. The last command contacts only the documented catalogue endpoints, does not request video or player pages, and emits a metadata-only evidence report.

## Verification result

Run [48427905220](https://github.com/Haimiya612/Synthetiq-Modules-2/actions/runs/48427905220) passed all 33 Node.js tests, including the five Ani.pm catalogue tests, and the index consistency check. The network step returned HTTP 403 at the documented `/top` endpoint from the GitHub runner. This is recorded as BLOCKED, distinct from the direct catalogue inspection's HTTP 200 responses. No alternate host, proxy or access-control workaround was used. No new module was published.

## Upstream AniPM package recovered (2026-12-10)

The earlier investigation scoped only this independent repository and the public partner API. The upstream signed Synthetiq catalogue already contains `anipm-v1` (`SP-VID-084-ANIPM`, identity number 84), version `0.1.0-beta.10`, minimum Player `9.0.112`. The upstream index and GitHub release asset metadata agree on the SHA-256. The upstream maintainer reports successful Frieren episode 1 playback at 1080p in the iOS simulator (9.0.112+292), Flutter runtime contract and episode integrity checks. The release notes also report an unresolved primary-provider denial and Naruto no-stream failure; the successful playback engine is not identified in the beta.10 simulator note. The upstream package uses multiple playback engines and beta.10 does not change the playback code from beta.9.

This corrects the inference that no native AniPM implementation exists. It does not establish a public native partner API or permission to copy, modify or redistribute the upstream package. The public provider documentation still limits integration to its unmodified iframe. The upstream repository explicitly withholds editable source. The local release asset download failed DNS, so package bytes, code, physical-device behavior and independent playback were not verified in this pass. Preserve the upstream identity and do not duplicate or re-sign its package in this repository. A provider-approved native interface or authorized source handoff is needed for independent implementation.

Evidence: [pinned upstream catalogue](https://github.com/kas021/Synthetiq-Modules/blob/e9f53c72cf3a9365a6402c10a3964883c1f4467e/repository.json), [release notes](https://github.com/kas021/Synthetiq-Modules/blob/e9f53c72cf3a9365a6402c10a3964883c1f4467e/docs/releases/2026-12-03-anipm-beta10-adult-filter.md), [provider developer contract](https://ani.nz/developers). The independent catalogue-only adapter remains unpublished.

## Existing upstream module located

The Kinetiq-Modules upstream snapshot lists AniPM 0.1.0-beta.10, identity SP-VID-084-ANIPM (84), in kas021/Synthetiq-Modules. The exact upstream archive was inspected statically at revision e9f53c72cf3a9365a6402c10a3964883c1f4467e. Both ZIP entries passed CRC validation; JavaScript parsed successfully, and all four video handlers and both discovery handlers were present. It is V4 with discovery_v1. The archive uses root-level files, rather than the single-folder convention of the current guide. Release and snapshot SHA-256 values agree; no independent SHA-256 calculation was performed. No module code was executed or media requested.

The upstream release notes describe a muxed fallback selected to avoid separate-audio download and synchronization problems, a later alternate fallback, and an unresolved denial on the primary route. Upstream simulator playback of one sample is not proof of the primary provider's direct native-media interface. This corrects the earlier conclusion that no native-capable upstream package could be found. See the [static evidence record](../catalog/anipm-upstream-review.json). Do not duplicate its module identity or publish a competing package without source authorization. The current published index remains unchanged.
