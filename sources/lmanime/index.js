(function install(request) {
  "use strict";
  const origin = "https://lmanime.com";
  const limit = 2097152;
  const listing = "/anime/?status=&type=&order=update";
  const blocked = /^(?:the-land-of-miracles|wp-admin|wp-json|wp-content|wp-includes|login|register|search|anime|random|about-us|support-us|privacy-policy|terms-of-service|contact|dmca)(?:\/|$)/i;
  const entities = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
  function plain(value) {
    if (typeof value !== "string") return "";
    return value.replace(/<[^>]*>/g, " ").replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi, (whole, key) => {
      if (!key.startsWith("#")) return entities[key.toLowerCase()] ?? whole;
      const hex = key[1].toLowerCase() === "x";
      const n = Number.parseInt(key.slice(hex ? 2 : 1), hex ? 16 : 10);
      return n >= 32 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : "";
    }).replace(/\s+/g, " ").trim();
  }
  function attr(tag, key) {
    const m = tag.match(new RegExp("(?:^|\\s)" + key + "\\s*=\\s*([\"'])([\\s\\S]*?)\\1", "i"));
    return m ? plain(m[2]) : "";
  }
  function reference(value) {
    if (typeof value !== "string" || !value.startsWith(origin + "/")) return false;
    const path = value.slice(origin.length + 1);
    return /^[a-z\d][a-z\d-]{0,179}\/$/.test(path) && !blocked.test(path);
  }
  function poster(value) {
    return /^https:\/\/lmanime\.com\/wp-content\/uploads\/\d{4}\/\d{2}\/[a-z\d._%-]{1,220}\.(?:jpe?g|png|webp)$/i.test(value) ? value : "";
  }
  async function read(path) {
    const url = origin + path;
    const r = await request(url, { Accept: "text/html" }, "GET", null, { followRedirects: false, maxBytesHint: limit });
    if (!r?.ok || r.bodyDropped || (r.finalUrlKnown && r.finalUrl !== url)) throw new Error("LMANIME metadata unavailable (HTTP " + (r?.status || 0) + ")");
    const html = await r.text();
    if (typeof html !== "string" || html.length > limit) throw new Error("LMANIME response exceeds metadata limit");
    if (/<title>\s*(?:Just a moment|One moment)|cf-chl-widget|id=["']challenge-form/i.test(html)) throw new Error("LMANIME requires verification");
    return html;
  }
  function cards(html) {
    const results = new Map();
    for (const [full, tag, body] of html.matchAll(/(<article\b[^>]*>)([\s\S]*?)<\/article\s*>/gi)) {
      if (!attr(tag, "class").split(/\s+/).includes("bs")) continue;
      const link = body.match(/<a\b[^>]*>/i)?.[0] || "";
      const href = attr(link, "href");
      if (!reference(href) || attr(link, "itemprop") !== "url") continue;
      const title = plain(body.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1]);
      if (!title || title.length > 240) continue;
      const img = body.match(/<img\b[^>]*>/i)?.[0] || "";
      results.set(href, { id: href, href, title, image: poster(attr(img, "src")) });
      if (results.size >= 100) break;
    }
    return [...results.values()];
  }
  let memo, flight;
  async function latest() {
    if (memo && memo.until > Date.now()) return memo.cards;
    if (flight) return flight;
    flight = (async () => {
      const data = cards(await read(listing));
      if (!data.length) throw new Error("No readable LMANIME catalogue cards");
      memo = { cards: data, until: Date.now() + 180000 };
      return data;
    })();
    try { return await flight; } finally { flight = undefined; }
  }
  globalThis.searchResults = async function (query) {
    if (typeof query !== "string" || !query.trim() || query.length > 120) return [];
    const html = await read("/?s=" + encodeURIComponent(query.trim()));
    const data = cards(html);
    if (!data.length && !/no (?:results|posts|anime|series|matches)|nothing found|not found|no result|not match/i.test(html)) {
      throw new Error("LMANIME search returned no recognizable result cards");
    }
    return data.slice(0, 30);
  };
  globalThis.discoveryHome = async function () {
    return { sections: [{ id: "lmanime-latest", title: "Latest Donghua", style: "hero", items: (await latest()).slice(0, 8) }] };
  };
  globalThis.extractDetails = async function (ref) {
    if (!reference(ref)) throw new Error("Unknown LMANIME title reference");
    const html = await read(ref.slice(origin.length));
    const title = plain(html.match(/<h1\b[^>]*\bclass=["'][^"']*\bentry-title\b[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
    if (!title || title.length > 240) throw new Error("LMANIME title metadata unavailable");
    const meta = [...html.matchAll(/<meta\b[^>]*>/gi)].map(m=>m[0]);
    const image = poster(attr(meta.find(t=>attr(t,"property")==="og:image") || "", "content"));
    const genreBlock = html.match(/<div\b[^>]*class=["']genxed["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] || "";
    const genres = [...genreBlock.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map(m=>plain(m[1])).filter(Boolean).slice(0,16);
    const info = html.match(/<div\b[^>]*class=["']spe["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] || "";
    const fields = {};
    for (const m of info.matchAll(/<span\b[^>]*>\s*<b>([^<]+)<\/b>([\s\S]*?)<\/span>/gi)) fields[plain(m[1]).replace(/:$/, "")] = plain(m[2]);
    const description = ["Catalogue and episode metadata; native playback is not available.", ...["Status", "Released", "Duration", "Country", "Type"].filter(k=>fields[k]).map(k=>k+": "+fields[k].slice(0,100))].join("\n");
    return { id: ref, href: ref, title, image, genres, description };
  };

  // Public episode metadata only. Internal references cannot be resolved as media.
  globalThis.extractEpisodes = async function (ref) {
    if (!(reference(ref))) throw new Error("Unknown title reference");
    
    const html = await read(ref.slice(origin.length));
    const safeHtml = html.replace(/<!--[\s\S]*?-->/g,"").replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,"").replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi,"");
    const result = new Map();
    const field = (row, cls) => {
      for (const [,tag,body] of row.matchAll(/(<(?:div|span|h3)\b[^>]*>)([\s\S]*?)<\/(?:div|span|h3)\s*>/gi)) {
        if (attr(tag,"class").split(/\s+/).includes(cls)) return plain(body);
      }
      return "";
    };
    function add(label,title,season,sub) {
      const match = label.match(/^\s*(\d{1,5})(?:[.~–-]+(\d{1,5}))?(?=\s|$|\()/);
      if (!match) return;
      const number=Number(match[1]), last=match[2]?Number(match[2]):number;
      if (!Number.isSafeInteger(number)||number<1||last<number||last-number>100) return;
      const key=season+":"+number+":"+last;
      if(result.has(key)||result.size>=3000)return;
      const href=ref+"#metadata-s"+season+"e"+number+(last!==number?"-"+last:"");
      result.set(key,{id:href,href,number,season,title:(title||("Episode "+number)).slice(0,240),subAvailable:false,dubAvailable:false,metadataOnly:true,providerSubLabel:sub?true:undefined,...(last!==number?{episodeEnd:last}:{})});
    }
    const kind = "wp";
    if(kind==="wp") {
      const list=safeHtml.match(/<div\b[^>]*class=["'][^"']*\beplister\b[^"']*["'][^>]*>[\s\S]*?<ul\b[^>]*>([\s\S]*?)<\/ul\s*>/i)?.[1]||"";
      for(const [,row] of list.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li\s*>/gi)){
        const n=field(row,"epl-num"),t=field(row,"epl-title");
        add(n,t,1,/\bsub(?:title|bed)?s?\b/i.test(t+" "+field(row,"epl-sub")));
      }
    } else if(kind==="drama") {
      const list=safeHtml.match(/<ul\b[^>]*class=["'][^"']*\ball-episode\b[^"']*["'][^>]*>([\s\S]*?)<\/ul\s*>/i)?.[1]||"";
      for(const [,row] of list.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li\s*>/gi)){
        const t=field(row,"title"),n=t.match(/\bEpisode\s+(\d{1,5})(?=\s|$)/i)?.[1];
        if(n)add(n,t,1,/\bSUB\b/i.test(field(row,"type")));
      }
    } else {
      const seasonMatch=safeHtml.match(/<div\b[^>]*class=["'][^"']*\bseason-dropdown\b[^"']*["'][^>]*>[\s\S]{0,800}?<span\b[^>]*>\s*Season\s+(\d{1,3})\s*\(/i);
      const season=seasonMatch?Number(seasonMatch[1]):1;
      const list=safeHtml.match(/<div\b[^>]*class=["'][^"']*\bde-eps\b[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/i)?.[1]||"";
      for(const [,row] of list.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a\s*>/gi)){
        const t=field(row,"ep-name"),n=t.match(/^Episode\s+(\d{1,5})$/i)?.[1];
        if(n)add(n,t,season,false);
      }
    }
    if(!result.size)throw new Error("Episode metadata not qualified: no readable episode list");
    return [...result.values()].sort((a,b)=>a.season-b.season||a.number-b.number||((a.episodeEnd||a.number)-(b.episodeEnd||b.number)));
  };

  globalThis.extractStreamUrl = async function () { throw new Error("LMANIME has no qualified native playback route in this alpha."); };
})((...args) => fetchv2(...args));
