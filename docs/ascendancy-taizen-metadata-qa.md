# Taizen metadata QA (offline only)

FMHY row 26 [MeguAnimes](https://meguanime.com/about) credits Taizen as an upstream metadata source. This test harness models that separate provider’s [documented API](https://taizen.moe/api-docs) and [field types](https://taizen.moe/api-docs/types) with fabricated input. See [Taizen terms](https://taizen.moe/terms) for allowed uses, visible linked attribution, rate limits and third-party rights. It is not a MeguAnimes API, a new FMHY provider, or a video resolver.

The preview normalizes one canonical AniList ID and one bounded sample of regular episode metadata. It fails on an identity mismatch, GraphQL partial errors, ambiguous episodes, and a response that exceeds the limit. The standalone preview displays a linked Taizen footer and escapes all shown data. No external API requests, credentials, artwork, module ZIP, or Player integration are present.

`node --test tests/taizen-metadata-qa.test.mjs`

**Player adapter is blocked:** first confirm linked attribution is visible at the bottom of every affected Player view and that the use and rate policy fit. The sample does not prove pagination coverage, series/season identity beyond its title ID, subtitle/dub availability, native playback, or a rights-cleared test episode. Do not feed real Taizen content into Player until those applicable requirements are verified.

The current official Player guide documents no linked footer field for every video data view. This is a real compatibility blocker, not approval to hide the credit in a description.

## Live public metadata smoke — 2026-12-20

One request to the documented GraphQL endpoint used `TAIZEN_TITLE_QUERY` for the provider's example AniList ID `21`. HTTP 200; the exact ID matched, 25 distinct regular episode records passed normalization, and the standalone QA output included the linked footer. The raw payload was not retained or committed. No media or Player view was tested, and the Player attribution gate is still open.

## Player attribution decision

The [documented Player handler schema](https://www.synthetiq.uk/modules/#indexjs-and-handler-contract) does not identify a screen-wide linked footer field for video Home, Search, Details, or Episodes. The card href is the item's stable reference, not a way to make an attribution link. The [iOS version history](https://apps.apple.com/us/app/synthetiq-player/id6757483803) did not establish a footer either; that cannot prove no other capability exists. Do not use cards, descriptions, labels, or a README as a substitute for [Taizen's required credit](https://taizen.moe/terms).

To unblock without guessing, demonstrate a documented tappable bottom credit on every affected view of the target Player build using synthetic data, or obtain written permission from Taizen for the exact existing placement and intended use. No outreach was sent.

## Two-page identity QA

The bounded offline extension requests two aliases of the documented regular episode list in one exact-title operation, 25 records per page. It rejects duplicates across pages and a nonempty second page after a short first page. Two full pages are not treated as proof of completeness. The local preview keeps one linked footer. This implementation supplies neither a Player footer nor a native stream.
