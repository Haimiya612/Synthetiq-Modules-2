# Synthetiq Modules 2

The main catalogue lists Re:ANIME · Discovery Beta (0.1.0-beta.15) for browsing and episode metadata only. Native playback is not available. The Player Format Diagnostic is no longer listed. Use this import URL:

https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/repository.json

## Publish a module

Publish approved, versioned packages under `modules/` on `main`. Update `catalog/local-modules.json` and regenerate the root `repository.json`. Run `npm test` and `npm run check` (Node.js 22+), and verify the actual Player import format and public package checksums before enabling the feed. Keep prior package versions immutable.

Do not publish to `experimental.json` or to an experimental branch or feed. A beta can still be published through the main catalog with its correct release track.

## Independent publisher signing

The main index and bundle use independent publisher signatures. Bundle 23 rotates the publisher key and contains only the Re:ANIME package. Clients that pin the previous publisher key may require approval or a fresh import of the same URL. Historical bundles and package ZIPs remain unchanged. Increment the bundle version for future releases. Keep the private P-256 JWK offline and outside the repository; `catalog/signing.json` contains only the public key. Set `MODULE_REPOSITORY_SIGNING_KEY_FILE` to the private JWK path for `npm run sync`, then run `npm test` and `npm run check`. Verification does not require the private key. Requires Node.js 22+, zip and unzip. Independent signing does not imply official Synthetiq trust.

For Re:ANIME metadata beta diagnostics, search `runtime qa` and open the report card after attempting homepage and search. This is diagnostic information, not a playable catalogue.

For beta.3, `runtime qa search` runs one explicit search probe and opens a diagnostic card; recognized denial/interstitial responses are reported without challenge recovery.

Re:ANIME beta.4 is a temporary recovery build. It deliberately makes no provider requests after beta.3 stalled on device. The existing metadata implementation remains in source control. Native recovery is not yet device verified. Full historical regression was blocked by local checkout connectivity; recovery tests and exact release signatures were verified locally before owner-requested publication.
