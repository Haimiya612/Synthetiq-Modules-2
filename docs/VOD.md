# On-demand track

Live-TV feature development is paused. Existing three published IPTV modules and both staged IPTV ZIPs are preserved. IPTV live network checks are manual-dispatch only; offline regression checks remain on pushes.

The 63 original candidates with a movie/series/aggregate/fork category are tracked in `catalog/vod-qualification.json`. Category labels are not evidence of source authorization. No candidate is marked implemented merely because the shared runtime exists.

`src/vod-runtime.mjs` implements a local V3 reference catalogue with title and episode references, search, movie/series/anime metadata, language selection, bounded requests, clear HLS and MP4 checks, and flat stream results. It does not derive arbitrary external media URLs. The movie reference module is a supplemental QA package outside the original 78. It uses three Blender Foundation open films with license attribution, served through the public Google sample-video bucket. Anime and episodic cases in unit tests are synthetic and not exposed in the shipped module.

Morevna's creator-published CC BY-SA anime series is recorded as a potential separate source; a usable public media interface remains to be verified. No synthetic episode is included in the shipped catalogue.

Run `npm run build:vod`, `npm run check:vod`, `npm run probe:vod`, `npm test`. The real MP4 probe checks bounded byte-range responses and ISO BMFF signature, not actual device decoding. The staged reference package will not be advertised as an original candidate or native-playback verified.
