# Synthetiq Modules 2

An independent, unsigned community feed for Synthetiq Player. This is not the official publisher's catalog.

## Add in Player

Settings → Media & Sources → Add repository:

`https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/repository.json`

**Open Animation** is the first beta: three open Blender Studio films. Search for **Spring** to start. The app handles the ZIP downloads through the repository; no manual ZIP import is needed. This release's live stream endpoints passed checks; native import and playback are still being verified. Use **Check** to look for version updates. Retire the separate import diagnostic source if it is still installed.

**TVAtlas · EbS** is a beta with two live channels from the European Commission Audiovisual Service. Search for **EbS** or **EbS+**. The channels offer adaptive HLS and embedded audio. Interpretation varies by programme. [FMHY intake ledger and release evidence](docs/fmhy-ascendancy-v2.md)

## Repository layout

- `sources/`: editable module manifest and handler code.
- `assets/module-icons/`: publicly hosted module artwork; the same `presentation.iconUrl` is set in the index and ZIP manifest.
- `catalog/player-feed.json`: the community feed's configuration.
- `modules/`: immutable versioned app packages.
- `bundles/`: immutable bootstrap ZIPs containing the module packages.
- `repository.json`: generated public entry point.
- `tests/`: contract checks.

With Python 3 and Node.js 22+, run `npm run sync && npm run check && npm test`. Bump the module and bundle versions before changing any published package bytes. Use `npm run check:player` only for comparison with the **official signed** envelope, not to validate this unsigned feed. Its earlier results are retained in [the import notes](docs/player-import-validation.md).

### Film sources

The module accesses Blender Studio’s official PeerTube API. It does not include any film files. See the upstream notices for [Spring](https://studio.blender.org/projects/spring/pages/about/), [Sprite Fright](https://studio.blender.org/projects/sprite-fright/pages/about/), and [Wing It!](https://studio.blender.org/projects/wing-it/pages/licensing/).

## Experimental feed

[Import the experimental catalogue](https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/experimental/experimental/repository.json) separately in Player. Bundle 9 contains nine alpha catalogue adapters, eight with episode metadata. See [parallel FORGE batch 4](docs/fmhy-ascendancy-forge-04.md). See the [FORGE checkpoint](docs/fmhy-ascendancy-v22.md) for verified functionality, gaps and reproduction commands.

KinoGer is retired from the current experimental feed at the owner's request. Historical release packages are retained.

### Provider repairs

[REPAIR 02](docs/ascendancy-repair-02.md) restores animeTVplus after its verified domain migration, adapts Movy to current markup, and corrects explicit AnimeXin season numbering. These remain nonplayable alphas.

### Playback readiness

Run `npm run report:readiness` and `npm run check:readiness` to review the current experimental modules against the [streaming readiness criteria](docs/streaming-readiness.md). Metadata-only modules are not playback-ready.
