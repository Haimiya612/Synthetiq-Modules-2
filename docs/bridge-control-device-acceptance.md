# Bridge control device acceptance

Update the existing Player Format Diagnostic through the root repository feed. Version 0.1.0-beta.2 retains the original demonstration HLS and DASH controls and adds:

- 03 - Bridge fMP4 HLS
- 04 - Bridge direct MP4

Both are the same six-second original synthetic control published in examples/bridge-control-v1 at revision 74bf9379052749628250abcfca1a5097d1c93303. The expected visual is color blocks, with a brief 440 Hz tone followed by silence and one English test caption. Select SUB (the only registered fixture rendition; this is a label, not spoken Japanese). Enable English captions if available. Start, seek to 3 seconds, verify video, initial tone and caption, and let it finish. Reopen and compare each format separately. No fallback hides format failure. Report the exact device error if either case fails.

The module embeds the existing V4 prepared-asset route and bridge. It checks the pinned manifest checksum declarations and exact HLS playlist text, not the public binary response bytes. The MP4 case is intentionally a device-format probe. GitHub raw hosts only the tiny QA asset; this is not a production media origin. Neither the app nor Re:ANIME’s module package is modified. No FlixCloud media is resolved.

Local reproduction: node --test tests/diagnostic-bridge-control.test.mjs; node scripts/build-bridge-diagnostic.mjs /path/to/new.zip. The four targeted Node test groups passed; package syntax and ZIP integrity passed. Full npm regression remains blocked by direct checkout DNS.
