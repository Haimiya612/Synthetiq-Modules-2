# Anime Streaming — upstream cross-reference

Date: 2026-12-10. Scope: the existing 70-group FMHY Anime Streaming inventory; 58 anime, 7 donghua, 4 directories and one multi-site search. Four pinned catalogues were inspected. No movies, series or IPTV adapters were changed.

| Classification | Count |
| --- | ---: |
| discovery-only | 5 |
| no-match-in-reviewed-indexes | 59 |
| related-reference-only | 1 |
| upstream-name-match | 5 |

Name matches are not proof that the upstream module still connects to the current FMHY host. AniKoto is only a related reference; it is not counted as KotoPlay or Anisuge. A failed or test-only version is never treated as a stable replacement. The QA fallback module is excluded because it intentionally fails playback. General anime aggregators and anime modules outside the subsection are excluded. Prior AniPM evidence is preserved.

## Maintainer-reported evidence

### ani-pm

- Public: Maintainer reports iOS simulator playback on build 9.0.112+292, but primary-provider denial persists; the successful playback engine was not specified. Native partner interface not established.
- Testing: Earlier beta.9; alternative playback route added, limited testing and unresolved primary denial.
- [Upstream evidence](https://github.com/kas021/Synthetiq-Modules/blob/e9f53c72cf3a9365a6402c10a3964883c1f4467e/docs/releases/2026-12-03-anipm-beta10-adult-filter.md)

### anikage

- Public: Current 1.1.3 changelog reports release gate passed. Earlier 1.1.1 QA was partial and cannot certify 1.1.3. Physical-device acceptance not independently established.
- Testing: Same version as public; compare declared digest, not a separate runtime certification.
- [Upstream evidence](https://github.com/kas021/Synthetiq-Modules/blob/e9f53c72cf3a9365a6402c10a3964883c1f4467e/docs/ANIKAGE_1_1_1_QA.md)

### miruro

- Public: Public beta.7 reports sampled runtime/media checks; native phone, captions and full-episode acceptance remain unverified.
- Testing: Testing beta.11 reports standard S2 pass and sampled One Piece Sub checks; earlier cold-start failure retained, no universal or physical-device certification.
- [Upstream evidence](https://github.com/kas021/Synthetiq-Modules/blob/e9f53c72cf3a9365a6402c10a3964883c1f4467e/docs/MIRURO_4.1.0_QA.md)

### kickassanime

- Public: 4.2.0 maintainer reports house tester 32/32, natural-query 24/24, season-qualified 8/8, S2 quick and sampled Flutter/media pass; unavailable titles remain.
- Testing: Same version as public; compare declared digest.
- [Upstream evidence](https://github.com/kas021/Synthetiq-Modules/blob/e9f53c72cf3a9365a6402c10a3964883c1f4467e/docs/KICKASSANIME_4_2_0_RELEASE.md)

### justanime

- Public: 1.0.2 release reports improved search and altered playback selection; upstream notes a former server certificate failure. No independent full-playback test.
- Testing: 1.0.1 predates public search/playback changes; not interchangeable with 1.0.2.
- [Upstream evidence](https://github.com/kas021/Synthetiq-Modules/blob/e9f53c72cf3a9365a6402c10a3964883c1f4467e/docs/releases/2026-12-04-onepace-aniworld-justanime.md)

### kotoplay

- Public: AniKoto is a related historical provider reference only. Maintainer reports sampled media/runtime pass but formal S2 quick FAIL and native phone acceptance pending.
- Testing: Same reported version as public; relationship to KotoPlay/Anisuge not established.
- [Upstream evidence](https://github.com/kas021/Synthetiq-Modules/blob/e9f53c72cf3a9365a6402c10a3964883c1f4467e/docs/ANIKOTO_5_0_6_BETA3_RELEASE.md)


The full machine-readable review is in `catalog/anime-upstream-review.json` and every provider has its own `upstreamReview` in the inventory and experimental JSON. Package references are segregated from installable modules; do not mirror binaries, copy upstream signatures, reuse identities, or advertise independent playback from this data. The optional CI checks the public archive bytes and static contract only, without executing module code or contacting media providers. A successful static result does not establish source authorization or native playback.

## Independent archive inspection

[CI run 48516744108](https://github.com/Haimiya612/Synthetiq-Modules-2/actions/runs/48516744108) passed 35/35 repository tests, index consistency, and all 10 unique archive SHA-256 and official static contract checks. All inspected archives declared V4 and exposed the four required video handlers. No module runtime was executed; no provider media was requested. All native playback remains UNVERIFIED. The evidence is stored per exact digest in the review and the experimental index.

AniKoto 5.0.6-beta.3 has distinct public and testing SHA-256 values. Both archives passed static inspection individually; the same version string does not make them interchangeable. Do not copy, merge or replace either archive.
