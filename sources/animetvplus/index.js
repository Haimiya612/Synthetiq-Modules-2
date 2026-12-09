(function install(request){
  "use strict";
  const origin="https://animetvplus.com",old="https://animetvplus.xyz",limit=1572864;
  const titlePath=/^\/anime\/[a-z\d][a-z\d-]{1,179}$/;
  function reference(v){
    if(typeof v!=="string")return "";
    const path=v.startsWith(origin+"/")?v.slice(origin.length):v.startsWith(old+"/")?v.slice(old.length):v;
    return titlePath.test(path)?origin+path:"";
  }
  const entities={amp:"&",quot:'"',apos:"'",lt:"<",gt:">",nbsp:" "};
  function plain(v){
    return typeof v==="string"?v.replace(/<[^>]*>/g," ").replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi,(all,key)=>{
      if(key[0]!=="#")return entities[key.toLowerCase()]??all;
      const hex=key[1].toLowerCase()==="x",n=Number.parseInt(key.slice(hex?2:1),hex?16:10);
      return n>=32&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):"";
    }).replace(/\s+/g," ").trim():"";
  }
  function attr(tag,key){
    const m=tag.match(new RegExp("(?:^|\\s)"+key+"\\s*=\\s*([\"'])([\\s\\S]*?)\\1","i"));
    return m?plain(m[2]):"";
  }
  function poster(v){return typeof v==="string"&&/^https:\/\/s4\.anilist\.co\/file\/anilistcdn\/media\/anime\/cover\/(?:medium|large)\/[a-z\d_-]{1,150}\.(?:jpg|jpeg|png|webp)$/i.test(v)?v:"";}
  async function read(path){
    const url=origin+path;
    const r=await request(url,{Accept:"text/html"},"GET",null,{followRedirects:false,maxBytesHint:limit});
    if(!r?.ok||r.bodyDropped||(r.finalUrlKnown&&r.finalUrl!==url))throw Error("animeTVplus page unavailable (HTTP "+(r?.status||0)+")");
    const html=await r.text();
    if(typeof html!=="string"||html.length>limit)throw Error("animeTVplus response limit");
    if(/<title>\s*(?:Just a moment|One moment|Access denied)|id=["']challenge-form/i.test(html))throw Error("animeTVplus requires verification");
    return html.replace(/<!--[\s\S]*?-->/g,"");
  }
  function cards(html){
    const out=new Map();
    for(const m of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)){
      const href=reference(m[1]);if(!href)continue;
      const tail=html.slice(m.index+m[0].length,m.index+m[0].length+2000);
      const img=tail.split(/<a\b|<\/a\s*>/i)[0].match(/<img\b[^>]*>/i)?.[0]||"";
      const title=attr(img,"alt"),image=poster(attr(img,"src"));
      if(!title||title.length>240||!image)continue;
      out.set(href,{id:href,href,title,image,poster:image,cover:image,imageUrl:image});
      if(out.size>=100)break;
    }
    return [...out.values()];
  }
  let memo,flight;
  async function home(){
    if(memo&&memo.until>Date.now())return memo.items;
    if(flight)return flight;
    flight=(async()=>{const items=cards(await read("/home"));if(!items.length)throw Error("animeTVplus catalogue markup unavailable");memo={items,until:Date.now()+180000};return items;})();
    try{return await flight;}finally{flight=undefined;}
  }
  globalThis.discoveryHome=async()=>({sections:[{id:"anime-catalogue",title:"Featured anime",style:"hero",items:(await home()).slice(0,8)}]});
  globalThis.searchResults=async function(q){
    if(typeof q!=="string"||!q.trim()||q.length>120)return [];
    const h=await read("/search?q="+encodeURIComponent(q.trim())),rows=cards(h);
    if(!rows.length&&!/no (?:results|anime|matches)|nothing found|not found/i.test(h))throw Error("animeTVplus search markup unavailable");
    return rows.slice(0,30);
  };
  globalThis.extractDetails=async function(ref){
    const href=reference(ref);if(!href||!/^https:\/\//.test(ref))throw Error("Unknown animeTVplus reference");
    const h=await read(href.slice(origin.length));
    for(const [,body] of h.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)){
      let d;try{d=JSON.parse(body)}catch{continue}
      if(!["TVSeries","Movie","TVSeason"].includes(d?.["@type"])||!reference(d.url)||reference(d.url)!==href)continue;
      const title=plain(d.name),image=poster(d.image);
      if(!title||title.length>240)continue;
      const episodeCount=Number.isSafeInteger(d.numberOfEpisodes)&&d.numberOfEpisodes>0?d.numberOfEpisodes:undefined;
      return {id:href,href,title,image,poster:image,cover:image,imageUrl:image,description:plain(d.description).slice(0,1600),genres:Array.isArray(d.genre)?d.genre.map(plain).filter(Boolean).slice(0,16):[],mediaType:d["@type"]==="Movie"?"movie":"tv",...(episodeCount?{episodeCount}:{})};
    }
    throw Error("animeTVplus structured title metadata unavailable");
  };
  globalThis.extractEpisodes=async function(ref){if(!reference(ref))throw Error("Unknown animeTVplus reference");throw Error("Individual episode records are not exposed through the qualified public title interface.");};
  globalThis.extractStreamUrl=async function(){throw Error("Native playback is unavailable: no qualified native media interface.");};
})((...args)=>fetchv2(...args));
