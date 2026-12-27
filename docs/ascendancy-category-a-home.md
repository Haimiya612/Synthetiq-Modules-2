# ASCENDANCY A03.002 — Category A shared Home

Baseline 9c2b69174533233b664312eb871936e4b8f1d08d. The owner requested Anikura, Gotaku and 9anime first, with Re:ANIME-style live Home and native playback. No provider-specific native media interface or permitted playback fixture has been supplied or verified. Public pages and Dot observations establish discovery behavior, not supported integration interfaces.

## Shared implementation

`src/anime/shared-home.mjs` exposes `createAnimeDiscovery` with provider-supplied `loadHome`, `loadFeed`, `loadSearch` and explicit feed IDs. Home supports one provider-supplied hero (up to 8 cards), distinct poster previews (up to 8 cards each) and a final All Anime grid (up to 24 cards). The layout budgets 12 sections and 84 cards. Round-robin allocation balances the rows. The controller coalesces matching requests and refreshes a successful snapshot after 30 seconds. It caps the feed cache at 16 pages and the request queue at two pages. It rejects partial overlap with fresh cached pages in the same feed and empty nonterminal pages. Each provider adapter owns its approved transport, origin validation, overall request budget and page semantics, including long-session consistency beyond the bounded cache.

## Anikura

Read-only documented catalogue lookup implemented in A03.001; browser library expansion from 40 to 120 and independent search reported by Dot. No supported discovery feed or native playback interface supplied.

Metadata adapter remains usable; library Home requires approved live discovery and paging contract.

## Gotaku

First-party public Home currently displays featured, latest updates, seasonal and top trending. Dot reported independent search and two distinct pages of 14 release entries.

Home layout can mirror observed sections, but actual discovery and native playback contracts remain unverified.

## 9anime

Queued domain shows series archive and filters; Dot reported distinct second-page title links. Exact provider-family identity and native playback contract remain unverified.

Use only provider-defined release and catalogue sections; do not invent featured/trending rankings.

## Evidence

Local Node 22.16.0, 9/9 targeted fixture test groups PASS; node --check PASS. Source and test blobs match locally computed Git IDs. Fixtures are synthetic catalogue shapes and reported page sizes (14/20/40); they are not actual provider API responses or native playback tests. Direct GitHub checkout was retried and blocked by DNS; full npm test/check and official tester not run. No new package, no new media decoding or device acceptance. V7 remains unchanged. Prior diagnostic results do not prove these providers work. Source changes and audit only, no release modifications, no CI.

## Next gate

Category A is not complete. For each provider, supply a supported Home/search/feed contract and exact episode/language native delivery contract plus authorized test asset. Keep the existing 52-entry audit intact and do not move on to B by claiming A passed. The owner has reported provider access; absence of a contract in this session is not a judgment about that access.
