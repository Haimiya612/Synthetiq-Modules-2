# Complete FMHY Anime Streaming intake

Scope: the [single requested Anime Streaming section](https://fmhy.net/video#anime-streaming), from that heading to the next category. The [pinned FMHY source](https://github.com/fmhy/edit/blob/e9f7f5b197622e15fffdc4442cd78bee80ccc5fa/docs/video.md#L303-L376) was reconciled with the names supplied by the owner. The [exact-link snapshot](../catalog/intake/fmhy-anime-direct-links-2026-12-20.json) preserves literal destinations and roles; do not guess a new path or expand helper directories.

- **59 anime rows** retain their existing evidence, restrictions, and owner holds; see [the matrix](../catalog/ascendancy-provider-matrix.json). This is an evidence reconciliation, not a claim that every URL was freshly visited or every provider permits integration.
- **7 Donghua rows** are included as requested. [Separate source evidence](../catalog/ascendancy-donghua-qualification.json): six have homepage or indexed catalogue evidence only; Crimson Subs describes members-only playback. No authorized HLS/MP4 route or cleared test episode was established.
- **6 resource rows** (four indexes, one app directory, and one grouped search-tools row) aren't providers. They hold seven resource links. Across the provider rows the source has **73 named provider links and 10 inline numbered mirrors**; these do not represent 83 independently operated providers. There are also 63 auxiliary links across all rows. Treat status pages, community links, downloaders, and backup/domain directories as references rather than as provider mirrors. In particular, the row-7 site directories are not extra streaming mirrors.
- **0 qualified native candidates.** We did not work around memberships, access restrictions, browser-only playback, or authorization. No module ZIP or production-feed change was made.

Run the offline reconciliation from the repository root:

    node scripts/fmhy-scope-receipt.mjs
    node --test tests/fmhy-scope-receipt.test.mjs

The script reads local evidence only. A listed link is never approval to access media, enumerate endpoints, or publish a module. Future leads require same-provider permission, exact authorized episode/language, documented Player-compatible native media, and successful target validation before a playable module is counted.
