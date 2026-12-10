# Authorized anime partner V4 runtime

This is reusable implementation, not a module for any of the six websites. No undocumented provider endpoints, media extraction, signed session handling or access-control workaround are implemented. The runtime accepts a small proposed JSON contract only after a provider agrees to it (or an explicit documented API is adapted with permission). No identity allocation, real provider origin or ZIP is assigned.

## Contract

Configuration supplies an approved HTTPS catalogue URL, stable identity origin, separate API/media/caption origin allowlists, runtime caps, and optional exact non-secret media/caption header policies. The catalogue returns schemaVersion 1 and titles with stable id, title, explicit adult=false, reviewed rating, description, and episodes containing stable episode id, season, number, title and explicit sub/dub resolver URLs. The resolver response echoes titleId, episodeId, language, isLive=false, streamType, direct authorized URL, optional approved headers and verified subtitle descriptors. Only explicit approved HTTPS URLs are accepted. No language, title or episode fallback is fabricated.

The Player guide requires id=href for title cards, one-based discovery feeds, text-only fetchv2 JSON, fresh playback resolution, separate native headers and subtitles. The implementation uses bounded requests, coalesced short-lived catalogue caching and no stream caching. It does not retrieve binary media or execute remote code. Explicit adult/rating policy is intentionally conservative and does not guarantee suitability.

Run npm test. Synthetic fixtures cover identity, discovery, pagination, missing audio, source denial, body limits, redirects, malformed JSON, exact resolver identity, header separation and foreign origins. The original official HLS fixture is unchanged. No native runtime/device or real provider playback result is claimed.

## First-batch decisions

- **re-anime — BLOCKED**: Publicly indexed Re:ANIME terms describe links to third-party hosted media; no native integration grant for the exact FMHY domain established. (alternate-domain terms; current domain equivalence not assumed; https://reanime.to/terms)
- **gotaku — BLOCKED**: Third-party implementations exist but are not provider authorization. No supported native interface or rights statement identified. (public catalogue only; https://gotaku.to/)
- **anilight — BLOCKED**: Public title pages disclaim hosting and attribute content to non-affiliated third parties. No permission for independent native playback identified. (public indexed disclosure; https://anilight.live/anime/dandadan-3rd-season-qghz)
- **nekowatch — BLOCKED**: Catalogue and artwork visible. No verified developer contract for the FMHY domain; similarly named projects cannot establish identity or rights. (public catalogue only; https://nekowatch.xyz/)
- **anizone — BLOCKED**: Public episode metadata advertises audio and soft subtitles; that is not native playback permission. No sanctioned interface identified. (public indexed episode metadata only; https://anizone.to/anime/1bmfha26/2)
- **anify — BLOCKED**: Public episode catalogue visible. No verified native interface or source permission for this particular domain. (public catalogue only; https://anify.to/)

No new installable module is released. Once one provider supplies an authorized interface, implement that provider's mapping and exact live acceptance test before a new package identity is allocated.
