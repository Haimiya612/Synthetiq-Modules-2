# Player video and streaming routes

Scope: executable **Synthetiq Player Video modules**. The [official guide](https://www.synthetiq.uk/modules/guide.md) targets V9/V9.1 and was reviewed against V9.1 source 6fa31c5c. Store versions and module contract versions differ. The exact test target here is **iOS Player 9.0.112+292**; a feature in the guide or the [App Store listing](https://apps.apple.com/us/app/synthetiq-player/id6757483803) is not proof on that build, Android, or tvOS.

## Documented inputs and return shapes

| Route | What the module returns | Constraints |
| --- | --- | --- |
| Simple direct file | An absolute HTTP(S) URL string returned by extractStreamUrl | A playable file only. Prefer HTTPS and a structured result when a type, header, or caption must be explicit. |
| Direct MP4 | A structured result with url, streamType mp4, approved playback headers, verified subtitles and isLive false | Verify actual compatible media/headers and byte ranges when needed to seek. Do not mark a URL MP4 solely from its extension. |
| MPEG-TS HLS | Structured result with the HLS master or media playlist URL and streamType hls | Resolve a valid playlist. Native handles its necessary variants, segments, and alternate renditions. Prefer a genuine adaptive master for adaptive quality. |
| fMP4 HLS | Same HLS contract | A real EXT-X-MAP init resource and valid fragments are required. Init/fragment requests and ranges must work. A standalone fragment is not a playable input. |
| Distinct quality alternatives | Optional flat streams list alternating quality label and genuine distinct URL | Do not invent sizes, nest label/URL pairs, or repeat the same URL under different labels. This is a return shape, not an additional transport. |
| Live HLS | A genuine ongoing stream where isLive is true, resolved on Play | The optional live_discovery_v1 and liveHome contract describe catalogue entries, not a way to include stream URLs in the catalogue. Exact channel/event identity, availability, and timing apply; no live/DVR/language guarantees on +292. live_sports_v1 is display-only, not a resolver. |

[Handler reference](https://www.synthetiq.uk/modules/#indexjs-and-handler-contract) · [Native playback reference](https://www.synthetiq.uk/modules/#native-playback-hls-headers-and-format-requirements)

A module can use approved metadata or documented playback resolution on Play and explicit retry, then return an authorized fresh direct URL. This is how dynamic or expiring delivery can remain an ordinary HLS/MP4 route. The native player, or its HLS session proxy where applicable, retrieves the media and does not inherit metadata fetchv2 headers. Attach only approved headers to the actual stream; give verified external caption tracks their own headers and language. HLS itself can carry alternate audio and caption renditions. The documented Video object does not contain a separate arbitrary audio-track resolver field. Keep exact episode/audio-language identity and do not silently substitute SUB for DUB. Fresh URLs do not confer permission to transfer another app’s session. The guide's CC0 TS and fMP4 samples are short **VOD** controls, not evidence for live media, caption rendering, alternate audio or native device performance.

## What was observed on 9.0.112+292

| Control | Observed | Not established by that observation |
| --- | --- | --- |
| Diagnostic beta.1 signed import and HLS | Owner's receipt records playback, seek and audio PASS. One direct DASH startup failed with OSStatus -12847. | General compatibility with every HLS asset or a universal DASH verdict. MP4 was not tested in this beta. |
| Bundle 19 diagnostic beta.3, cases 03/04 | Owner reported the generated fMP4 HLS and direct MP4 starting/working. | Independently logged EOF, exact seek/audio/caption tests, or any provider compatibility. |
| Diagnostic beta.6, cases 09/10 | Owned HLS through native JSON plus redirect following passed in case 09. Case 10 text route failed before native startup. | Proof the text route reaches the player, or signed provider delivery. |
| Local FFmpeg comparisons | Generated TS, direct MP4 and fMP4 seek passed on the pinned FFmpeg 8.0 reference; 7.1.6 returned no fMP4 samples after a seek. | Apple/Android/tvOS acceptance; multi-track/live/provider behavior. |

[Beta.1 device receipt](https://github.com/Haimiya612/Synthetiq-Modules-2/blob/main/catalog/player-format-diagnostic-device-acceptance.json) · [Beta.3 follow-up](https://github.com/Haimiya612/Synthetiq-Modules-2/blob/main/docs/bridge-dynamic-response-acceptance.md) · [Beta.6 receipt](https://github.com/Haimiya612/Synthetiq-Modules-2/blob/main/catalog/bridge-follow-redirects-verification.json) · [Local reference controls](ascendancy-owned-playback-control.md)

## Separate paths, not module inputs

- Files/Photos import, a media server you control, Apple TV personal-library transfer and AirPlay are app-level inputs/outputs advertised separately. They do not broaden extractStreamUrl or establish Android/tvOS parity.
- HTML players, iframes, blob URLs, opaque tokens, and single media segments are not valid module playback values. No documented module-controlled browser or VLC fallback was found. Some providers offer user-opened web players; even when permitted they are not Player playback. Ani.pm separately documents a read-only partner catalogue; its playback remains in its unmodified embed. Neither route supplies native media to Player.
- Direct DASH, raw MKV, and DRM licence handling are not documented module inputs. For an authorized clear original, preparation outside Player can create standard HLS or MP4 if the selected codecs/tracks fit. The local packager's supported case is a single H.264/yuv420p video, explicitly selected AAC audio, and optional eligible text tracks exported as WebVTT. It cannot confer media rights, infer language, preserve all caption styling, or offer automatic alternate-audio mastering. Validate the output independently; never use packaging to circumvent source conditions.

## Short target-device checklist (owned samples only)

1. Record the exact Player build, iOS version, module/fixture versions and the selected episode and language. Import on an isolated profile.
2. Run an owned TS HLS control, a distinct fMP4 HLS control, and direct MP4; confirm elapsed position and visible moving frames, not just a Play button.
3. Seek into later content, play to EOF, reopen and test resume. Check actual later segments/ranges on the owned origin.
4. Choose a distinct expected audio and external/HLS caption track only on a properly authored control; verify audible language, cue timing and subtitle-off. Do not infer success from a label.
5. Where explicitly supported, separately exercise adaptive versus distinct quality, approved headers, bounded redirects and fresh resolution. Include an authorized denied/expired fixture to ensure it is not misreported as success.
6. Only test live with a genuine owned live stream, on the target build. Log startup and liveness separately; do not infer DVR or live track switching.

No provider passed the external-access gate in this batch. The catalogue/authenticated media/distribution permissions and exact test asset remain prerequisites.
