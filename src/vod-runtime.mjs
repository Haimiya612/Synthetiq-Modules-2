export function installVod(config) {
  "use strict";
  const catalog=config.titles;
  const titleMap=Object.create(null),episodeMap=Object.create(null);
  const base=config.baseUrl.replace(/\/$/,"");
  const fold=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  const validId=s=>typeof s==="string"&&/^[a-z0-9][a-z0-9-]{0,100}$/.test(s);
  function subtitleOK(t){return t&&typeof t.url==="string"&&/^https:\/\/[a-z0-9.-]+\/[^\s\\#]*$/i.test(t.url)&&(config.allowedSubtitleOrigins||[]).some(origin=>t.url.startsWith(origin+"/"))&&["srt","vtt"].includes(t.format)&&typeof t.label==="string"&&typeof t.language==="string";}
  function sourceOK(s){return s&&typeof s.url==="string"&&/^https:\/\/[a-z0-9.-]+\/[^\s\\#]*$/i.test(s.url)&&config.allowedOrigins.some(origin=>s.url.startsWith(origin+"/"))&&["mp4","hls"].includes(s.type)&&["original","sub","dub","softsub"].includes(s.language)&&(!s.subtitles||(Array.isArray(s.subtitles)&&s.subtitles.length<=24&&s.subtitles.every(subtitleOK)));}
  for(const t of catalog){
    if(!validId(t.id)||titleMap[t.id]||!["movie","series","anime","collection"].includes(t.kind)||!Array.isArray(t.episodes)||!t.episodes.length)throw Error("Invalid title config");
    titleMap[t.id]=t;
    for(const ep of t.episodes){
      if(!validId(ep.id)||episodeMap[ep.id]||!Number.isFinite(ep.number)||ep.number<0||!Array.isArray(ep.sources)||!ep.sources.length||ep.sources.some(s=>!sourceOK(s)))throw Error("Invalid episode config");
      episodeMap[ep.id]={title:t,episode:ep};
    }
  }
  function ref(kind,id){return base+"/#"+kind+"="+id;}
  function parseRef(value,kind){
    const raw=String(value==null?"":value).trim(), prefix=base+"/#"+kind+"=";
    const id=raw.startsWith(prefix)?raw.slice(prefix.length):raw;
    if(!validId(id))throw Error("Unknown "+kind+" reference");
    return id;
  }
  function findTitle(value){const t=titleMap[parseRef(value,"title")];if(!t)throw Error("Unknown title");return t;}
  function findEpisode(value){
    const raw=String(value==null?"":value).trim();
    if(raw.startsWith(base+"/#title=")||titleMap[raw]){const t=findTitle(raw);if(t.episodes.length===1)return t.episodes[0];throw Error("Select an episode");}
    const e=episodeMap[parseRef(raw,"episode")];if(!e)throw Error("Unknown episode");return e.episode;
  }
  function card(t){return {id:t.id,title:t.title,href:ref("title",t.id),image:t.image||"",description:t.description,metadataKind:t.kind==="collection"?"series":t.kind};}
  function details(t){return {...card(t),year:t.year,genres:t.genres||[],description:t.description+"\n\n"+t.attribution+"\n"+t.license,license:t.license,sourceUrl:t.sourcePage};}
  let active=0;const queue=[];
  async function acquire(){if(active<config.maxConcurrentRequests){active++;return;}await new Promise(r=>queue.push(r));}
  function release(){const next=queue.shift();if(next)next();else active--;}
  function errorStatus(status){const e=Error("HTTP "+status);e.status=Number(status);return e;}
  function header(response,name){const h=response.headers;if(!h)return "";if(typeof h.get==="function")return String(h.get(name)||"");const key=Object.keys(h).find(k=>k.toLowerCase()===name.toLowerCase());return key?String(h[key]):"";}
  async function responseBytes(response){
    if(typeof response.arrayBuffer==="function"){
      try{return new Uint8Array(await response.arrayBuffer());}catch(_){}
    }
    let body;
    if(typeof response.body==="string")body=response.body;
    else if(typeof response.text==="function")body=await response.text();
    if(typeof body!=="string")throw Error("Missing binary response body");
    return Uint8Array.from(body,c=>c.charCodeAt(0)&255);
  }
  async function request(source){
    await acquire();
    try{
      const max=source.type==="mp4"?65536:2000000;
      const headers=source.type==="mp4"?{Range:"bytes=0-65535",Accept:"video/mp4,application/octet-stream;q=0.8"}:{Accept:"application/vnd.apple.mpegurl,application/x-mpegURL,*/*;q=0.1"};
      const r=typeof globalThis.fetchv2==="function"?await globalThis.fetchv2(source.url,headers,"GET",null,{followRedirects:false,maxBytesHint:max,timeoutMs:config.timeoutMs}):await globalThis.fetch(source.url,{method:"GET",headers,redirect:"error"});
      if(!r)throw Error("Empty response");
      if(r.ok===false||r.status!=null&&(r.status<200||r.status>=300))throw errorStatus(r.status);
      if(r.url&&r.url!==source.url)throw Error("Unexpected redirect");
      if(/text\/html/i.test(header(r,"content-type")))throw Error("HTML is not media");
      if(source.type==="mp4"){
        const bytes=await responseBytes(r);
        if(bytes.length<16||bytes.length>max)throw Error("Invalid bounded MP4 response");
        const box=String.fromCharCode(bytes[4],bytes[5],bytes[6],bytes[7]);
        if(box!=="ftyp")throw Error("MP4 signature missing");
      }else{
        let text=typeof r.text==="function"?await r.text():r.body;
        if(typeof text!=="string"||text.length>max)throw Error("Invalid HLS body");
        text=text.replace(/^\uFEFF/,"").trim();
        if(!/^#EXTM3U(?:\r?\n|$)/.test(text)||!/^#EXT-X-(?:STREAM-INF|TARGETDURATION):/m.test(text)||/^#EXT-X-(?:SESSION-)?KEY:(?!METHOD=NONE(?:,|$))/mi.test(text))throw Error("Expected clear HLS playlist");
        const lines=text.split(/\r?\n/).map(x=>x.trim());
        if(!lines.some((line,i)=>/^#EXT-X-STREAM-INF:|^#EXTINF:/.test(line)&&lines[i+1]&&!/^(?:#|<|javascript:|data:|file:|http:)/i.test(lines[i+1])))throw Error("No usable HLS URI");
      }
      return true;
    }finally{release();}
  }
  function language(value){const l=fold(value);if(l==="dub"||l==="english"||l==="en")return "dub";if(l==="softsub")return "softsub";if(l==="sub")return "sub";return "original";}
  function candidates(ep,lang){
    const want=language(lang);
    const exact=ep.sources.filter(s=>s.language===want);
    if(exact.length)return exact;
    // Original audio is a compatibility choice only for sub/original requests,
    // never a fabricated dub or a claim that subtitles exist.
    if(want==="softsub")return ep.sources.filter(s=>s.language==="original"&&s.subtitles&&s.subtitles.length);
    return want==="sub"||want==="original"?ep.sources.filter(s=>s.language==="original"):[];
  }
  globalThis.searchResults=async function(query){
    const q=fold(query);return catalog.filter(t=>!q||fold([t.title,t.description,t.year,...(t.aliases||[]),...(t.genres||[])].join(" ")).includes(q)).slice(0,config.homeMaxResults).map(card);
  };
  globalThis.extractDetails=async function(value){return details(findTitle(value));};
  globalThis.extractEpisodes=async function(value){return findTitle(value).episodes.slice().sort((a,b)=>a.number-b.number).map(ep=>({id:ep.id,number:ep.number,title:ep.title,href:ref("episode",ep.id),subAvailable:ep.sources.some(s=>["original","sub","softsub"].includes(s.language)),dubAvailable:ep.sources.some(s=>s.language==="dub"),softSubAvailable:ep.sources.some(s=>s.language==="softsub"||(s.subtitles&&s.subtitles.length))}));};
  globalThis.extractStreamUrl=async function(value,lang){
    const ep=findEpisode(value),sources=candidates(ep,lang);
    if(!sources.length)throw Error("Requested audio or subtitle variant unavailable");
    const failures=[];
    for(const s of sources){
      try{await request(s);return{streams:[s.label,s.url],headers:{},streamType:s.type,...(s.subtitles&&s.subtitles.length?{subtitles:s.subtitles.map(t=>({...t}))}:{})};}
      catch(e){if([401,403,429,451].includes(e.status))throw Error("Media access denied (HTTP "+e.status+")");failures.push(s.label+": "+String(e.message||e));}
    }
    throw Error("No verified native media: "+failures.join("; "));
  };
}
