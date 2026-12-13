# ASCENDANCY A03.001 — compatibility audit and metadata implementation

Baseline 7098cbe8385e6d087650a86955b3ca67dcd12ed6. The FMHY anime inventory contains 58 anime entries, five upstream name overlaps and one possible duplicate, leaving 52 anime candidates (including paused Re:ANIME and previously blocked AnimeOnsen). Seven donghua entries are separate. No candidate has qualified actual native provider playback. This is a classification of available evidence, not a claim that the providers are permanently incompatible or that the owner lacks access.

## A-priority-discovery (3)

Anikura, Gotaku, 9anime.

## B-native-unknown (26)

animepahe, WeebTube, anv, bAnime, AniSnatch, AniGato, Itasha, KoToTV, Kawaii Anime, AniLight, NekoWatch, Anidap, Anistream, animeY, AniZone, Lunar, AnimeStream, animeTVplus, 2Dhive, AnimeParadise, Anify, Tsukuyomi, WatchAnimeX, AnimeDex, Pahenime, AniHQ.

## C-no-established-native-interface (16)

AniXo, Kuroko, Yenime, MKissa, HinataTV, Tatakai, Zanix, MeguAnimes, YumeZone, AnimoTVSlash, Kyren, Shonen, Aniclover, Enma, Yomi, Zenbu.

## D-blocked-or-failed-qualification (7)

Re:ANIME, AnimeOnsen, AnimeX, KOIanime, Anime Nexus, AniChan, Way2Movies Anime.

## Implemented

`src/anime/anikura-metadata.mjs`: read-only, on-demand lookup by documented MAL, AniList, TMDB or Anikura ID. Native JSON reader, exact endpoint validation, declared response-size cap, explicit missing-ID-echo state, stable episode references, duplicate-number rejection, same-provider artwork validation, ten-minute cache (16 records), at most two pending requests and same-key coalescing. No crawling, bulk polling, browser-player conversion, native streams, or fabricated audio availability. A malformed record fails closed; unsupported artwork is omitted.

The [indexed developer guide](https://anikura.club/api) describes a keyless read-only catalogue lookup with a ten-minute cache; current guide availability remains uncertain. The earlier observed MAL response omitted the optional ids map, so absent external ID echoes are explicitly not independently verified. Anikura's catalogue does not establish a native streaming or full discovery API.

## Test evidence

- Node 22.16.0: 9/9 targeted tests PASS, syntax PASS. Local exact Git IDs: source 0e8c886059daa9aa08b600eecfaf9756c1a8d36e, test 70eab1eeb5382320ca35d834d485c3024ffe09c6. Includes independent body-reader behavior, identity and duplicate validation, cache expiry and coalescing, invalid inputs, response errors, and concurrency recovery.
- Live metadata adapter: exact staged source evaluated using connector transport shim against documented id=69 lookup. HTTP 200, correct provider ID and title, episodes 1–64 unique, poster/banner present, repeat cached with one network request. No media requested. This is not a native Player device test.
- Full repository checkout, npm test/check: BLOCKED (direct GitHub DNS). Official module tester and new native device playback: NOT TESTED. There is no new playable package to import. Existing diagnostic beta.6 case 09 is prior device evidence, not a new test of Anikura.

## Release boundary

This is reusable metadata source, not a published module. No supported live Home/search/pagination contract or compatible authorized native media input verified. Do not mark the candidate playable, substitute media, or publish a partial module as complete. Existing Bundle 22, Re:ANIME beta.15 and diagnostic beta.6 remain unchanged. No Player changes or CI dispatches. A supported provider integration response and authorized test resource are needed to proceed to native playback.
