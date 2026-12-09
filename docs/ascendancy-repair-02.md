# ASCENDANCY REPAIR 02 — live provider regressions

Baseline 38220b18dd7f44566a77b8f5978788b19990a1f9. Three existing modules upgraded. Production unchanged; KinoGer remains retired.

| Module | Repair | Live HTML adapter checks |
| --- | --- | --- |
| animeTVplus | Verified xyz-to-com migration; new home and public query search; artwork and title JSON-LD, legacy title-reference translation | 8 home entries; 28 Naruto results; Attack on Titan artwork and provider-reported episode count 25 |
| Movy | 1.5 MiB bounded HTML limit, absolute and legacy relative title links, restricted current poster URL shape, discovery, visible season episode records | 8 home entries with artwork references; 1 sampled title search match; Signal title and 16 season 1 records |
| AnimeXin | Preserve explicit season from title or episode label | 4 season 7 records, no longer season 1 |

All three isolated source checks and additional Movy link/artwork fixture passed; updated packages were checked against exact committed source, ZIP CRC and SHA-256. Full Node suite and native app import are NOT TESTED. Artwork references are parsed, not native image rendering proof. AnimeTVplus only exposes a reported episode count through the qualified public detail interface. Movy only lists the rendered season, not all seasons, and still searches the current browse excerpts. All newly returned episodes are metadata-only; no permitted full-title native media interface established. Observed Movy video markup was trailer-related. No stream URLs, access bypass or player extraction were added. Zero experimental modules are playback verified.

All six other module ZIPs unchanged. Bundle SHA-256: 1906c113a50dc61a8c928d367148b8c1e0412440776734ca6ac62a6843991e76
