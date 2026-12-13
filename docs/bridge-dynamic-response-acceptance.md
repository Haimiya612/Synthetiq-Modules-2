# Dynamic response-body diagnostic — beta.4

The owner reported both beta.3 direct bridge controls working in Synthetiq Player. This update preserves those controls and the previous HLS/DASH baseline. Test cases 05 and 06 use exactly the same pinned original HLS asset as case 03. The only difference is how the remote manifest is read. The JSON route calls response.json() once. The text route calls response.text() once and JSON.parse once. Neither switches parser or falls back to the static media result. Both enforce the exact fixture identity and expected checksum declarations; neither downloads binary media for integrity checking at play time.

Error codes distinguish transport, native JSON failure, text read failure, empty or non-string text, text parse failure and schema/identity/lock/rendition/caption mismatch. Do not treat successful fixture parsing as FlixCloud input evidence. Retest 05 and 06 independently on the same device, report exact failure codes. Direct 03 and 04 remain available.

Targeted local Node 22 tests: seven groups passed, including bad responses and fresh retries. Local diagnostic ZIP tested and matched the staged byte digest. Full repository checkout/regression unavailable due to DNS. No Synthetiq Player change and no Re:ANIME package change. No CI.
