# New anime provider development

The active scope is new standalone sources in the FMHY Anime Streaming subsection, excluding providers already present in Modules 1. Baseline: [Modules 1 pinned catalogue](https://github.com/kas021/Synthetiq-Modules/blob/e9f53c72cf3a9365a6402c10a3964883c1f4467e/repository.json), checked 2026-12-10. The live FMHY subsection was checked again and the same 70 named groups are retained. The five matched providers are AniPM, Miruro, AniKage, KickAssAnime and JustAnime; their earlier QA remains historical. KotoPlay/Anisuge is eligible for development; the possible AniKoto overlap is informational, not a blocking decision. Directories and search indexes are not installable video sources.

59 unmatched streaming candidates remain (52 anime and seven donghua), plus KotoPlay/Anisuge as an eligible related-reference candidate. A missing name match is not proof of distinct playback backends, ownership, or media rights.

## First qualification batch

- **KotoPlay/Anisuge**: Eligible for independent assessment; public catalogue visible, website states third-party hosting. No native playback verification.

- **Re:ANIME**: Public catalogue responded HTTP 200; About section exists, but no supported native integration interface identified on inspected page.
- **Gotaku**: Public catalogue responded HTTP 200; no documented native interface or rights statement identified on inspected page.
- **AniLight**: Public discovery page responded HTTP 200; no documented native interface or rights statement identified on inspected page.
- **NekoWatch**: Public catalogue responded HTTP 200; artwork and title metadata visible; native interface and rights not established.
- **AniZone**: Public page responded HTTP 200; no supported native integration or rights statement identified on inspected page.
- **Anify**: Public episode catalogue responded HTTP 200; similarly named open-source projects are not evidence of this site's identity, media rights or API permission.

The first batch is an investigation priority, not an assertion of playback, source permission or final release. The other unmatched candidates remain in the backlog, with specific holds for explicit-content review, sample data and membership access. No provider media was requested in this pass. No upstream module binaries or identities are copied. Existing published packages are preserved.
