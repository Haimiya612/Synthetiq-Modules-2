# ASCENDANCY — Anime expansion intake

The owner paused Re:ANIME playback development after the FlixCloud input remained unresolved. Retain the Re:ANIME development source, metadata-only beta.15, diagnostic beta.6 and Bundle 22 unchanged. Do not remove historical evidence or replace its unavailable media with a fixture.

## Inventory

The 2026-12-13 live FMHY Anime Streaming section contains 71 directory rows: 58 anime streaming, seven donghua, four indexes, one app-section link and one multi-site search entry. Mirrors and grouped alternative names are not verified unique providers. The machine-readable source inventory is catalog/fmhy-anime-intake.json. The current upstream catalogue contains 19 Anime packages; five names overlap, KotoPlay has a possible AniKoto overlap requiring identity verification. Re:ANIME is paused, AnimeOnsen previously blocked. This leaves 50 anime entries and seven donghua entries pending initial qualification, plus one anime duplicate review. Other repositories and actual provider-family identities must still be checked.

## Reuse the existing foundation

- src/video/playback-bridge.mjs: exact episode identity, approved origin checks, HLS/MP4 selection and caller-supplied media verification.
- src/video/packaged-route.mjs and src/video/partner-adapter.mjs: native JSON request mode, manifest and catalogue validation. The diagnostic case 09 passed on the owner's device; updated general-purpose adapters are not device-accepted yet.
- src/anime/reanime-cz-*.mjs: reusable scheduling, bounded request handling, stable reference, artwork, genre paging and Home continuity patterns. Provider-specific HTML selectors and routes are not universally reusable.
- scripts/package-media.py and staged delivery tools: supported lossless packaging of authorized local H.264/AAC inputs; not a general MKV or DASH player.
- Existing publisher signing, package contracts and device controls remain the release baseline.

## Qualification order

1. Confirm upstream and mirror/provider-family duplicates. No duplicate package merely for another domain.
2. Establish documented or otherwise permitted external integration and supported direct delivery before investing in elaborate metadata implementation.
3. Prefer HLS and MP4 passthrough. Use the existing packager only when authorized source and deployment are available. A browser page, blob or unsupported DASH/MKV input is not a native playback result.
4. Implement exact live catalogue, discovery, search, details, episodes, language-specific stream selection and captions. Do not invent availability or endpoints.
5. Verify representative permitted media, startup/seek, negative cases, runtime and signed package import. Keep local verification separate from owner-reported physical-device acceptance.
6. Publish only verified candidate packages to the existing main repository feed. No experimental feed, remote CI or Synthetiq Player changes.

This commit is intake and planning only. It adds no media access, provider adapter, new module, or release. FMHY listings are discovery leads, not evidence of rights, accessibility or playback compatibility.
