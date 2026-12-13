# JSON MIME comparative diagnostic — beta.5

The owner reported both beta.4 dynamic tests failed before playback: BRIDGE_QA_NATIVE_JSON_FAILED and BRIDGE_QA_TEXT_EMPTY. HTTP 200, 1240 observed bytes, text/plain, zero startup attempts. Both beta.3 direct formats were owner-confirmed working.

The same pinned original manifest returns application/json over jsDelivr and text/plain over GitHub Raw, verified externally. Beta.5 keeps cases 01–06 and adds 07 and 08, with the same independent body readers, same identity/lock validation and identical original HLS output. No fallback. Different origin and headers mean this is a comparative test, not a pure controlled MIME experiment. No claim that MIME is the confirmed cause. Test both new cases and report the exact error code.

Local Node 22 tests: 9/9 passed on the exact runtime and test blobs and exact original fixture manifest, with a minimal local assembly shim and simulated fetchv2. Full checkout and build/regression remain blocked by container DNS. Local cryptographic signatures independently verified against original pinned key. No Player changes, no Re:ANIME package changes, no CI, no FlixCloud input.
