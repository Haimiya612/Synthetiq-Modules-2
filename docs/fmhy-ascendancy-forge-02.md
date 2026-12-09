# ASCENDANCY FORGE — batch 2

Baseline: experimental 62d0218ec07f64cbd9fe3a98bd1859e933edd055. Main is not modified.

## LMANIME 0.1.0-alpha.1

ALPHA: catalogue metadata only. Public search form `/?s=herding`, public update catalogue `/anime/?status=&type=&order=update` and public title metadata were inspected. The exact module code was executed using freshly retrieved HTML: search returned one title, discovery returned eight cards, and the sampled detail returned title, genre, status, release, duration, country, type and artwork. Four local Node tests passed. The adapter rejects cross-origin references, denied paths, challenge responses, unexpected redirects and oversized responses; home requests are coalesced and cached. The icon is an original LM monogram, not an official logo.

Episode handling and native playback are explicitly unavailable. The site's About page describes fansubbing and attributes underlying video rights to studios. No qualified native playback interface was established. No player extraction or access-control bypass is implemented. The runtime response cap is 2 MiB to accommodate observed HTML; compatibility of that cap with the physical app is NOT TESTED. Native import/playback is NOT TESTED. Full previous regression suite could not be run locally because this environment has no direct network access to clone the repository. Existing package bytes and stable index remain unchanged.

Evidence: https://fmhy.net/video ; https://lmanime.com/robots.txt ; https://lmanime.com/about-us/ ; https://lmanime.com/anime/?status=&type=&order=update ; https://lmanime.com/?s=herding ; https://lmanime.com/watts-up-girl/ .

Other follow-ups: AsianCrush public landing page reachable but no qualified native interface; robots excludes API paths. Crimson Subs currently presents membership tiers, not a verified public catalogue. GoPlay returned HTTP 403. No extra modules were published for these candidates.

Package SHA-256: 8f64f83563f5444f3e16d23cf2076ed4a2de9ffea5391753a8cd904def49deab
Bundle SHA-256: a3d6d8e6f494fcfb1b9b46c56365e9d815a72049f4283e7654fd62255ce29c65

Bundle 2 preserves animeTVplus and Movy alpha packages. Package ZIP construction matches the existing Python builder's ZipInfo/DEFLATE convention. The new bundle retains the previous compressed entries and adds the new package with a regenerated central directory. Full Python rebuild and physical iOS testing remain outstanding.
