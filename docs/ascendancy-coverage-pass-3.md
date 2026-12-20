# ASCENDANCY pass 3 — upstream overlap and candidate audit

Checked 2026-12-20. Discovery remained within the FMHY Anime Streaming matrix. The directory contributes 59 anime rows, seven separately tagged Donghua rows and six resource rows. This pass compared **all 59 anime rows** against two pinned upstream catalogs and reviewed **32 selected rows** for published integration evidence; some prior same-day evidence was reused. No provider playback, permissions testing with a private account, or protected requests were performed.

## Coverage before authoring

- [Modules 1, Bundle 184](https://github.com/kas021/Synthetiq-Modules/blob/c619a75c3d23503ddfcd609334141612695508dd/repository.json) has five name matches: Miruro, Ani.pm, JustAnime, KickAssAnime and Anikage. AniVault is listed alongside Miruro but is not assumed to be the same operator or package. KoToTV and AniKoto are a near-name pair, not a match.
- [Shionami](https://github.com/kas021/Shionami-Modules-Public/blob/99c6382d8d7d4b28d07f71981b0aa56986a85cb7/README.md) has two same-provider [connection profiles](https://github.com/kas021/Shionami-Modules-Public/blob/99c6382d8d7d4b28d07f71981b0aa56986a85cb7/registry/updates.json): KickAssAnime and Anikage. These do not add two distinct duplicates and are not Player packages.
- Re:ANIME is already in Bundle 23, discovery-only. A bundled source never grants media rights.
- The [coverage snapshot](../catalog/ascendancy-upstream-coverage.json) stores exact versions and revisions. The queue's `scoutOrder` gives priority to uncovered aliases and unrepresented providers, not restricted/web-only rows or owner holds. None of its labels authorizes a request.

## Targeted evidence

**No native playback candidate**. Consumer UI/catalogue evidence is not an external-use grant. “Not retrieved” below is not an outage report.

| FMHY row | Evidence and consequence |
| --- | --- |
| 6 animepahe | [Operator site](https://animepahe.pw/) not retrieved in this pass; prior catalogue evidence retained. |
| 7 Aniyan / Anisuge | [Aniyan Help](https://aniyan.to/help) describes consumer servers; [Anisuge domain list](https://animesuge.bid/) confirms its own site, not common operation with Aniyan. |
| 11 MKissa / All Manga | [MKissa terms](https://mkissa.to/abouts/teoservice) bar unapproved scraping and disclaim licensed streaming. [All Manga](https://allmanga.to/) was not independently verified; do not extend MKissa terms to it. |
| 14 AniLight | [Terms](https://anilight.live/terms) describe third-party media links, not a reusable external interface. |
| 16 Anidap | [About](https://anidap.lol/about) and [terms](https://anidap.lol/terms) describe own service and restrictions, not a partner API. |
| 18 Anistream | [Terms](https://anistream.one/terms) restrict scraping and stream redistribution; [changelog](https://anistream.one/changelog) describes its own app's embed intake. Ordinary external route D. |
| 19 WeebTube / JJBA.lol | [WeebTube](https://weebtube.cc/) and [JJBA.lol](https://jjba.lol/) did not yield current first-party documentation; historical evidence retained. |
| 23 Zanix | [Indexed Home](https://zanix.tr/home) shows catalogue and names independent media hosts. [Rules](https://zanix.tr/rules) do not grant an external interface. |
| 25 anv | [Home](https://anv.to/) shows browse, schedule and episodes, not an external-access contract. |
| 26 MeguAnimes | [About](https://meguanime.com/about) credits Taizen for upstream metadata. [Taizen API](https://taizen.moe/api-docs) and [terms](https://taizen.moe/terms) describe external catalogue uses with visible linked attribution and rate limits. This is a separate metadata contract, not MeguAnimes playback or third-party artwork rights. |
| 27 animeY | [Help](https://animey.to/help) describes browser controls. [DMCA](https://animey.to/dmca) is not a licence to reuse streams. |
| 28 AniZone | [Operator site](https://anizone.to/) supplies historical catalogue evidence only; no new attributable developer docs. |
| 29 HinataTV | [DMCA](https://hinatatv.site/dmca) attributes episodes externally and credits a separate, licensed ID crosswalk. IDs are not playback access. |
| 30 Aniraku | [OpenAPI](https://github.com/Aniraku/Aniraku-Backend/blob/main/docs/openapi.yaml) documents its clients' media support; [backend terms](https://github.com/Aniraku/Aniraku-Backend/blob/main/TERMS.md) scope its API and third-party rights. No cleared external native fixture. |
| 31 bAnime | [Historical catalogue](https://banime.top/) only; no new first-party documentation. |
| 33 AniSnatch | [Operator domain portal](https://anisnatch.site/) verifies .cz and advertises consumer features; no supported external route documented. |
| 34 AnimeStream | [Terms](https://anime.uniquestream.net/terms/) limit ordinary use and restrict scraping/private APIs. Ordinary external route D. |
| 35 AniGato | [Public site](https://anigato.lol/) yielded title-level evidence only; no developer contract. |
| 40 Itasha | [Site](https://itasha.live/) historical consumer search and SUB/DUB evidence only. |
| 42 animeTVplus / AniHost | [Operator site](https://animetvplus.xyz/) labels AniHost a sister site; its [licensing page](https://animetvplus.xyz/licensing) describes its own browser player. No verified external grant or exact same API. |
| 43 2Dhive | [Indexed episode listing](https://2dhive.com/anime?anime=49233) establishes consumer catalogue only. |
| 45 AnimeParadise | [First-party site](https://www.animeparadise.moe/) remains unverified for external integration. Independent SDK claims are not authorization. |
| 46 Anify | [Current site](https://anify.to/) shows episodes. The [legacy project](https://github.com/Eltik/Anify) names a different domain, not proof of API continuity. |
| 49 WatchAnimeX | [Operator status](https://status.watchanimez.me/) names separate internal catalogue and playback components but no public developer contract. |
| 53 Tatakai | [Extensions](https://github.com/Snozxyx/Tatakai#extensions) are inputs to its own app; neither project code licence nor private development API grants an external native route. |
| 56 Enma | [Home](https://www.enma.lol/home) and [schedule](https://www.enma.lol/schedule) are consumer discovery; content is attributed to third parties. |
| 57 Pahenime | [Site](https://pahenime.com/) has catalogue navigation only in the current capture; no partner docs. |
| 59 Yomi / sakusaku | [Yomi](https://yomi.to/) describes its browser setup. [Sakusaku terms](https://sakusaku.to/en/terms) describe third-party delivery; [German schedule](https://sakusaku.to/de/schedule) shows UI localisation, not German audio. |
| 60 AniHQ | [Episode labels](https://anihq.cc/) and [DMCA page](https://anihq.cc/dmca/) establish consumer listings and takedown policy, not external use. |
| 61 KoToTV | [Terms](https://kototv.to/terms) restrict ordinary viewing and mirroring, irrespective of the unconfirmed AniKoto similarity. Ordinary external route D. |
| 62 Zenbu | [Terms](https://zen-bu.cc/tos) disclose catalog metadata and third-party indexes, not a downstream playback licence. |
| 63 Kawaii Anime | [Site](https://kawaiianime.cc/) not retrieved; historical catalogue evidence only. |
