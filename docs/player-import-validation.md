# Player repository import — reference repository-import-52

Target: Synthetiq Player 9.0.112+292, iOS. Stage: index validation, FormatException. No completed saves confirmed; rollback not established.

## Observed evidence
- GitHub repository visibility: public.
- Development index JSON parsed successfully; 0 entries.
- The current official Player index (kas021/Synthetiq-Modules) has 45 entries and a signed release envelope with P-256 public JWK, signature, publishedAtMs, signed bundle, default-module declaration/signature and signed package descriptors. The local development index lacks those fields.
- Local diagnostic gaps: publishedAtMs, publicKeyJwk.public-P256, signature, bundle, defaultModules, defaultModulesSignature, modules.nonempty.
- Official snapshot diagnostic gaps: none (shape only; signatures not verified). Default modules are a content-type-to-module-ID object, not an array.
- The exact native parser exception is not available; the report alone does not identify which field was rejected. The official shape is a reference, not proof every field is mandatory for every independently published repository.

## Required maintainer confirmation
1. Does this exact iOS build accept independent signed repositories or only an approved publisher trust root?
2. What is the canonical serialization and signature encoding for repository, bundle, module and default-module objects?
3. What is the minimal accepted bootstrap bundle and catalogue layout, and which URL form is supported?
4. What is the approved independent publisher onboarding, key handling, and registry identity process?

Do not copy official signatures, embed fake keys, suppress verification, or assume a self-generated certificate is trusted. Keep signing keys outside the repository. Do not publish a nonempty production index until rights, identity, native installation and playback are proven. No production index changes made by this diagnosis.

## Development checks
`npm test`: existing catalog tests plus preflight shape tests. `npm run check:player`: nonzero exit for observed structural gaps; SHAPE_ONLY is not an import PASS. This tool does not verify ECDSA signatures, canonical bytes, artifact SHA, native parser or publisher trust.

References: https://www.synthetiq.uk/modules/ and https://github.com/kas021/Synthetiq-Modules and https://github.com/kas021/synthetiq-module-tester (ZIP-only static checks).
