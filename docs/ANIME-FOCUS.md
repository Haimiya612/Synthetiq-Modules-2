# Focused anime development — five existing modules

The current task is restricted to AniPM, Miruro, AniKage, KickAssAnime and JustAnime. Their upstream public and test builds are distinct exact-digest references. The `--focus` diagnostic validates V4 manifest identity, version, runtime caps, local entry, archive layout and discovery negotiation in addition to the upstream static inspector, without executing the modules or requesting media. Legacy flat layouts are reported rather than silently repackaged.

## miruro

Public landing inspected; no documented native resolver or licensing grant located. Testing beta.11 is distinct from public beta.7.

- Source: https://miruro.to/
- Contact: No verified public contact located
- Test priority: Cold open and retry; False-empty episode lists; Exact season and part identity; Sub captions.
- Representative test: One Piece, one exact provider-confirmed episode.

## ani-pm

Documented read-only catalogue and unmodified iframe. Private episode sessions; no native media URL exposed.

- Source: https://ani.nz/developers
- Contact: https://ani.nz/developers/apps
- Test priority: Exact episode and language identity; Primary-engine denial; Session renewal through approved interface.
- Representative test: Frieren episode 1, sub and dub.

## justanime

Provider describes third-party episode delivery and AniList metadata; no sanctioned native media interface located.

- Source: https://justanime.to/about
- Contact: https://justanime.to/about#contact
- Test priority: Full search versus suggestions; Exact episode language; Source TLS failure without bypass; Subtitle track identity.
- Representative test: One provider-approved long-running series episode.

## kickassanime

Public terms limit use to personal transitory viewing and prohibit reverse engineering. No native integration permission identified.

- Source: https://kaa.lt/terms
- Contact: https://kaa.lt/contact
- Test priority: Season-qualified queries; Exact episode IDs; Audio and caption labels; Unavailable episode errors.
- Representative test: One provider-approved season-qualified title.

## anikage

Site declares that media comes from third-party providers. Native access needs each relevant provider's approved interface.

- Source: https://anikage.cc/
- Contact: https://anikage.cc/contact
- Test priority: Exact episode and language; Media format and actual audio; Caption and seek behavior; Source denial stops.
- Representative test: One provider-approved episode with sub and dub.

A native playback interface and permission for the chosen episode and media/CDN requests are required before live resolver development. The original signed upstream packages are not mirrored, re-signed or represented as independent modules. No rights inference from public access, package publication or static tests. Existing catalogue and published packages remain intact.
