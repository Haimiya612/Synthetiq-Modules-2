# Synthetiq Modules 2

A clean starting point for new Synthetiq Player modules. The reusable V4 catalogue design and one local Player Format Diagnostic (0.1.0-beta.6) are retained. The live catalogue is empty and disabled pending the next approved, signed release.

**Canonical import URL:** https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/repository.json

## Catalogue design

Follow the [V4 discovery design](docs/CATALOGUE_DESIGN.md), [SDK reference](docs/SYNTHETIQ_SDK_REFERENCE.md) and [official module guide](https://www.synthetiq.uk/modules/). Source-backed Home, a featured carousel, ordered genre rows, accurate titles/artwork, expandable feeds and a paginated All Anime grid are the baseline.

## Development and release

- Run `npm test` and `npm run check` locally (Node 22+).
- Build approved, versioned packages in `modules/`, reconcile the local catalogue and generate the root index.
- Preserve the publisher key, stable identities and immutable versioned package bytes. The next signed release must use bundle version 24 or later. Do not generate a replacement publisher key or distribute an unsigned enabled catalogue.
- Use only the canonical main feed; no experimental feed or remote CI.
- The diagnostic ZIP in this checkout is a local QA artifact, not a published provider or a verified device test of beta.6.
- Prior released bundles, packages, provider-specific experiments and their tests remain recoverable in [the pre-cleanup Git revision](https://github.com/Haimiya612/Synthetiq-Modules-2/tree/7158f67c41dcff0b6cdc95d09fa2ea40ec9321bb). Old main-path package URLs are retired; immutable commit-pinned copies still exist.

Keep the private publisher key outside this repository. Before enabling the next catalogue, set `MODULE_REPOSITORY_SIGNING_KEY_FILE` to the approved existing key, build a fresh versioned bundle, sign the index, verify signatures and checksums, and verify import on the target Player build.
