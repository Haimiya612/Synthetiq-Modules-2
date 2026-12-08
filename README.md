# Synthetiq Modules 2

An unofficial, independent workspace for developing new module contributions for Synthetiq. It starts with zero modules. It is not a fork or a mirror of the official catalog.

This starter mirrors the Kinetiq Modules video ZIP plus schema-version-1 catalog pattern. It does not import automatic upstream feeds or copy any existing modules, secrets, signing material, or repository histories.

## Add your first module

1. Package an approved video module as a versioned ZIP in `modules/`. Use the intended runtime's accepted ZIP layout and test the ZIP before registration (for example, `unzip -t modules/Your-Module-0.1.0.zip`).
2. Add an entry to `catalog/local-modules.json` using [the example](examples/catalog-entry.json). Choose new stable IDs; coordinate with upstream before using an official identity. The example is not an installable module.
3. With Node.js 22+, run `npm test && npm run sync && npm run check`. The generator reads local ZIPs, derives the in-repo download URL and SHA-256 from the exact stored bytes, and writes `repository.json`. It does not fetch or execute packages.
4. Commit the ZIP, local entry, and generated `repository.json` together. For an update, keep the same identities, bump the version, and add a new versioned ZIP; do not silently replace an already published ZIP.
5. For Synthetiq, test installation and updates with the target app and confirm its contributor/signing process with the maintainer. A passing catalog check does not imply runtime compatibility.

## Access and publishing

The public catalog is at [repository.json](https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/repository.json). It starts empty. Before adding a module, review package rights, test it in the target app, and coordinate any official signing with the maintainer. Never commit tokens, private keys or credentials.

The official Synthetiq catalog uses signatures. This starter is deliberately unsigned and does not use or imitate that publisher's signing identity. No compatibility claim is made for Synthetiq's official update channel.
