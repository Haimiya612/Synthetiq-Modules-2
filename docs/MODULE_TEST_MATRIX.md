# Module test matrix

## Separate acceptance stages

| Stage | Re:ANIME discovery `0.1.0-beta.17` |
| --- | --- |
| Syntax, manifest identity and ZIP integrity | PASS. Pure immutable build, expected two members and independent checksum. |
| Official static module tester | PASS at `b4686e8c592a1e73eb0c940f4cc7730bf745dac3`. [Exact receipt](../catalog/reanime-discovery-beta17-verification.json) |
| Controlled handlers | PASS. Search and exact title/episode identity, malformed pages, overlapping pages, retry, stale responses, independent feeds and true exhaustion. |
| Fresh public catalogue requests | PASS. Sandboxed Chromium delivered six HTTP 200 responses to the reviewed module runtime. Home returned 10 populated sections, the second catalogue page returned 24 distinct entries and the selected title exposed 25 episode records. |
| Signed production catalogue | PASS for the existing Bundle 23 and `0.1.0-beta.15`. Candidate is a separate private, unsigned module ZIP. |
| Actual Player import/update | NOT TESTED for this candidate. |
| Provider native playback | BLOCKED. No established authorized direct media route. |
| Physical playback, subtitles, and downloads | NOT TESTED for this candidate. |

The production catalogue and the official static checker do not certify target-app compatibility. Validate the exact package on each intended Player and separately record download and native playback when the provider contract supports them.

## Re:ANIME device checklist

1. Check ZIP SHA-256 `047ac45ead2eb75b6b41cc9caf664a36908b018b2f453211884986ca7731fbd4`. Use the target Player's supported local/developer package import path and normal trust confirmations if those controls are available. Record exact Player, iOS and module versions. Keep production installation and its data intact in an isolated test profile.
2. Open Home and All Anime. Scroll through three complete pages and confirm no repeated title IDs across page boundaries. Repeat inside one genre. Reopen after waiting a minute and verify that stale pages are replaced rather than appended.
3. Search a title seen on page one. Confirm the search title and selected Details identity agree. View actual episode metadata and verify that both native availability flags remain false. Attempt the module's unavailable playback path and verify that it returns a clear error without opening a different episode or player.
4. Briefly interrupt the network on a catalogue page and retry. Observe the app's actual navigation, error display and update behavior. Report correctness and responsiveness separately. Capture only diagnostics with no sensitive URLs or credentials.
