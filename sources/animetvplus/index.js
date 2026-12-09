(function install(request) {
  "use strict";
  const origin = "https://animetvplus.xyz";
  const catalogues = ["/popular", "/catalog"];
  const reference = /^https:\/\/animetvplus\.xyz\/anime\/[a-z\d][a-z\d-]{1,179}$/;
  const limit = 262144;

  async function listing(path) {
    const url = origin + path;
    const response = await request(url, { Accept: "text/html" }, "GET", null, {
      followRedirects: false, maxBytesHint: limit
    });
    if (!response?.ok || response.bodyDropped || (response.finalUrlKnown && response.finalUrl !== url)) {
      throw new Error("animeTVplus listing unavailable (HTTP " + (response?.status || 0) + ")");
    }
    const html = await response.text();
    if (typeof html !== "string" || html.length > limit) throw new Error("Invalid animeTVplus listing");
    if (/<div[^>]*\bclass=["'][^"']*cf-turnstile|<title>One moment/i.test(html)) {
      throw new Error("animeTVplus requires verification");
    }
    const cards = new Map();
    for (const [, json] of html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)) {
      let parsed;
      try {
        parsed = JSON.parse(json);
      } catch {
        continue;
      }
      const entries = Array.isArray(parsed) ? parsed : [parsed];
      for (const entry of entries) {
        if (entry?.["@type"] !== "ItemList" || !Array.isArray(entry.itemListElement)) continue;
        for (const item of entry.itemListElement) {
          if (typeof item?.url !== "string" || !reference.test(item.url)) continue;
          if (typeof item.name !== "string" || !item.name.trim() || item.name.length > 240) continue;
          cards.set(item.url, { id: item.url, href: item.url, title: item.name.trim(), image: "" });
          if (cards.size >= 100) return [...cards.values()];
        }
      }
    }
    if (!cards.size) throw new Error("animeTVplus did not publish readable title metadata");
    return [...cards.values()];
  }

  let memo;
  let inFlight;
  async function catalogue() {
    if (memo && memo.until > Date.now()) return memo.cards;
    if (inFlight) return inFlight;
    inFlight = (async () => {
      const results = await Promise.allSettled(catalogues.map(listing));
      const cards = new Map();
      for (const result of results) {
        if (result.status === "fulfilled") for (const card of result.value) cards.set(card.href, card);
      }
      if (!cards.size) throw results[0].reason ?? new Error("animeTVplus catalogue unavailable");
      memo = { cards: [...cards.values()], until: Date.now() + 180000 };
      return memo.cards;
    })();
    try {
      return await inFlight;
    } finally {
      inFlight = undefined;
    }
  }

  globalThis.searchResults = async function (query) {
    if (typeof query !== "string" || !query.trim() || query.length > 180) return [];
    const words = query.toLowerCase().trim().split(/\s+/);
    return (await catalogue()).filter(card => words.every(word => card.title.toLowerCase().includes(word))).slice(0, 30);
  };
  globalThis.discoveryHome = async function () {
    return { sections: [{ id: "anime-catalogue", title: "Featured anime", style: "hero", items: (await catalogue()).slice(0, 8) }] };
  };
  globalThis.extractDetails = async function (ref) {
    if (typeof ref !== "string" || !reference.test(ref)) throw new Error("Unknown animeTVplus item");
    const card = (await catalogue()).find(item => item.href === ref);
    if (!card) throw new Error("Title is outside the public catalogue excerpt");
    return { ...card, description: "Listed by animeTVplus. Synopsis and episode details are unavailable in this alpha." };
  };
  globalThis.extractEpisodes = async function (ref) {
    if (typeof ref !== "string" || !reference.test(ref)) throw new Error("Unknown animeTVplus item");
    throw new Error("Episode metadata unavailable. The sampled title page requires browser verification.");
  };
  globalThis.extractStreamUrl = async function () {
    throw new Error("Native playback is unavailable in this alpha.");
  };
})((...args) => fetchv2(...args));
