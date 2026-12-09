(function install(request) {
  "use strict";
  const origin = "https://www.movy.sx";
  const pages = ["/browse/movie", "/browse/tv", "/browse/anime"];
  const itemPath = /^\/(?:movie|tv)\/\d{1,12}$|^\/anime\/[a-z\d][a-z\d-]{1,159}$/;
  const limit = 1572864;
  const entities = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };

  function plain(text) {
    if (typeof text !== "string") return "";
    return text.replace(/<[^>]*>/g, "").replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (whole, key) => {
      if (!key.startsWith("#")) return entities[key.toLowerCase()] ?? whole;
      const isHex = key[1].toLowerCase() === "x";
      const code = Number.parseInt(key.slice(isHex ? 2 : 1), isHex ? 16 : 10);
      return code >= 32 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
        ? String.fromCodePoint(code) : "";
    }).trim();
  }

  function poster(value) {
    if(typeof value!=="string")return "";
    const path=value.startsWith(origin+"/")?value.slice(origin.length):value;
    if(/^\/img\/[a-z\d]+\/[a-z\d._-]+\/q\d+\.webp$/i.test(path))return origin+path;
    const proxy=plain(value);
    return /^https:\/\/wsrv\.nl\/\?url=https:\/\/image\.tmdb\.org\/t\/p\/w\d+\/[a-z\d_-]+\.(?:jpg|jpeg|png|webp)&output=webp&q=\d{1,2}$/i.test(proxy)?proxy:"";
  }

  async function read(path) {
    const url = origin + path;
    const response = await request(url, { Accept: "text/html" }, "GET", null, {
      followRedirects: false, maxBytesHint: limit
    });
    if (!response?.ok || response.bodyDropped || (response.finalUrlKnown && response.finalUrl !== url)) {
      throw new Error("Movy page unavailable (HTTP " + (response?.status || 0) + ")");
    }
    const html = await response.text();
    if (typeof html !== "string" || html.length > limit) throw new Error("Invalid Movy page");
    if (/<title>\s*(?:Just a moment|One moment|Access denied)|id=["\']challenge-form/i.test(html)) throw new Error("Movy requires verification");
    return html;
  }

  function cardsFrom(html) {
    const result = new Map();
    for (const [, link, body] of html.matchAll(/<a\b[^>]*\bhref="([^"]{1,240})"[^>]*>([\s\S]*?)<\/a\s*>/gi)) {
      const path=link.startsWith(origin+"/")?link.slice(origin.length):link;
      if (!itemPath.test(path)) continue;
      const title = plain(body.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1]);
      if (!title || title.length > 240) continue;
      const image = body.match(/<(?:img|source)\b[^>]*\b(?:src|srcset)="([^"]+)"/i)?.[1];
      const ref = origin + path;
      result.set(ref, { id: ref, href: ref, title, image: poster(image) });
      if (result.size >= 100) break;
    }
    if (!result.size) throw new Error("Movy did not publish readable catalogue cards");
    return [...result.values()];
  }

  let memo;
  let inFlight;
  async function catalogue() {
    if (memo && memo.until > Date.now()) return memo.cards;
    if (inFlight) return inFlight;
    inFlight = (async () => {
      const results = await Promise.allSettled(pages.map(async page => cardsFrom(await read(page))));
      const cards = [...new Map(results.flatMap(result => result.status === "fulfilled" ? result.value : []).map(card => [card.href, card])).values()];
      if (!cards.length) throw results[0].reason ?? new Error("Movy catalogue unavailable");
      memo = { until: Date.now() + 180000, cards };
      return cards;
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
  globalThis.discoveryHome = async function () { return {sections:[{id:"movy-catalogue",title:"Browse Movy",style:"hero",items:(await catalogue()).slice(0,8)}]}; };
  globalThis.extractDetails = async function (ref) {
    if (typeof ref !== "string" || !ref.startsWith(origin) || !itemPath.test(ref.slice(origin.length))) {
      throw new Error("Unknown Movy item");
    }
    const html = await read(ref.slice(origin.length));
    for (const [, json] of html.matchAll(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
      let data;
      try {
        data = JSON.parse(json);
      } catch {
        continue;
      }
      if (!["Movie", "TVSeries", "TVSeason"].includes(data?.["@type"]) || typeof data.name !== "string") continue;
      const details = {
        id: ref, href: ref, title: plain(data.name).slice(0, 240), description: plain(data.description).slice(0, 1600),
        image: poster(data.image), genres: Array.isArray(data.genre) ? data.genre.map(plain).filter(Boolean).slice(0, 16) : []
      };
      if (Number.isSafeInteger(data.numberOfSeasons) && data.numberOfSeasons > 0) {
        details.description += "\n\nSeasons listed: " + data.numberOfSeasons;
      }
      return details;
    }
    const card = (await catalogue()).find(item => item.href === ref);
    if (card) return { ...card, description: "Title details are unavailable in this alpha." };
    throw new Error("Movy title metadata unavailable");
  };
  globalThis.extractEpisodes = async function (ref) {
    if(typeof ref!=="string"||!ref.startsWith(origin)||!itemPath.test(ref.slice(origin.length)))throw Error("Unknown Movy item");
    const path=ref.slice(origin.length),raw=await read(path);
    const h=raw.replace(/<!--[\s\S]*?-->/g,"").replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,"").replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi,"");
    if(path.startsWith("/movie/")){
      const title=plain(h.match(/<h1\b[^>]*>([\s\S]{1,400}?)<\/h1\s*>/i)?.[1]);
      if(!title)throw Error("Movie metadata unavailable");
      return [{id:ref+"#metadata-movie",href:ref+"#metadata-movie",number:1,season:1,title,mediaType:"movie",isMovie:true,metadataOnly:true,subAvailable:false,dubAvailable:false}];
    }
    const start=h.search(/\bid=["']episodes-section["']/i);
    if(start<0)throw Error("No readable public episode list");
    const area=h.slice(start);
    const season=Number(area.match(/<span\b[^>]*>\s*Season\s+(\d{1,3})\s*<\/span>/i)?.[1]);
    if(!Number.isSafeInteger(season)||season<1)throw Error("No verified season label");
    const out=new Map();
    for(const m of area.matchAll(/<h3\b[^>]*>([\s\S]{1,500}?)<\/h3\s*>\s*<p\b[^>]*>\s*Episode\s+(\d{1,5})(?:\s*[^<]*)<\/p\s*>/gi)){
      const number=Number(m[2]),title=plain(m[1]);
      if(number<1||!title||title.length>240||out.has(number))continue;
      const href=ref+"#metadata-s"+season+"e"+number;
      out.set(number,{id:href,href,number,season,title,mediaType:"tv",isMovie:false,metadataOnly:true,subAvailable:false,dubAvailable:false});
      if(out.size>=500)break;
    }
    if(!out.size)throw Error("No readable public episode list");
    return [...out.values()].sort((a,b)=>a.number-b.number);
  };

  globalThis.extractStreamUrl = async function () {
    throw new Error("Movy's documented player is a browser embed. Native playback is unavailable in this alpha.");
  };
})((...args) => fetchv2(...args));
