import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { promisify } from "node:util";
import vm from "node:vm";

function runtime(moduleName, transport) {
  const file = new URL("../sources/" + moduleName + "/index.js", import.meta.url);
  const scope = vm.createContext({ fetchv2: transport });
  vm.runInContext(readFileSync(file, "utf8"), scope);
  return scope;
}

function htmlResponse(body, status = 200) {
  return { ok: status === 200, status, text: async () => body };
}

test("animeTVplus uses the public ItemList and reports missing functionality", async () => {
  const href = "https://animetvplus.xyz/anime/attack-on-titan-16498";
  const list = JSON.stringify([{ "@type": "ItemList", itemListElement: [
    { url: href, name: "Attack on Titan" },
    { url: href + "?play=1", name: "Wrong ref" },
    { url: "https://elsewhere.test/anime/wrong", name: "Wrong host" }
  ] }]);
  const calls = [];
  const api = runtime("animetvplus", async (url, headers, method, body, options) => {
    calls.push(url);
    assert.equal(options.followRedirects, false);
    return htmlResponse(url.endsWith("/catalog") ? '<title>One moment...</title>' :
      '<script type="application/ld+json">' + list + "</script>");
  });
  const result = await api.searchResults("Titan Attack");
  assert.equal(result.length, 1);
  assert.equal(result[0].href, href);
  assert.equal((await api.extractDetails(href)).title, "Attack on Titan");
  assert.equal((await api.discoveryHome()).sections[0].items.length, 1);
  assert.equal(calls.length, 2);
  assert.ok(calls.every(url => !url.includes("/search") && !url.includes("/api/")));
  await assert.rejects(api.extractEpisodes(href), /browser verification/);
  await assert.rejects(api.extractStreamUrl(href), /unavailable/);
});

test("Movy maps public listings and title metadata without fetching episode routes", async () => {
  const origin = "https://www.movy.sx";
  const href = origin + "/tv/64840";
  const poster = "/img/w300/example.jpg/q50.webp";
  const list = '<a href="/tv/64840"><img src="' + poster + '"><h3>Signal &amp; Mystery</h3></a>';
  const terms = JSON.stringify({ "@type": "TVSeries", name: "Signal", description: "Synopsis", numberOfSeasons: 2, image: poster });
  const calls = [];
  const api = runtime("movy", async url => {
    calls.push(url);
    if (url.endsWith("/browse/tv")) return htmlResponse(list);
    if (url === href) return htmlResponse('<script type="application/ld+json">' + terms + "</script>");
    return htmlResponse("", 503);
  });
  const result = await api.searchResults("Mystery Signal");
  assert.equal(result.length, 1);
  assert.equal(result[0].image, origin + poster);
  const details = await api.extractDetails(href);
  assert.match(details.description, /Seasons listed: 2/);
  await assert.rejects(api.extractDetails(href + "/1/1"), /Unknown/);
  await assert.rejects(api.extractEpisodes(href), /excluded/);
  await assert.rejects(api.extractStreamUrl(href), /browser embed/);
  assert.deepEqual(calls, [origin + "/browse/movie", origin + "/browse/tv", origin + "/browse/anime", href]);
});

test("experimental catalogues read current provider data", {
  skip: process.env.SM2_VERIFY_FORGE !== "1" && "Set SM2_VERIFY_FORGE=1 for live catalogue checks",
  timeout: 45000
}, async () => {
  const curl = promisify(execFile);
  async function fetchHtml(url) {
    const { stdout } = await curl("curl", ["-fsS", "--proto", "=https", "--max-time", "12",
      "--max-filesize", "393216", url], { maxBuffer: 393216 });
    return htmlResponse(stdout);
  }
  const anime = runtime("animetvplus", fetchHtml);
  const movies = runtime("movy", fetchHtml);
  const [discovery, signal] = await Promise.all([
    anime.discoveryHome(),
    movies.extractDetails("https://www.movy.sx/tv/64840")
  ]);
  assert.ok(discovery.sections[0].items.length >= 2);
  const example = discovery.sections[0].items[0];
  assert.ok((await anime.searchResults(example.title)).some(card => card.href === example.href));
  assert.equal(signal.title, "Signal");
  assert.match(signal.description, /Seasons listed: 2/);
  assert.ok((await movies.searchResults("Bad Monkey")).some(card => card.title === "Bad Monkey"));
});
