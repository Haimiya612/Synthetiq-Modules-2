# Catalogue design · V4 discovery foundation

Reuse the layout and interaction pattern established by the previous anime catalogue, not its provider-specific code or data. The implementation is [shared-home.mjs](../src/anime/shared-home.mjs); the [existing regression tests](../tests/shared-home.test.mjs) cover its composition and pagination. The official Player contract governs rendering.

- Source-backed featured hero, up to 8 actual cards; omit without real featured data.
- Ordered poster lanes for recent, popular, seasonal, trending and genre content where the provider supplies these collections. Do not invent ranking or label a generic listing as trending.
- Visible title and real artwork, stable item IDs and references; skip missing artwork in previews rather than synthesizing it.
- Expandable sections use valid native `viewAll` feed IDs, only when backed by actual page retrieval.
- Final All Anime native poster grid, up to 24 actual first-page cards, with a paginated feed. The provider controls truthful exhaustion.
- Up to 12 sections / 84 Home cards, fair round-robin preview allocation (up to 8 per row), duplicate suppression and preserve source ordering.
- Short-lived Home snapshots, request coalescing, fresh search and bounded paging. Empty or failed catalogues are retryable, not hidden behind stale fallback content.

Use the shared module only with a permitted provider adapter; it has no source-specific endpoints or media extraction. Native playback remains independently gated. Artwork cropping, title label placement and scrolling rendering are owned by Player, not module JavaScript.
