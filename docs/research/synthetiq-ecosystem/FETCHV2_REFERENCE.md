# Player `fetchv2` reference

Scope is the official V9/V9.1 guide citing `6fa31c5c`, historical device receipts for Player `9.0.112+292`, and local fixtures run on 2026-12-26. [Official bridge contract](https://synthetiq.uk/modules/#fetchv2-reference)

## Request

`await fetchv2(url, headers, method, body, options)`

| Argument | Contract |
| --- | --- |
| `url` | Absolute authorized URL. Use HTTPS for normal operation. The guide's HTTP example is isolated loopback. |
| `headers` | Plain string-to-string map, defaults to `{}`. Set only headers required by that metadata endpoint. The app may handle domain-scoped cookies natively. Keep credentials and session cookies out of module code and logs. |
| `method` | `GET` by default. Reviewed bridge methods are `GET`, `HEAD`, `POST`, `PUT`, `PATCH`, `DELETE`. Only send methods the endpoint supports. |
| `body` | Omit for GET/HEAD, or pass `null` when supplying `options`. Text or a JSON-compatible object for applicable methods. Player serializes objects. Declare JSON content type for a supported JSON endpoint. |
| `options.followRedirects` | Defaults to `true`. `false` is available for inspecting status and headers such as `location`. A complete body is not guaranteed in no-follow mode. |
| `options.maxBytesHint` | Can raise the native read allowance. It cannot enforce a smaller request-specific cap. Paginate small responses and apply proportionate caller schema/body checks. |
| `options.responseClass` | Hint only. Supported values and normalization are unspecified in the public guide. The hint is neither a MIME override nor a binary decoder. |
| `options.timeoutMs` | Does not override the separate native deadline of 25 seconds cited for the reviewed bridge. The exact accepted range and elapsed-time semantics of this option were not independently verified. `config.caps.timeoutMs` is a separate manifest input. |

## Response and error handling

| Member | Contract |
| --- | --- |
| `status`, `ok` | HTTP status and `true` for successful 2xx. Ordinary HTTP failures can resolve the Promise. `status: 0`, `ok: false`, `error` indicate a transport failure. Other fields may be absent on transport failure. Handle a thrown bridge error separately from an HTTP response. |
| `headers` | Plain map. Compare names case-insensitively and use `Object.entries` when searching for `Retry-After`, `Location`, or `Content-Type`. Header casing is not an API guarantee. |
| `body`, `await text()`, `await json()` | Text, text reader, and JSON decoder. Validate type/schema and handle invalid or empty data. A successful response and nonzero byte count do not prove readable bodies. The official Player contract does not document Fetch-style body consumption, `arrayBuffer()`, or binary/browser transfer. |
| `bodyDropped`, `dropReason`, `bodyBytes`, `contentType` | `bodyDropped` indicates a dropped payload and the documented readers throw for it. `bodyBytes` is observed bytes rather than a reliable entire content length. Treat byte count as absent when invalid. `hlsPrefixBytes` is a diagnostic implementation detail. |
| `finalUrl`, `finalUrlKnown` | Use a known effective URL when resolving permitted relative references. If the origin or route is part of the trust contract, unknown redirect provenance cannot verify it. Validating the final URL after automatic follow only controls acceptance of the response. It cannot keep the native request from reaching a redirect hop. The observed guide does not establish a per-hop origin control for automatic follow. |

Use a fixed, authorized metadata origin and expected route. Verify integer 2xx and `ok === true` before consuming a successful payload. Reject dropped or oversized bodies and validate content type when required by the endpoint contract. Distinguish an empty valid results array, invalid JSON, a missing body, HTTP denial, and transport failure. For a strict byte budget, reject an unprovable bound or enforce it on an authorized origin you control. A JavaScript UTF-16 string length is not a byte count and post-read checks do not cap native memory or transfer. Avoid logging unredacted errors, request/redirect URLs, raw headers, or payloads. [Official transport and limits](https://synthetiq.uk/modules/#fetchv2-reference)

Use a single in-flight request per equivalent key and bound unrelated request fan-out. For `429`, honor delta-seconds or HTTP-date `Retry-After` and expose a retry-later result. Stop at access challenges and denials. Prefer a retry initiated after cooldown to an immediate retry loop. Timer globals and Fetch-style `AbortController`/`signal` are outside the documented Player contract. A JavaScript timer race, when available, settles that wait only. Keep late native results out of newer UI state and avoid relaunching the same request while outstanding. [Official 429 guidance](https://synthetiq.uk/modules/#troubleshooting-fixes) · [RFC 6585 §4](https://www.rfc-editor.org/rfc/rfc6585#section-4)

## Exact-device body-reader evidence

All rows concern one synthetic project-owned diagnostic fixture, on historical Player `9.0.112+292` evidence. [Redirect comparison receipt](../../../catalog/bridge-follow-redirects-verification.json)

| Route | Request / reader | Result |
| --- | --- | --- |
| beta.4 cases 05/06 | GitHub Raw, text/plain, `followRedirects:false`, separate `json()` and `text()` cases | JSON failed and text was empty before native startup. HTTP 200 and 1,240 reported bytes. [Dynamic diagnostic record](../../bridge-dynamic-response-acceptance.md) · [MIME comparison](../../bridge-json-mime-acceptance.md) |
| beta.5 cases 07/08 | Same pinned document via jsDelivr, application/json, `followRedirects:false`, separate readers | Same failures, HTTP 200, 1,240 reported bytes and zero startup attempts. This comparison also changed origin. [MIME comparison](../../bridge-json-mime-acceptance.md) · [Device receipt](../../../catalog/bridge-follow-redirects-verification.json) |
| beta.6 case 09 vs. case 05 | Same GitHub Raw URL and parameters, `followRedirects:true`, `json()` | Owner-reported pass. The local fixture verifies the changed option and same reader/result. |
| beta.6 case 10 vs. case 06 | Same GitHub Raw URL and parameters, `followRedirects:true`, `text()` | `BRIDGE_QA_TEXT_EMPTY`, HTTP 200, 1,240 reported bytes, text/plain, zero startup attempts. |

The observed pass supports testing `json()` with ordinary redirect-follow mode for authorized JSON on the target build. The evidence leaves the native body-reader cause unresolved. Keep the two readers independently tested. A MIME-only diagnosis or a claim that enabling redirects fixes text reads would exceed the evidence. [Device comparison](../../../catalog/bridge-follow-redirects-verification.json)

## Implementation checks

- The partner adapter coalesces catalogue requests, keeps a 60-second validated snapshot, preserves valid cache during cooldown, and calls the JSON reader once. The initial probe accepted `ok:true` with missing `status`, missing `bodyBytes`, or `finalUrlKnown:false`. The corrected adapter requires a numeric 2xx status and validates observed size when supplied. The 1 MiB check is on reported bytes. Legacy bridges can omit size and final-URL metadata, so keep the endpoint anonymous and the feed bounded. [Partner adapter](../../../src/video/partner-adapter.mjs)
- The historical guarded Re:ANIME transport chooses a timer and a JS race or stops before fetching. Later Re:ANIME code uses a bounded in-flight policy without a mandatory timer. Both can only inspect a known final URL after the call completes. The guarded HTML fallback string length check counts UTF-16 code units. [Guarded transport](../../../src/anime/reanime-discovery-transport.mjs) · [Later runtime](../../../src/anime/reanime-live-discovery-runtime.mjs)
- Kinetiq source `c63ceaa260bbaa50a8aa8306ca83dc8f9984bc97` differs from the Player guide. Kinetiq's JS wrapper converts the body with `String(body)` and forwards selected options without `responseClass`. Its native path allows `maxBytesHint` only to tighten the configured cap and allows `timeoutMs` to shorten the request interval. Network errors reject. The success envelope exposes `url`, plus a plain-property header map with Fetch-style helpers, `text()`, `json()` and `arrayBuffer()`. The JS response object has no Player-style `finalUrlKnown`, `bodyDropped`, or `bodyBytes`. The regular video URLSession path reads data before checking its response cap. These are source-read differences and have not received app acceptance in this track. [Kinetiq source](https://github.com/Haimiya612/Kinetiq-iOS/blob/c63ceaa260bbaa50a8aa8306ca83dc8f9984bc97/Kinetiq/Features/Modules/ModuleRuntime.swift)
