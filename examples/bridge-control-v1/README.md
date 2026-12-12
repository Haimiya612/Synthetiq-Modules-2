# Original bridge control V1

This tiny six-second synthetic fixture is solely for playback acceptance, not provider content or production streaming. It contains color blocks, a brief 440 Hz test tone followed by silence, and one English test caption. The audio language tag is a test identity label, not spoken Japanese. No real anime, FlixCloud input, or access-control workaround.

Generated locally using FFmpeg (H.264 160x96, 10 fps; AAC mono 48 kHz) in MKV, then packaged with scripts/package-media.py. Encoded video/audio hashes matched across the original MKV, MP4 and fMP4 HLS. Both outputs decoded to EOF and passed local seek to 3 s. Seven files totaling 19,230 bytes were compared with local Git blob IDs on upload.

This repository fixture is a bounded QA asset, not a CDN deployment. Native playback and public raw HTTP byte-range delivery remain unverified. The V4 runtime, Player and root import catalogue are unchanged. The live FlixCloud input remains unverified. Do not treat this fixture as provider playback evidence.
