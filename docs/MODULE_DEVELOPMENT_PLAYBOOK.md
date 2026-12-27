# Module development playbook

## Qualify the exact source

Use the [FMHY Anime Streaming inventory](../catalog/PROVIDER_INVENTORY.json) and [current status](../catalog/PROVIDER_STATUS.json). Run `node scripts/provider-queue.mjs` and use `nextScoutOrder` for the unfinished screening queue. Run `node scripts/screen-fmhy-anime.mjs --changes` for newly listed or renamed providers. A named row number performs a targeted browser check. Use `--all` for a deliberate baseline refresh.

Confirm the live address in a normal browser. Stop at an access challenge, required account, consumer-only rules, or an external embed without supported native delivery. Document exact evidence and move to the next listed provider. An existing package can establish catalogue overlap. A grouped listing, alias or provider name does not transfer an integration contract to a different address.

For a viable provider, record the permitted integration scope and the documented metadata, pagination and native media interfaces. Obtain an authorized test asset tied to the exact title, season, episode, SUB/DUB choice and audio language. Use the [native lead gate](../src/anime/native-lead.mjs) and [handoff format](ascendancy-provider-handoff.md) to review those inputs without storing private playback links or credentials.

## Implement and verify

1. Follow the [official guide and Prompt Builder](https://synthetiq.uk/modules/) and select the target build. The current community target is Player `9.0.112+292` on iOS. The public guide describes a V9/V9.1 reference, so track installed-host discrepancies separately.
2. Use the [manifest](research/synthetiq-ecosystem/MANIFEST_REFERENCE.md), [handler](research/synthetiq-ecosystem/HANDLER_REFERENCE.md), and [network](research/synthetiq-ecosystem/FETCHV2_REFERENCE.md) references with the owned adapters. Keep exact identities stable across search, Home, details, episodes and playback. Treat no availability as an observable state. Only declare documented capabilities that the module implements.
3. Use a provider's real ordering and pagination. Separate cached preview shelves from paginated catalogue access. Preserve response boundaries, coalesce identical work, and handle rate limits without automatic retry storms. Verify both cross-page overlap and true exhaustion.
4. Validate the entire HLS or MP4 delivery chain with original or approved assets. Verify startup, seek, reopen, later playback, audio and captions. Keep catalogue metadata checks independent from playback checks. Record invalid routes, expired URLs, or unavailable formats explicitly.
5. Run the [test matrix](MODULE_TEST_MATRIX.md). Build the exact immutable versioned package with checksums and verify the installed version on the target Player where available. Use a separate proof for app import, update and device playback. Publication follows [the release gate](PACKAGING_AND_RELEASE.md).
