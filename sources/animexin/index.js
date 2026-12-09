(function install(request, C) {
  "use strict";
  const {origin,name,kind,path,home,queryPrefix}=C;
  const limit=1048576;
  const blocked=/^(?:wp-admin|wp-json|wp-content|wp-includes|login|register|search|anime|random|about-us|support-us|privacy-policy|terms-of-service|contact|dmca|feed|category|tag|author|page|schedule|genres|anime-list|anime-lists|privacy|terms|copyright|donate|faq|watch|download)(?:\/|$)/i;
  const entities={amp:"&",quot:'"',apos:"'",lt:"<",gt:">",nbsp:" "};
  function plain(v) {
    if(typeof v!=="string")return "";
    return v.replace(/<[^>]*>/g," ").replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi,(w,k)=>{
      if(!k.startsWith("#"))return entities[k.toLowerCase()]??w;
      const hex=k[1].toLowerCase()==="x", n=Number.parseInt(k.slice(hex?2:1),hex?16:10);
      return n>=32&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):"";
    }).replace(/\s+/g," ").trim();
  }
  function attr(tag,key){
    const m=tag.match(new RegExp("(?:^|\\s)"+key+"\\s*=\\s*([\"'])([\\s\\S]*?)\\1","i"));
    return m?plain(m[2]):"";
  }
  function titleRef(v){
    if(typeof v!=="string")return "";
    if(v.startsWith("/")&&!v.startsWith("//"))v=origin+v;
    if(!v.startsWith(origin+"/"))return "";
    const p=v.slice(origin.length+1);
    if(p.length>200||/(?:^|[-/])(?:episode|ep|watch|download)(?:[-/]\d|\/)/i.test(p))return "";
    const slug="[a-z\\d][a-z\\d-]{0,179}";
    if(path==="root"){
      if(!(new RegExp("^(?:anime/)?"+slug+"/$")).test(p)||blocked.test(p.replace(/^anime\//,"")))return "";
    }else if(path==="movie"){
      if(!/^movie\/[a-z\d][a-z\d-]{0,169}-\d{1,12}$/.test(p))return "";
    }else if(!(new RegExp("^"+path+"/"+slug+"/$")).test(p))return "";
    return v;
  }
  function poster(v){
    if(typeof v!=="string"||v.length>440||/[\\\s?#]/.test(v.split("?")[0]))return "";
    const own=origin+"/";
    if(v.startsWith(own)){
      const p=v.slice(own.length);
      const rules=kind==="bae"?/^images\/(?:posters|backdrops)\/\d{4}\/\d{2}\/[a-z\d._%-]+\.(?:jpg|jpeg|webp|png)$/i:/^wp-content\/uploads\/\d{4}\/\d{2}\/[^/?#\\]+\.(?:jpg|jpeg|webp|png)$/i;
      return rules.test(p)?v:"";
    }
    if(C.path==="anime"&&/^https:\/\/i[012]\.wp\.com\/animekhor\.org\/wp-content\/uploads\/\d{4}\/\d{2}\/[^/?#\\]+\.(?:jpg|jpeg|png|webp)(?:\?resize=\d{1,4},\d{1,4})?$/i.test(v))return v;
    return "";
  }
  async function read(p){
    const url=origin+p;
    const r=await request(url,{Accept:"text/html"},"GET",null,{followRedirects:false,maxBytesHint:limit});
    if(!r?.ok||r.bodyDropped||(r.finalUrlKnown&&r.finalUrl!==url))throw new Error(name+" metadata unavailable (HTTP "+(r?.status||0)+")");
    const html=await r.text();
    if(typeof html!=="string"||html.length>limit)throw new Error(name+" response exceeds metadata limit");
    if(/<title>\s*(?:Just a moment|One moment|Access denied)|id=["']challenge-form/i.test(html))throw new Error(name+" requires verification");
    return html;
  }
  function cards(html, isSearch){
    const out=new Map();
    function put(href,title,img){
      href=titleRef(href);title=plain(title);
      if(!href||!title||title.length>240||/^(?:watch now|movie details|more info|slider)$/i.test(title))return;
      const prev=out.get(href);
      if(!prev||(!prev.image&&img))out.set(href,{id:href,href,title,image:poster(img)||prev?.image||""});
    }
    if(kind==="wp"){
      for(const [,tag,body] of html.matchAll(/(<article\b[^>]*>)([\s\S]*?)<\/article\s*>/gi)){
        if(!attr(tag,"class").split(/\s+/).includes("bs"))continue;
        const a=body.match(/<a\b[^>]*>/i)?.[0]||"";
        if(attr(a,"itemprop")!=="url")continue;
        const status=plain(body.match(/<span\b[^>]*class=["']epx["'][^>]*>([\s\S]*?)<\/span>/i)?.[1]);
        const title=plain(body.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1]);
        if(/^(?:ep(?:isode)?\s*\d)/i.test(status)||/\bepisode\s+\d+\b/i.test(title)||/class=["'][^"']*\btypez Comic\b/i.test(body))continue;
        const img=body.match(/<img\b[^>]*>/i)?.[0]||"";
        put(attr(a,"href"),title,attr(img,"data-src")||attr(img,"src"));
        if(out.size>=100)break;
      }
    }else{
      for(const [,tag,body] of html.matchAll(/(<a\b[^>]*>)([\s\S]*?)<\/a\s*>/gi)){
        const href=titleRef(attr(tag,"href"));
        if(!href)continue;
        const img=body.match(/<img\b[^>]*>/i)?.[0]||"";
        const declared=attr(tag,"title"),alt=attr(img,"alt");
        if(kind==="drama"){
          const heading=plain(body.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1]);
          const txt=plain(body);
          if(isSearch&&(!heading||!attr(tag,"class").split(/\s+/).includes("img")))continue;
          if(!isSearch&&!heading&&(!declared||txt!==declared))continue;
          put(href,heading||declared,attr(img,"data-original")||attr(img,"src"));
        }else if(img&&alt){
          put(href,alt,attr(img,"src"));
        }else if(declared&&plain(body)===declared){
          put(href,declared,"");
        }
        if(out.size>=100)break;
      }
    }
    return [...out.values()];
  }
  const known=new Map();
  function remember(items){for(const i of items){known.delete(i.href);known.set(i.href,i);}while(known.size>250)known.delete(known.keys().next().value);return items;}
  let memo,flight;
  async function latest(){
    if(memo&&memo.until>Date.now())return memo.items;
    if(flight)return flight;
    flight=(async()=>{const items=remember(cards(await read(home),false));if(!items.length)throw Error(name+" catalogue markup unavailable");memo={items,until:Date.now()+180000};return items;})();
    try{return await flight;}finally{flight=undefined;}
  }
  globalThis.searchResults=async function(query){
    if(typeof query!=="string"||!query.trim()||query.length>120)return [];
    const q=query.trim(),html=await read(queryPrefix+encodeURIComponent(q));
    const words=q.toLowerCase().split(/\s+/);
    const items=remember(cards(html,true));
    if(!items.length&&!/no (?:results|posts|anime|series|matches)|nothing found|not found|no result|not match/i.test(html))throw Error(name+" search markup unavailable");
    return items.filter(x=>words.every(w=>x.title.toLowerCase().includes(w))).slice(0,30);
  };
  globalThis.discoveryHome=async function(){
    return {sections:[{id:C.slug+"-catalogue",title:"Browse "+name,style:"hero",items:(await latest()).slice(0,8)}]};
  };
  globalThis.extractDetails=async function(ref){
    const href=titleRef(ref);
    if(!href||href!==ref)throw Error("Unknown "+name+" title reference");
    if(path==="root"&&!known.has(href))throw Error(name+" title must first be discovered through search or catalogue");
    const html=await read(href.slice(origin.length));
    const heading=kind==="wp"?html.match(/<h1\b[^>]*\bclass=["'][^"']*\bentry-title\b[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i):html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
    const title=plain(heading?.[1]);
    if(!title||title.length>240||/\bepisode\s+\d+\b/i.test(title))throw Error(name+" title metadata unavailable");
    const meta=[...html.matchAll(/<meta\b[^>]*>/gi)].map(m=>m[0]);
    const og=key=>attr(meta.find(t=>attr(t,"property")===key)||"","content");
    let image=poster(og("og:image"))||known.get(href)?.image||"";
    const fields={}, genres=[];
    if(kind==="wp"){
      const block=html.match(/<div\b[^>]*class=["']spe["'][^>]*>([\s\S]*?)<\/div>/i)?.[1]||"";
      for(const m of block.matchAll(/<span\b[^>]*>\s*<b>([^<]+)<\/b>([\s\S]*?)<\/span>/gi))fields[plain(m[1]).replace(/:$/,"")]=plain(m[2]);
      const gen=html.match(/<div\b[^>]*class=["']genxed["'][^>]*>([\s\S]*?)<\/div>/i)?.[1]||"";
      for(const m of gen.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi))genres.push(plain(m[1]));
    }else if(kind==="drama"){
      const block=html.match(/<div\b[^>]*class=["']details["'][^>]*>([\s\S]*?)<div\b[^>]*class=["'](?:slider-star|list-episode)[^"']*["']/i)?.[1]||html;
      const img=block.match(/<img\b[^>]*>/i)?.[0]||"";
      image=poster(attr(img,"src"))||image;
      for(const m of block.matchAll(/<p\b[^>]*>\s*<span\b[^>]*>([^<]+)<\/span>([\s\S]*?)<\/p>/gi)){
        const key=plain(m[1]).replace(/:$/,"").trim(),value=plain(m[2]);
        fields[key]=value;
        if(key==="Genre")for(const a of m[2].matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi))genres.push(plain(a[1]));
      }
    }else{
      const ep=og("og:description").match(/^\s*(\d{1,5}) Episodes?,\s*(Completed|Ongoing)\b/i);
      if(ep){fields.Episodes=ep[1];fields.Status=ep[2];}
      for(const [,tag,body] of html.matchAll(/(<a\b[^>]*>)([\s\S]*?)<\/a>/gi)){
        if(attr(tag,"href").startsWith(origin+"/browse?genre="))genres.push(plain(body));
        if(genres.length>=16)break;
      }
    }
    const description=["Public catalogue and episode metadata; native playback is unavailable.",...["Status","Released","Duration","Country","Type","Season","Episodes","Original Network","Network","Studio"].filter(k=>fields[k]).map(k=>k+": "+fields[k].slice(0,120))].join("\n");
    return {id:href,href,title,image,genres:[...new Set(genres.filter(x=>x&&x.length<=80))].slice(0,16),description};
  };

  // Public episode metadata only. Internal references cannot be resolved as media.
  globalThis.extractEpisodes = async function (ref) {
    if (!(typeof ref === 'string' && !!ref && titleRef(ref) === ref)) throw new Error("Unknown title reference");
    if (!ref.startsWith(origin+"/anime/") && !known.has(ref)) throw new Error("Title must first be discovered through search or catalogue");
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
        const explicit=Number(t.match(/\bSeason\s+(\d{1,3})\b/i)?.[1]||plain(safeHtml.match(/<h1\b[^>]*>([\s\S]{1,500}?)<\/h1>/i)?.[1]).match(/\bSeason\s+(\d{1,3})\b/i)?.[1]||1);
        add(n,t,explicit>0?explicit:1,/\bsub(?:title|bed)?s?\b/i.test(t+" "+field(row,"epl-sub")));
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

  globalThis.extractStreamUrl=async()=>{throw Error(name+" native playback is not qualified in this alpha.");};
})((...args)=>fetchv2(...args), {"slug":"animexin","name":"AnimeXin","origin":"https://animexin.dev","kind":"wp","path":"root","home":"/anime/?status=&type=&order=update","queryPrefix":"/?s="});
