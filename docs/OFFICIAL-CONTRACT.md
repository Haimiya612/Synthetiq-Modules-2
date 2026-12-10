# Official Synthetiq contract and release evidence

Canonical guide: https://synthetiq.uk/modules/ . The linked static tester is https://github.com/kas021/synthetiq-module-tester , pinned in CI to revision b4686e8c592a1e73eb0c940f4cc7730bf745dac3.

## Video modules

Use local V3 ZIP packages with the manifest and index.js in a single module folder, stable identity, release track, runtime limits and the four required video handlers. Resolve authorized direct MP4 or HLS, with required headers; do not claim a browser player document is a native media stream. Keep flat label/URL stream pairs. The guide's timeout range is 500–30000 ms. The official manifest example omits releaseTrack, but the official tester explicitly requires it, so retain beta.

The guide permits third-party connectors, subject to lawful source use and its prohibition on explicit/adult modules. The official documentation is not permission from individual content rights holders. Ani.pm's documented iframe-only API therefore remains a catalogue integration, not a native playback module.

## Verification levels

1. Official static contract inspector: `node bin/synthetiq-module-tester.js /absolute/path/to/module.zip --json`.
2. Existing Node fixtures and reproducible packages, catalog checks, public package hashes.
3. Authorized media response probes.
4. App-like module tester and real Synthetiq Flutter runtime if supplied, plus native Kinetiq device playback.

A static PASS means CONTRACT_ONLY and PLAYBACK_UNVERIFIED, not playback. No Flutter or native-device result is inferred. The official CI workflow checks all published packages without modifying the module binaries or executing them through the static inspector. The app-like tester and Flutter runtime remain unavailable in this repository.

Run locally after cloning the pinned tester and installing its locked dependencies: `npm run check:official -- /absolute/path/to/synthetiq-module-tester/bin/synthetiq-module-tester.js`. The command prints each exact invocation and full JSON and writes reports/official-contract.json. No credentials or media endpoints are accessed by the static checker.
