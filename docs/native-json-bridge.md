# Native JSON integration — Compatibility Bridge V7

The owner confirmed case 09 of Player Format Diagnostic beta.6 plays the original HLS fixture with response.json() and followRedirects:true. Case 10 still returns an empty text body. This establishes a working combination on the tested device, not the internal cause of the text failure.

This source-only update applies that combination to createPackagedRoute and createPartnerAdapter. It also introduces a separate JSON mode in the Re:ANIME development candidate's existing single-request scheduler. HTML reads retain their previous behavior, while JSON reads use the native JSON reader, Accept: application/json and a 64 KiB reported-body cap. The request queue keys include the mode so JSON and HTML responses cannot be coalesced together. Exact episode/language, approved media origins and known final URL validation remain enforced. No parser or unrelated media fallback is added.

## Acceptance

- Local Node 22.16.0: 12/12 groups passed, including 7 nested prepared-route checks and 11 partner-adapter tests. The standalone partner fixture ZIP was built, validated and executed in a VM. Exact local source/test/builder Git blob IDs matched the staged repository content.
- Candidate isolated connector runtime: 28 checks passed across scheduling, native catalogue, Home continuity and handoff. This was not a full local Node run.
- Live metadata, using the candidate and a connector fetchv2 shim: title, watch listing and server list each HTTP 200; episode 11, The Banquet, matched exactly; three SUB handoffs found. Native availability remains false because no compatible media rendition was verified. No hosting player or media bytes requested.
- Full checkout and npm regression blocked by DNS. Updated local TLS harness not rerun. Updated candidate not device tested.

## Release boundary

Bundle 22, the diagnostic and Re:ANIME beta.15 packages are unchanged. This is a public development source commit, not a new importable module. No Synthetiq Player modifications or CI. The remaining provider dependency is an operator-supported HLS/MP4 rendition or an authorized source file that can be prepared by the existing lossless packager. The bridge cannot turn an ordinary embed URL into a native media resource. Do not mark the module playable or substitute the original test fixture for an anime episode.
