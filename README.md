# Synthetiq Modules 2

This independent module repository has been reset. No modules or install bundles are currently published in its catalogs.

## Start again

Editable catalog metadata lives in `catalog/local-modules.json`; the empty public index is `repository.json`. The index is disabled until a new community bundle and its modules are ready. The retained local checks are `npm test` and `npm run check` (Node.js 22+). Before re-enabling app import, publish a versioned bootstrap bundle, verify package checksums, and test repository import in the app.

## Provider development inventory

[`catalog/provider-candidates.json`](catalog/provider-candidates.json) records the approved 78 unique video provider candidates for investigation (79 category memberships, with Rive shared across two categories).

| Category | Candidates | Priority |
| --- | ---: | --- |
| Multi-server | 22 | P0 |
| IPTV and live TV | 16 | P0 |
| Dedicated-server | 13 | P1 |
| Stream aggregators | 20 | P1 |
| P-Stream forks | 8 | P2 |

These are candidate URLs, not installable modules or verified streams. All candidates remain disabled pending source authorization, current availability, a valid local runtime ZIP, checksum generation, app-like compatibility tests, and live media playback validation. Do not copy candidate records into `catalog/local-modules.json` or enable `repository.json` before the corresponding release requirements are met. Phase 2 will cover dedicated anime providers. Existing application repositories are not modified by this inventory.

## IPTV beta implementation

Two restricted public-broadcaster IPTV prototypes are available in [`testing/`](testing/README.md). Offline fixture checks passed; live media and application installation remain unverified. These are not published in the production index. See the testing README for build and release gates.

The IPTV beta series now includes public broadcasters in three countries and a segment-level verification command. See `catalog/iptv-assessment.json` for source-specific integration decisions.
