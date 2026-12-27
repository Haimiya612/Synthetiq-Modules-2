# Module publishing

- Publish future approved modules only to the root `repository.json` on the `main` branch. The supported import URL is https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/repository.json.
- Do not create, restore, populate, or distribute `experimental.json` or a separate experimental catalog. Draft work must not be published through an alternative feed.
- Keep existing module IDs stable on updates and give changed package bytes a new version. Beta is a release track, not a separate feed.
- Update the canonical catalog and its source together, verify package hashes and the Player import format, and leave the feed empty and disabled until the next approved module is ready.
- Do not republish packages removed by the reset without a new user request.

## All video modules — discovery and acceptance

- Every new on-demand video module must use the V4 discovery contract with `config.capabilities.discovery_v1: true`, `discoveryHome()` and `discoveryFeed(feedId, page)`. Return real, current provider-backed content, stable references, cover artwork, and truthful sections and pagination. Never manufacture availability, trending ranks or categories.
- Implement the full search, details, episodes and native stream handler chain. Use authorized media and supported formats; verify exact episode, audio and subtitles. Reserve `live_discovery_v1` and `liveHome()` for genuine live channels or events, not on-demand catalogues.
- Preserve confirmed upstream duplicate exclusions. Unconfirmed overlap is informational only.

## Local-only verification — no CI budget

- Do not dispatch, rerun, enable, or add GitHub Actions workflows or use paid remote CI. Inspect the current branch for automatic workflow triggers before any remote write; stop if a write would trigger a workflow. This restriction applies until the owner explicitly lifts it.
- Reconcile the current main revision before editing. Run local syntax checks, `npm test`, `npm run check`, ZIP integrity and checksum checks, and module-specific contract/runtime tests before committing. For video modules, independently decode representative permitted media with FFmpeg (startup, seek, later playback or EOF as applicable), validate discovery and pagination, and test negative/error cases. Check package and index consistency against the exact release bytes.
- Run the pinned official module tester locally when available. Clearly separate static/fixture verification, real-provider decode, actual Player import, native playback, and physical-device verification. Unavailable stages are NOT TESTED or BLOCKED, never PASS. Do not publish a module as fully working when required functionality remains unverified.
- If direct git access is unavailable, fetch the exact revision through the repository connector and verify local test inputs against their Git blob hashes. If a necessary local test cannot run, report the blocker rather than silently using CI or committing unvalidated code.

## Verified iOS playback baseline

- Preserve the accepted independent publisher key and signed catalogue format for future releases. The empty disabled catalogue is intentional until a new approved release; signing configuration retains the last published Bundle 23 baseline. The December 27 cleanup retains only the beta.6 diagnostic ZIP for local QA. Older signed bundles and removed modules remain in Git history. Do not republish the diagnostic without owner approval. Increment the bundle version for future publications. The owner confirmed successful import of bundle 1 on Player 9.0.112+292 / iOS 27.0.
- The diagnostic HLS route passed device acceptance; the direct DASH route failed native initialization with OSStatus -12847. Prefer verified HLS for iOS, test direct MP4 separately, and do not claim native DASH support without new evidence. For DASH-only providers, use only permitted compatible media delivery or supported app integration. Keep diagnostic results separate from provider playback verification.
