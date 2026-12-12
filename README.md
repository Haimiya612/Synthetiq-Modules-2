# Synthetiq Modules 2

The main catalogue contains the restored, device-tested Player Format Diagnostic beta. Re:ANAME is not published. This is the only supported import URL:

https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/repository.json

## Publish a module

Publish approved, versioned packages under `modules/` on `main`. Update `catalog/local-modules.json` and regenerate the root `repository.json`. Run `npm test` and `npm run check` (Node.js 22+), and verify the actual Player import format and public package checksums before enabling the feed. Keep prior package versions immutable.

Do not publish to `experimental.json` or to an experimental branch or feed. A beta can still be published through the main catalog with its correct release track.

## Independent publisher signing

When enabled, the main index includes a signed bundle of the exact published module ZIPs. Bundle 6 retains the original diagnostic ZIP and updates the Re:ANIME metadata beta with the same publisher key; bundle 1 remains retired. Future publications must increment the bundle version. Keep the private P-256 JWK offline and outside the repository; `catalog/signing.json` contains the public half only. Do not rotate or replace the key casually. Build a new versioned bundle from the exact module ZIPs, update the local catalogue and signing configuration, then set `MODULE_REPOSITORY_SIGNING_KEY_FILE` to the private JWK path for `npm run sync`. Run `npm test` and `npm run check` locally. Verification does not require the private key. Requires Node.js 22+, zip and unzip. The owner successfully imported the independently signed index and bundle on the tested iOS build. This confirms import compatibility for that release, not official Synthetiq trust.

For Re:ANIME metadata beta diagnostics, search `runtime qa` and open the report card after attempting homepage and search. This is diagnostic information, not a playable catalogue.

For beta.3, `runtime qa search` runs one explicit search probe and opens a diagnostic card; recognized denial/interstitial responses are reported without challenge recovery.

Re:ANIME beta.4 is a temporary recovery build. It deliberately makes no provider requests after beta.3 stalled on device. The existing metadata implementation remains in source control. Native recovery is not yet device verified. Full historical regression was blocked by local checkout connectivity; recovery tests and exact release signatures were verified locally before owner-requested publication.
