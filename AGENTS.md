# Module publishing

- Publish future approved modules only to the root `repository.json` on the `main` branch. The supported import URL is https://raw.githubusercontent.com/Haimiya612/Synthetiq-Modules-2/main/repository.json.
- Do not create, restore, populate, or distribute `experimental.json` or a separate experimental catalog. Draft work must not be published through an alternative feed.
- Keep existing module IDs stable on updates and give changed package bytes a new version. Beta is a release track, not a separate feed.
- Update the canonical catalog and its source together, verify package hashes and the Player import format, and leave the feed empty and disabled until the next approved module is ready.
- Do not republish packages removed by the reset without a new user request.
