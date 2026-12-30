# Synthetiq Modules 2

The signed catalogue is enabled with three beta modules: Serienstream, Moflix Board and Yomi. The reusable V4 catalogue design remains the release baseline.

**Canonical import URL:** https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/repository.json

## Catalogue design

Follow the [V4 discovery design](docs/CATALOGUE_DESIGN.md), [SDK reference](docs/SYNTHETIQ_SDK_REFERENCE.md) and [official module guide](https://www.synthetiq.uk/modules/). Source-backed Home, a featured carousel, ordered genre rows, accurate titles/artwork, expandable feeds and a paginated All Anime grid are the baseline.

## Development and release

- Run `npm test` and `npm run check` locally (Node 22+).
- Build approved, versioned packages in `modules/`, reconcile the local catalogue and generate the root index.
- Preserve the publisher key, stable identities and immutable versioned package bytes. The current signed release is bundle 27; future releases must use bundle version 28 or later. Do not generate a replacement publisher key or distribute an unsigned enabled catalogue.
- Use only the canonical main feed; no experimental feed or remote CI.
- The diagnostic ZIP in this checkout is a local QA artifact, not a published provider or a verified device test of beta.6.
- Prior released bundles, packages, provider-specific experiments and their tests remain recoverable in [the pre-cleanup Git revision](https://github.com/Haimiya612/Synthetiq-Modules-2/tree/7158f67c41dcff0b6cdc95d09fa2ea40ec9321bb). Old main-path package URLs are retired; immutable commit-pinned copies still exist.

Keep the private publisher key outside this repository. Before publishing a future catalogue release, set `MODULE_REPOSITORY_SIGNING_KEY_FILE` to the approved existing key, build a fresh versioned bundle, sign the index, verify signatures and checksums, and verify import on the target Player build.

