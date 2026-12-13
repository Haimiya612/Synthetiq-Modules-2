# Bridge control device acceptance

Update the existing Player Format Diagnostic through the root repository feed. Version 0.1.0-beta.3 fixes the beta.2 owner-reported pre-play failure: HTTP 200, 1240 reported bytes, text/plain, JSON Unexpected EOF in extractStreamUrl, zero native startup attempts. Actual response text and native bridge cause were not captured.

The original HLS and DASH controls are unchanged. Retest:

- 03 - Bridge fMP4 HLS
- 04 - Bridge direct MP4

Both are the same six-second original synthetic control published in examples/bridge-control-v1 at revision 74bf9379052749628250abcfca1a5097d1c93303. The expected visual is color blocks, with a brief 440 Hz tone followed by silence and one English test caption. Select SUB (the only registered fixture rendition; this is a label, not spoken Japanese). Enable English captions if available. Start, seek to 3 seconds, verify video, initial tone and caption, and let it finish. Reopen and compare each format separately. No fallback hides format failure. Report the exact device error if either case fails.

For this fixed fixture only, beta.3 returns the pinned URLs directly and makes no module HTTP requests during extractStreamUrl. The builder checks the seven original fixture Git identities instead of requiring a live manifest parse at playback. The generic provider bridge remains unchanged. This tests the delivery format, not a dynamic provider resolver. Public binary playback remains unverified. Neither the app nor Re:ANIME's module package is modified. No FlixCloud media is resolved.

Local reproduction: node --test tests/diagnostic-bridge-control.test.mjs; node scripts/build-bridge-diagnostic.mjs /path/to/new.zip. Four targeted Node test groups passed, including simulated empty response and failing JSON parser. Local syntax, ZIP integrity and exact diagnostic bytes passed. Original fixture bytes were independently checked through the repository connector. Full local build with all fixture files and full npm regression were not run because checkout DNS is blocked. Physical device acceptance pending.
