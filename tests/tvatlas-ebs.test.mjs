import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { promisify } from "node:util";
import vm from "node:vm";

const source = readFileSync(new URL("../sources/tvatlas-ebs/index.js", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../sources/tvatlas-ebs/module.json", import.meta.url), "utf8"));
const atlas = "https://tvatlas.app/channel/";
const cdn = "https://streams.prd.commavservices.eu/live/";
const ebs = atlas + "EbS.be";
const ebsPlus = atlas + "EbSPlus.be";
const master = cdn + "ebs/index.m3u8";
const sample = [
  "#EXTM3U",
  '#EXT-X-MEDIA:TYPE=AUDIO,URI="eng/eng.m3u8",LANGUAGE="en"',
  "#EXT-X-STREAM-INF:BANDWIDTH=1800000,RESOLUTION=853x480",
  "480p/480p.m3u8",
  ""
].join("\n");

function load(request = () => assert.fail("Unexpected network request")) {
  const runtime = vm.createContext({ fetchv2: request });
  vm.runInContext(source, runtime);
  return runtime;
}

function page(url = ebs, mediaUrl = master) {
  const metadata = {
    "@graph": [
      { "@type": "BroadcastService", name: "unrelated" },
      {
        "@type": "VideoObject",
        url,
        name: url === ebsPlus ? "EbS+" : "EbS",
        contentUrl: mediaUrl,
        isLiveBroadcast: true
      }
    ]
  };
  return '<script id="channel" type="application/ld+json">' + JSON.stringify(metadata) + "</script>";
}

function response(body, overrides) {
  return { ok: true, status: 200, text: async () => body, ...overrides };
}

test("actual channels have exact references, attribution and packaged discovery capabilities", async () => {
  const api = load();
  const channels = await api.searchResults("europe live");
  assert.deepEqual(Array.from(channels, channel => channel.href), [ebs, ebsPlus]);
  assert.deepEqual(Array.from(await api.searchResults("ebs+"), channel => channel.href), [ebsPlus]);
  assert.equal((await api.searchResults("unknown")).length, 0);
  assert.equal((await api.searchResults("  ")).length, 0);
  assert.equal((await api.searchResults(null)).length, 0);
  assert.equal((await api.extractDetails(ebs)).title, "EbS");
  assert.match((await api.extractDetails(ebs)).description, /© European Union/);
  const [entry] = await api.extractEpisodes(ebsPlus);
  assert.equal(entry.href, ebsPlus);
  assert.equal(entry.title, "EbS+ Live");
  assert.equal(entry.subAvailable, false);
  assert.equal((await api.discoveryHome()).sections[0].items.length, 2);
  assert.deepEqual(Array.from((await api.liveHome()).items, item => item.id), [ebs, ebsPlus]);
  assert.ok((await api.liveHome()).items.every(item => !("url" in item) && item.kind === "channel"));
  assert.equal(manifest.contractVersion, 3);
  assert.equal(manifest.config.capabilities.live_discovery_v1, true);
  assert.equal(manifest.presentation.iconUrl, manifest.config.presentation.iconUrl);
});

test("validates the directory record and returns the verified adaptive master", async () => {
  const calls = [];
  const api = load((...args) => {
    calls.push(args);
    return response(args[0] === ebs ? page() : sample);
  });
  const result = await api.extractStreamUrl(ebs);
  assert.equal(result.url, master);
  assert.equal(result.streamType, "hls");
  assert.equal(result.isLive, true);
  assert.equal(result.subtitles.length, 0);
  assert.deepEqual(calls.map(args => args[0]), [ebs, master]);
  assert.ok(calls.every(args => args[2] === "GET" && args[4].followRedirects === false));
  assert.equal(calls[0][1].Accept, "text/html");
});

test("refuses unknown references before requesting anything", async () => {
  const api = load();
  await assert.rejects(api.extractDetails(ebs + "?id=other"), /Unknown/);
  await assert.rejects(api.extractEpisodes("https://tvatlas.app.evil.test/channel/EbS.be"), /Unknown/);
  await assert.rejects(api.extractStreamUrl("file:///etc/hosts"), /Unknown/);
});

test("rejects foreign, switched, temporary and malformed catalogue entries", async () => {
  for (const candidate of [
    "https://streams.prd.commavservices.eu.evil.test/live/ebs/index.m3u8",
    cdn + "ebsplus/index.m3u8",
    master + "?token=temporary"
  ]) {
    let count = 0;
    const api = load(() => {
      count++;
      return response(page(ebs, candidate));
    });
    await assert.rejects(api.extractStreamUrl(ebs), /unapproved stream/);
    assert.equal(count, 1);
  }
  await assert.rejects(load(() => response(page(ebsPlus))).extractStreamUrl(ebs), /no matching/);
  await assert.rejects(load(() => response('<script type="application/ld+json">{bad}</script>'))
    .extractStreamUrl(ebs), /no matching/);
});

test("reports the observed failure without returning HTML, redirects or unsafe playlists", async () => {
  const failures = [
    [response("", { ok: false, status: 403 }), /HTTP 403/],
    [response("", { ok: false, status: 429 }), /rate limited/],
    [response("", { ok: false, status: 0 }), /transport unavailable/],
    [response("", { bodyDropped: true }), /size limit/],
    [response(" ", {}), /invalid response/],
    [response(page(), { finalUrlKnown: true, finalUrl: "https://evil.test/" }), /unexpected redirect/]
  ];
  for (const [failure, expected] of failures) {
    await assert.rejects(load(() => failure).extractStreamUrl(ebs), expected);
  }
  for (const unsupported of [
    "<html>Processing...</html>",
    "#EXTM3U\n#EXT-X-ENDLIST\n",
    sample.replace("480p/480p.m3u8", "../elsewhere.m3u8"),
    sample.replace("eng/eng.m3u8", "https://elsewhere.test/eng.m3u8"),
    sample + '#EXT-X-SESSION-KEY:METHOD=SAMPLE-AES,URI="unsupported.m3u8"\n'
  ]) {
    const api = load(url => response(url === ebs ? page() : unsupported));
    await assert.rejects(api.extractStreamUrl(ebs), /supported HLS master/);
  }
});

test("live TVAtlas records, broadcasters and artwork", {
  skip: process.env.SM2_VERIFY_LIVE !== "1" && "Set SM2_VERIFY_LIVE=1 for network checks",
  timeout: 60000
}, async () => {
  const curl = promisify(execFile);
  async function get(url, headers = {}, size = 131072) {
    const options = ["--silent", "--show-error", "--fail", "--proto", "=https",
      "--max-time", "12", "--max-filesize", String(size)];
    for (const [name, value] of Object.entries(headers)) {
      options.push("--header", name + ": " + value);
    }
    const { stdout } = await curl("curl", [...options, url], { encoding: "buffer", maxBuffer: size });
    return stdout;
  }

  const requests = new Map();
  const api = load(async (url, headers, method, body, options) => {
    assert.equal(method, "GET");
    assert.equal(body, null);
    assert.equal(options.followRedirects, false);
    const data = await get(url, headers, options.maxBytesHint);
    requests.set(url, data.toString("utf8"));
    return response(requests.get(url));
  });
  const cards = await api.searchResults("live");
  assert.equal(cards.length, 2);
  await Promise.all(cards.map(async ({ href, image }) => {
    const details = await api.extractDetails(href);
    assert.ok(details.description);
    const [{ href: liveRef }] = await api.extractEpisodes(href);
    const media = await api.extractStreamUrl(liveRef);
    const hls = requests.get(media.url);
    assert.match(hls, /RESOLUTION=1920x1080/);
    assert.match(hls, /LANGUAGE="en"/);
    assert.match(hls, /LANGUAGE="de"/);
    assert.doesNotMatch(hls, /TYPE=SUBTITLES/);

    const imageName = new URL(image).pathname.split("/").pop();
    const poster = readFileSync(new URL("../assets/module-icons/" + imageName, import.meta.url));
    assert.deepEqual(poster.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

    const [video, english, german] = await Promise.all(["480p", "eng", "ger"].map(async key => {
      const url = new URL(key + "/" + key + ".m3u8", media.url).href;
      return (await get(url, {}, 65536)).toString("utf8");
    }));
    for (const child of [video, english, german]) {
      assert.match(child, /^#EXTM3U\r?\n/);
      assert.match(child, /#EXT-X-MEDIA-SEQUENCE:/);
      assert.doesNotMatch(child, /#EXT-X-(?:KEY|ENDLIST):?/);
      assert.match(child, /^#EXTINF:/m);
    }
  }));
});
