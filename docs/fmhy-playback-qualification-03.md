# FMHY provider intake — playback qualification, 2026-12-09

Source inventory: https://fmhy.net/video (Firecrawl HTTP 200). Reviewed representative major entertainment services; not a full inventory conversion.

| Provider | Finding | Evidence |
| --- | --- | --- |
| Crunchyroll | Anime; no supported independent native playback route established | https://www.crunchyroll.com/tos |
| Tubi | Mainstream films/TV/anime; provider's own video player | https://tubitv.com/static/terms |
| Plex | On-demand catalogue is subject to content licences; personal media server client integration is a separate route | https://www.plex.tv/about/privacy-legal/plex-terms-of-service/ |
| YouTube official distribution channels | Approved embedded player/API route, not a direct HLS/MP4 module | https://developers.google.com/youtube/terms/developer-policies |
| Viki | Requested terms URL returned 404; integration not qualified | https://www.viki.com/terms_of_use |
| Jellyfin | Documented third-party clients; requires an authorized personal server and a client configuration/authentication contract | https://jellyfin.org/docs/general/clients/ |

Player authoring guide: https://www.synthetiq.uk/modules/ . Direct-media module contract is not an embedded web player. Do not register a provider as a playable module without a supported, authorized route.

## Actual verification

`python3 scripts/verify-published-feed.py` independently reads the public feed, validates ZIP entry names/CRC/size, module identity, version, icons and package/bundle checksums and compares each bundled module byte-for-byte against its individual download. Verified against bundle 1, plus negative cases for bad SHA-256 and module identity. Does not verify native playback, signing, or licensing. No new modules published and no production index changes.
