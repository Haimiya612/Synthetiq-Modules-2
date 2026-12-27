# ASCENDANCY provider handoff

The queue is local and read-only. This is the contract between scouts, the catalogue/adapter lane and the native-playback lane. It cannot authorize media use, run external requests, or release a module.

## Scout → engineering

1. Confirm the provider is in the [FMHY Anime Streaming matrix](../catalog/ascendancy-provider-matrix.json). Use the exact row and exact listed name. Grouped alternatives do not inherit each other's contracts.
2. First-party catalogue pages, site-owned APIs, and documented web embeds are useful evidence but aren't native contracts. Record the observed scope, time, sources, and blockers. Never give engineering a web player, guessed media links, credentials, or copied session tokens.
3. For an actionable lead, collect separate receipts for external metadata permission, native playback permission, the documented metadata/paging and playback contracts, and a provider-approved fixture bound to the exact title, season, episode, subtitle/dub choice, audio language and HLS/MP4 format.
4. Message both specialist lanes with the approved scope and non-secret receipt identifiers. They independently check the referenced evidence. An engineering review is not an eligibility, release, or CI authorization.

Run the default read-only queue on the public matrix:

```sh
node scripts/provider-queue.mjs
```

Use `nextScoutOrder` for the pending queue. It excludes exact names already dispositioned in [the current status ledger](../catalog/PROVIDER_STATUS.json). `scoutOrder` retains the historical qualification view. Use `node scripts/screen-fmhy-anime.mjs --changes` for newly listed or renamed providers. A different address gets a fresh access observation before any contract review.

With a local lead file, pass the path to the matrix and then the path to a JSON array of records shaped as `{row, provider, evidence}`. Evidence shape lives in `src/anime/native-lead.mjs` and the synthetic tests. Keep the local file out of Git and source control. Include no actual stream URLs or secrets. The queue prints only the selected names, dispositions and stable reason codes, not the underlying receipt contents.

```sh
node scripts/provider-queue.mjs catalog/ascendancy-provider-matrix.json /path/to/private-leads.json
node --test tests/provider-queue.test.mjs tests/native-lead.test.mjs
```

- **B** stays blocked by default. A complete lead packet for one exact listed name can go to engineering review, not automatic fetching/playback.
- **A** queues review of already recorded native evidence, not publication.
- **C** stays web-only. **D/E** stop. **U** goes to documentation review; carry forward inaccessible or unchanged results instead of repeating work.
- No change goes to production for a failed or incomplete handoff. No new module is counted until actual supported integration and target-device acceptance pass.

## Pass 2 result

The 13 prior-U anime rows were resolved as far as the documentation allowed: six now have catalogue evidence, three have scoped restrictions, and four remain U. The 59 anime rows are now A0/B39/C5/D11/E0/U4. None has an authorized native fixture in hand; Bundle 23 remains unchanged.
