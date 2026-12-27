# Reusable components

| Component | Use |
| --- | --- |
| [Shared Anime Home](../src/anime/shared-home.mjs) | V4 layout and bounded, coalesced paging for an approved provider's Home, feed and search callbacks. Rejects cross-page overlap within the fresh cache of each feed. |
| [Offset feed](../src/anime/offset-feed.mjs) | Translate one-based Player pages into the documented provider window. Verify full-window results against the reported total. |
| [Partner adapter](partner-adapter.md) | Build a standalone V4 module for an approved anonymous bounded JSON catalogue. Supports season-aware stable references, explicit availability, HLS/MP4 and rate-limit recovery. |
| [Playback bridge](../src/video/playback-bridge.mjs) | Resolve exact title/episode/language through established approved routes and reject candidates without applicable media verification. |
| [Packaged delivery](verified-delivery-origin.md) | Test prepared assets, exact manifests, HLS and MP4 with safe local origin/range handling. |
| [Browser intake](../scripts/screen-fmhy-anime.mjs) | Verify the actual FMHY anime section, gate ordinary provider accessibility, and detect changed addresses. Review authorized playback separately. |
| [Native lead validator](../src/anime/native-lead.mjs) | Check completeness of offline permission, interface, and fixture identifiers. Human review establishes the underlying evidence. |
| [Versioned package and release checks](PACKAGING_AND_RELEASE.md) | Verify signature, package bytes and stable identities with `npm run check` and release preflight. |
