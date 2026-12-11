# Synthetiq Modules 2

The main catalogue currently contains Player Format Diagnostic, a beta for device testing with public demonstration media. It is not AnimeOnsen. Native playback acceptance is pending. This is the only supported import URL:

https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/repository.json

## Publish a module

Publish approved, versioned packages under `modules/` on `main`. Update `catalog/local-modules.json` and regenerate the root `repository.json`. Run `npm test` and `npm run check` (Node.js 22+), and verify the actual Player import format and public package checksums before enabling the feed. Keep prior package versions immutable.

Do not publish to `experimental.json` or to an experimental branch or feed. A beta can still be published through the main catalog with its correct release track.

## Independent publisher signing

The main index includes a signed bundle of the exact published module ZIPs. Keep the private P-256 JWK offline and outside the repository; `catalog/signing.json` contains the public half only. Do not rotate or replace the key casually. Build a new versioned bundle from the exact module ZIPs, update the local catalogue and signing configuration, then set `MODULE_REPOSITORY_SIGNING_KEY_FILE` to the private JWK path for `npm run sync`. Run `npm test` and `npm run check` locally. Verification does not require the private key. Requires Node.js 22+ and unzip. Native acceptance of the independent publisher key remains pending; do not claim official Synthetiq trust.
