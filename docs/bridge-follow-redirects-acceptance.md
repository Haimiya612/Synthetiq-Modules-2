# Follow-redirects comparison — beta.6

Owner-reported beta.5 results: both application/json probes fail before native startup with BRIDGE_QA_NATIVE_JSON_FAILED and BRIDGE_QA_TEXT_EMPTY. HTTP 200, 1240 observed bytes, no body-drop marker, zero startup attempts. Correct content type was insufficient.

The current working Re:ANIME catalogue reader uses followRedirects:true. All four failed dynamic diagnostic routes used false. The module guide advises that no-follow mode is for response inspection, not relying on the complete body. This is the strongest current hypothesis, not a confirmed native-runtime defect.

Cases 09 and 10 compare directly to 05 and 06 respectively. They change only the HTTP request's followRedirects value to true. Both target the exact pinned original GitHub Raw manifest and use the same headers, maxBytesHint, body readers, schema checks and accepted HLS result. Known final URL mismatch is rejected. No alternate source, parser or media fallback. Previous eight cases remain intact. Test both new cases and send the exact failure if necessary.

Local Node 22.16.0: 11/11 targeted test groups pass, including equality of the old and new request configurations except for followRedirects. Tested source/test hashes match Git. Full checkout and build/regression remain blocked by DNS. Native dynamic result pending. Neither Player nor the Re:ANIME module is changed. No FlixCloud input, no CI.
