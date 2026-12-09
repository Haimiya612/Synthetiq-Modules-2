# Streaming readiness — official reference alignment

Reference: [official module quality checklist](https://github.com/kas021/Synthetiq-Modules/blob/e9f53c72cf3a9365a6402c10a3964883c1f4467e/docs/MODULE_QUALITY_CHECKLIST.md).

This community adaptation is intentionally independent. The official feed is binary-only and signed; its private source and native test harness are not available here. Do not copy signatures or represent the community feed as official.

The target is live provider data, genuine permitted native media, accurate episode or movie entries, real quality labels, available audio and captions, artwork, bounded payloads and recoverable errors. Catalogue cards, a URL string, or a media header alone do not prove playback.

Run `npm run report:readiness` for current status and `npm run check:readiness` as a strict readiness gate. The gate checks exact package SHA-256, version-bound evidence, required capability checks, three distinct decoded and native-played samples including a fresh title and an owner-reported title, and the older/current app runtime checks. Evidence references must be independently reviewed. A passing result means REVIEW READY, not a certification; actual authorized media decoding, runtime QA and signed official distribution are outside this offline tool. Do not store stream URLs, credentials or tokens in evidence.

Bundle 8 baseline: nine modules, seven with sampled public episode metadata, zero verified native playback. No provider or media package changed in this checkpoint. KinoGer is retired. The strict gate is expected to fail until the missing functionality and genuine runtime evidence exist.

Existing `scripts/native-media-contract.mjs` remains the byte-format diagnostic. New response-shape inspection is offline and cannot resolve a stream. For future release QA, retain immutable packages, verify the published bytes and run real app playback on the exact candidate before promotion.
