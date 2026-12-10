export function installMorevna(config) {
  "use strict";
  const catalog=config.titles;
  const titleMap=Object.create(null),episodeMap=Object.create(null);
  const base=config.baseUrl.replace(/\/$/,"");
  const fold=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  const validId=s=>typeof s==="string"&&/^[a-z0-9][a-z0-9-]{0,100}$/.test(s);
  function subtitleOK(t){return t&&typeof t.url==="string"&&/^https:\/\/[a-z0-9.-]+\/[^\s\\#]*$/i.test(t.url)&&(config.allowedSubtitleOrigins||[]).some(origin=>t.url.startsWith(origin+"/"))&&["srt","vtt"].includes(t.format)&&typeof t.label==="string"&&typeof t.language==="string";}
  function sourceOK(s){return s&&typeof s.url==="string"&&/^https:\/\/[a-z0-9.-]+\/[^\s\\#]*$/i.test(s.url)&&config.allowedOrigins.some(origin=>s.url.startsWith(origin+"/"))&&s.type==="mp4"&&["original","sub","dub","softsub"].includes(s.language)&&(!s.subtitles||(Array.isArray(s.subtitles)&&s.subtitles.length<=24&&s.subtitles.every(subtitleOK)));}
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
  // Fixed, rights-cleared public files. The text-only Player bridge is not a binary decoder.
  // Media integrity is checked externally at release; the native player fetches bytes.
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
    const s=sources[0];
    return {url:s.url,streamType:"mp4",headers:{},isLive:false,
      subtitles:(s.subtitles||[]).map(t=>({url:t.url,label:t.label,lang:t.language,kind:"subtitles",headers:{},format:t.format}))};
  };
}
