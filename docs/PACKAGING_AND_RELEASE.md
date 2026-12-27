# Release preflight: what is safe to claim?

A verified repository index is **not** a Player import or a playback receipt. The [official Player guide](https://www.synthetiq.uk/modules/#validation-and-release-checklist) distinguishes the module ZIP, managed feed and target app. Use separate results below for the same candidate.

| Gate | Evidence before marking PASS |
| --- | --- |
| Local package and feed | ZIP integrity and local manifest/entry checks; immutable versions and stable identities; index matches local catalog, public publisher configuration, bundle membership, signed descriptors and actual file digests. |
| Runtime | The exact module's handlers return consistent item/episode IDs and truthful availability in the named runtime. Record whether tests used offline fixtures or a permitted real source. |
| Target import/update | On the specified Player build and platform, import the intended managed feed or standalone package using a test profile. Name the route. Record displayed identity/version and whether updating an existing install preserved the intended entry and user data. |
| Native playback on device | With permission for the specific title/episode/language and a supported direct media route, verify start, a later seek/playthrough, reopen, audio and captions on the target device. A browser embed, fixture, or import alone does not count. |

Use `NOT TESTED` when no measurement ran and `BLOCKED` when a known requirement is missing. The December 27 cleanup leaves an intentionally disabled empty feed. Do not offer a substitute stream.

## Read-only release checks

In the repo root, with Node 22+ and Info-ZIP installed:

```sh
npm run check
node --test tests/release-preflight.test.mjs
# For a future candidate, use the actual last verified release SHA instead.
(
  set -eu
  old_index="$(mktemp)"
  trap 'rm -f -- "$old_index"' EXIT
  git show 2d1cb60a14c84d192f16f18a4c1649f5650cf042:repository.json > "$old_index"
  node scripts/release-preflight.mjs "$old_index" repository.json
)
```

Check each revision's own bytes and public catalog with `npm run check`. The two-index comparison adds a **pairwise transition** check: changed feeds must advance bundle version/time, retained module identities and the public publisher key must stay stable, and the same version/path cannot describe different bytes. This routine release gate deliberately rejects key rotation; an owner-approved trust migration is a separate procedure. This check is for nonempty enabled feeds. It does not examine retired files, allocate new identities, establish rights or verify client trust. Check the historical registry and artifact retention separately. A same-index run is a baseline receipt only.

## Verified baseline, not a new release

Historical baseline (not the current working tree): at [2d1cb60](https://github.com/Haimiya612/Synthetiq-Modules-2/commit/2d1cb60a14c84d192f16f18a4c1649f5650cf042), bundle 23 lists only `reanime-v1`, version `0.1.0-beta.15`, identity number **985732**. The module ZIP contains `reanime-v1/module.json` and `reanime-v1/index.js`. The archived module ZIP and its loose copy have the same digest.

| File | SHA-256 |
| --- | --- |
| `bundles/Synthetiq-Modules-2-Bundle-23.zip` | `138820411c28ad9774b9fcda0090e4bd8161e432857ed376f806867d0d797533` |
| `modules/reanime-0.1.0-beta.15.zip` | `31a7ca03890baad39617894896b3de858946336e16c02fe4cf7db46809723b2c` |

For a future approved release, name the exact candidate revision, artifact hashes, target Player build, rights evidence, commands and unmet gates. Keep source, tests and receipts outside the module ZIP. Verify the canonical `repository.json` and any importer trust transition separately. No signing material, upload, publish command or alternate feed is needed for this preflight.
