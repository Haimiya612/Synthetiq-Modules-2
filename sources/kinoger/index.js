(function install(request){
  const origin="https://kinoger.bar",embed="https://devideosrc.co",cap=2097152;
  const entities={amp:"&",quot:'"',apos:"'",lt:"<",gt:">",nbsp:" ",ndash:"–",mdash:"—",ouml:"ö",auml:"ä",uuml:"ü",Ouml:"Ö",Auml:"Ä",Uuml:"Ü",szlig:"ß"};
  const decode=s=>String(s??"").replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(m,k)=>{if(k[0]!=="#")return entities[k]??m;const n=k[1].toLowerCase()==="x"?parseInt(k.slice(2),16):parseInt(k.slice(1),10);return n>=32&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):""});
  const plain=s=>decode(String(s??"").replace(/<[^>]*>/g," ")).replace(/\s+/g," ").trim();
  const attr=(tag,k)=>decode((tag||"").match(new RegExp("(?:^|\\s)"+k+"\\s*=\\s*([\"'])([\\s\\S]*?)\\1","i"))?.[2]||"");
  function absoluteOwn(value){
    const s=decode(value).trim();
    if(!s||/[\s\\\u0000-\u001f]/.test(s))return "";
    if(s.startsWith("//"))return s.startsWith("//kinoger.bar/")?"https:"+s:"";
    if(s.startsWith("/"))return origin+s;
    if(/^uploads\//i.test(s))return origin+"/"+s;
    return s.startsWith(origin+"/")?s:"";
  }
  function titleRef(value){
    const s=absoluteOwn(value);
    return /^https:\/\/kinoger\.bar\/\d{1,10}-[a-z0-9%-][a-z0-9%._-]{0,250}\.html$/i.test(s)&&!/%(?:2e|2f|5c)|\.\./i.test(s)?s:"";
  }
  const valid=s=>typeof s==="string"&&titleRef(s)===s;
  function image(value){
    const s=absoluteOwn(value);
    if(!s||/\.\.|%(?:2e|2f|5c)/i.test(s)||s.length>650)return "";
    return /^https:\/\/kinoger\.bar\/uploads\/[a-z0-9%._/-]+\.(?:jpg|jpeg|png|webp)(?:\?[a-z0-9_=&.%+-]{1,160})?$/i.test(s)?s:"";
  }
  function imageTag(tag){
    for(const key of ["data-src","data-lazy-src","data-original","data-lazy","src"]){
      const value=image(attr(tag,key));if(value)return value;
    }
    for(const key of ["data-srcset","srcset"]){
      for(const row of attr(tag,key).split(",")){
        const value=image(row.trim().split(/\s+/)[0]);if(value)return value;
      }
    }
    return "";
  }
  const recent=new Map();
  function remember(href,poster){if(!poster)return;recent.delete(href);recent.set(href,poster);while(recent.size>250)recent.delete(recent.keys().next().value)}
  function artwork(poster){return {image:poster,poster,cover:poster,thumbnail:poster,imageUrl:poster,posterUrl:poster,coverUrl:poster}}
  function mediaKind(title){return /\bStaffel\b|\bSeason\b/i.test(title)?"tv":"movie"}
  function meta(h,name){for(const [tag] of h.matchAll(/<meta\b[^>]*>/gi)){if(attr(tag,"property")===name||attr(tag,"name")===name)return plain(attr(tag,"content"))}return ""}
  async function read(url){if(!(url.startsWith(origin+"/")||/^https:\/\/devideosrc\.co\/movie\/tt\d{5,12}$/.test(url)))throw Error("Unapproved origin");const r=await request(url,{Accept:"text/html"},"GET",null,{followRedirects:false,maxBytesHint:cap});if(!r?.ok||r.bodyDropped||(r.finalUrlKnown&&r.finalUrl!==url))throw Error("KinoGer HTTP "+(r?.status||0));const h=await r.text();if(typeof h!=="string"||h.length>cap)throw Error("KinoGer response limit");if(/<title>\s*(?:Just a moment|Access denied)|id=["']challenge-form/i.test(h))throw Error("Browser verification required");return h.replace(/<!--[\s\S]*?-->/g,"").replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,"").replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi,"")}
  function cards(h){
    const out=new Map(),area=h.slice(Math.max(0,h.search(/id=["']dle-content["']/i)));
    for(const chunk of area.split(/<div\b[^>]*class=["'][^"']*\bshort\b[^"']*["'][^>]*>/i).slice(1)){
      const m=chunk.match(/<div\b[^>]*class=["'][^"']*\bbegin\b[^"']*["'][^>]*>[\s\S]*?(<a\b[^>]*>)([\s\S]*?)<\/a>/i);
      if(!m)continue;
      const href=titleRef(attr(m[1],"href")),title=plain(m[2]);if(!href||!title||title.length>240)continue;
      let poster="";
      for(const a of chunk.matchAll(/(<a\b[^>]*>)([\s\S]*?)<\/a>/gi)){
        if(titleRef(attr(a[1],"href"))!==href)continue;
        for(const [tag] of a[2].matchAll(/<img\b[^>]*>/gi)){poster=imageTag(tag);if(poster)break}
        if(poster)break;
      }
      poster=poster||out.get(href)?.image||recent.get(href)||"";
      remember(href,poster);
      const kind=mediaKind(title);
      out.set(href,{id:href,href,url:href,title,...artwork(poster),kind,mediaType:kind==="movie"?"movie":"tv",isMovie:kind==="movie"});
      if(out.size>=30)break;
    }
    return [...out.values()];
  }
  function detail(h,href){
    const title=plain(h.match(/<h1\b[^>]*id=["']news-title["'][^>]*>([\s\S]*?)<\/h1>/i)?.[1]);
    if(!title||title.length>240)throw Error("Title metadata unavailable");
    let poster="";
    const entry=h.match(/<div\b[^>]*class=["'][^"']*\bentry-image\b[^"']*["'][^>]*>[\s\S]*?<\/div>/i)?.[0]||"";
    for(const [tag] of entry.matchAll(/<img\b[^>]*>/gi)){poster=imageTag(tag);if(poster)break}
    if(!poster)poster=image(meta(h,"og:image"))||image(meta(h,"twitter:image"))||recent.get(href)||"";
    // Only use a legacy content image when linked to this exact title.
    if(!poster)for(const a of h.matchAll(/(<a\b[^>]*>)([\s\S]*?)<\/a>/gi)){
      if(titleRef(attr(a[1],"href"))!==href)continue;
      for(const [tag] of a[2].matchAll(/<img\b[^>]*>/gi)){poster=imageTag(tag);if(poster)break}
      if(poster)break;
    }
    remember(href,poster);
    const genres=[...h.matchAll(/<a\b[^>]*class=["'][^"']*\bcat-link\b[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)].map(m=>plain(m[1])).filter(Boolean).slice(0,12);
    const year=Number(title.match(/\((\d{4})\)\s*$/)?.[1]);
    const kind=isSeries(h,title)?"tv":"movie";
    return {id:href,href,url:href,title,...artwork(poster),description:meta(h,"og:description")||meta(h,"description"),genres,kind,mediaType:kind,isMovie:kind==="movie",...(year?{year}:{})};
  }
  const isSeries=(h,t)=>/\bStaffel\b/i.test(t)||/series-player-holder|ep-menu/i.test(h);
  function episodes(h,href,d){
    const out=new Map();
    for(const m of h.matchAll(/<li\b[^>]*id=["']serie-(\d{1,3})_(\d{1,4})["'][^>]*>/gi)){
      const s=+m[1],n=+m[2];if(!s||!n)continue;
      const ref=href+"#s"+s+"e"+n;
      out.set(s+"-"+n,{id:ref,number:n,season:s,href:ref,url:ref,title:"Episode "+n,mediaType:"tv",isMovie:false,subAvailable:false,dubAvailable:false,metadataOnly:true,...artwork(d.image)});
    }
    if(out.size)return [...out.values()].sort((a,b)=>a.season-b.season||a.number-b.number);
    if(isSeries(h,d.title))throw Error("Episode list unavailable");
    // Match the native movie convention; do not advertise an unverified playback route.
    const available=!!direct(h,origin);
    return [{id:href,number:1,season:1,href,url:href,title:d.title,isMovie:true,mediaType:"movie",subAvailable:available,dubAvailable:false,metadataOnly:!available,...artwork(d.image)}];
  }
  // Only literal first-party media, not obfuscated scripts, signed URL extraction or browser blobs.
  function direct(h,host){for(const m of h.matchAll(/(<video\b[^>]*>)([\s\S]*?)<\/video\s*>/gi)){if(/trailer|preview|sample|demo/i.test(attr(m[1],"id")+" "+attr(m[1],"class")))continue;for(const u of [attr(m[1],"src"),...[...m[2].matchAll(/<source\b[^>]*>/gi)].map(x=>attr(x[0],"src"))]){const full=u.startsWith("/")&&!u.startsWith("//")?host+u:u;if(!full.startsWith(host+"/")||!/^https:\/\/[a-z0-9.-]+\/[a-z0-9%._/-]+\.(?:m3u8|mp4)$/i.test(full)||full.includes("..")||/trailer|preview|sample|demo/i.test(full))continue;return {url:full,streamType:/\.m3u8$/i.test(full)?"hls":"mp4",headers:{},subtitles:[],isLive:false}}}return null}
  globalThis.searchResults=async function(q){if(typeof q!=="string"||!q.trim()||q.length>128)return [];const h=await read(origin+"/?do=search&subaction=search&story="+encodeURIComponent(q.trim())),rows=cards(h);if(!rows.length&&!/ergab\s+0\s+Treffer|keine\s+(?:Treffer|Ergebnisse)|nicht\s+gefunden/i.test(h))throw Error("Search results unavailable");return rows};
  globalThis.discoveryHome=async function(){return ({sections:[{id:"kinoger-recent",title:"Neu bei KinoGer",style:"hero",items:cards(await read(origin+"/")).slice(0,8)}]});};
  globalThis.extractDetails=async function(href){if(!valid(href))throw Error("Invalid reference");return detail(await read(href),href)};
  globalThis.extractEpisodes=async function(href){if(!valid(href))throw Error("Invalid reference");const h=await read(href);return episodes(h,href,detail(h,href))};
  globalThis.extractStreamUrl=async function(episodeHref){if(typeof episodeHref!=="string")throw Error("Invalid reference");const href=episodeHref.split("#")[0];if(!valid(href))throw Error("Invalid reference");if(href!==episodeHref)throw Error("Series native playback unavailable");const h=await read(href);if(isSeries(h,detail(h,href).title))throw Error("Exact episode required");const own=direct(h,origin);if(own)return own;const links=[...new Set([...h.matchAll(/<(?:iframe|a|div)\b[^>]*>/gi)].map(m=>attr(m[0],"src")||attr(m[0],"href")).filter(u=>/^https:\/\/devideosrc\.co\/movie\/tt\d{5,12}#?$/.test(u)).map(u=>u.replace(/#$/,"")))];if(links.length===1){const result=direct(await read(links[0]),embed);if(result)return result}throw Error("No supported direct HLS/MP4 stream; browser embed required")};
})((...args) => fetchv2(...args));
