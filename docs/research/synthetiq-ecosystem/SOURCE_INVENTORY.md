# Source inventory

The [machine-readable index](SOURCE_INVENTORY.json) groups observations by source URL. Each observation refers to a zero-based record in a digest-pinned track file. The track record supplies the source type, version or exact commit, retrieval date, original investigation status, SHA-256 where available, license observation and findings. Keep old observations when a later version differs.

| Track | Evidence ledger |
| --- | --- |
| Official pages, Markdown, site source and linked package members | [Documentation](sources-documentation.json) |
| Contract, schema examples, static tester and all Prompt Builder variants | [Contracts](sources-contract.json) |
| Fetch bridge, installed diagnostic evidence, discovery and pagination | [Runtime](sources-runtime.json) |
| Source-backed playback, subtitles, original assets and checks | [Playback](sources-playback.json) |
| Official and community repository refs, exact trees, public indexes and manifests | [Repositories](sources-repository.json) |
| Owned branch refs, implementation files, artifact digests and tests | [Projects](sources-project.json) |

The index normalizes dispositions to `DISCOVERED`, `RETRIEVED`, `REVIEWED`, `ANALYZED`, `VERIFIED`, `BLOCKED` or `OUT_OF_SCOPE`. A resource can have several observations and statuses. Verification of a receipt or public artifact applies to that item. Native acceptance remains tied to the exact app, package and environment described in the receipt.
