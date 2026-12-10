// Source-neutral adapter for a provider's explicitly authorized JSON contract.
// No provider URLs, credentials, embedded-player extraction, or guessed identifiers.
export function installPartnerAnime(config) {
  "use strict";
  const fail=message=>{throw Error(message);};
  const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
  const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
  const id=x=>typeof x==="string"&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(x);
  const string=(x,max)=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
  const allowed=(url,origins)=>typeof url==="string"&&url.length<=4096&&/^https:\/\/[a-z0-9.-]+(?::443)?\/[^\s\\#]*$/i.test(url)&&!/%(?:0a|0d|5c)/i.test(url)&&Array.isArray(origins)&&origins.some(origin=>url.startsWith(origin+"/"));
  const validOrigin=x=>typeof x==="string"&&/^https:\/\/[a-z0-9.-]+(?::443)?$/i.test(x);
  const cap=config.caps;
  if(!cap||!Number.isInteger(cap.maxResponseBytes)||cap.maxResponseBytes<16384||cap.maxResponseBytes>5242880||!Number.isInteger(cap.timeoutMs)||cap.timeoutMs<500||cap.timeoutMs>30000||!Number.isInteger(cap.maxConcurrentRequests)||cap.maxConcurrentRequests<1||cap.maxConcurrentRequests>8||!Number.isInteger(cap.homeMaxResults)||cap.homeMaxResults<1||cap.homeMaxResults>120)fail("Invalid runtime caps");
  for(const k of ["apiOrigins","mediaOrigins","captionOrigins"]){if(!Array.isArray(config[k])||config[k].some(x=>!validOrigin(x)))fail("Invalid approved origins");}
  if(!allowed(config.catalogueUrl,config.apiOrigins)||!validOrigin(config.identityOrigin))fail("Invalid catalogue or identity origin");
  const ttl=config.catalogueTtlMs===undefined?60000:config.catalogueTtlMs;
  if(!Number.isInteger(ttl)||ttl<0||ttl>300000)fail("Invalid cache lifetime");
  // Only explicitly permitted non-secret playback headers. Never inherit API headers.
  function playbackHeaders(input,policy){
    if(input===undefined)return {};
    if(!object(input))fail("Invalid playback headers");
    const result={};
    for(const [name,value] of Object.entries(input)){
      const lower=name.toLowerCase();
      if(!["referer","origin","user-agent"].includes(lower)||!object(policy)||!own(policy,lower)||policy[lower]!==value||typeof value!=="string"||/[\r\n]/.test(value)||Object.keys(result).some(k=>k.toLowerCase()===lower))fail("Unapproved playback header");
      result[name]=value;
    }
    return result;
  }
  let active=0;const waiting=[];
  async function acquire(){if(active<cap.maxConcurrentRequests){active++;return;}if(waiting.length>=16)fail("Provider request queue full");await new Promise(resolve=>waiting.push(resolve));}
  function release(){const next=waiting.shift();if(next)next();else active--;}
  async function json(url){
    if(!allowed(url,config.apiOrigins))fail("Unapproved API URL");
    await acquire();
    try{
      const response=await globalThis.fetchv2(url,{Accept:"application/json"},"GET",null,{followRedirects:false,maxBytesHint:cap.maxResponseBytes,timeoutMs:cap.timeoutMs});
      if(!response||response.status===0)fail("Provider transport failed");
      if(!Number.isInteger(response.status)||response.status<200||response.status>=300||response.ok===false)fail("Provider HTTP "+(Number.isInteger(response.status)?response.status:"unknown"));
      if(response.bodyDropped||Number(response.bodyBytes)>cap.maxResponseBytes)fail("Provider body exceeds limit");
      if(response.finalUrlKnown===true&&response.finalUrl!==url)fail("Unexpected provider redirect");
      const contentType=String(response.contentType||Object.entries(response.headers||{}).find(([k])=>k.toLowerCase()==="content-type")?.[1]||"");
      if(!/^application\/(?:json|[a-z0-9.+-]+\+json)(?:\s*;|$)/i.test(contentType))fail("Expected JSON response");
      if(typeof response.body==="string"&&response.body.length>cap.maxResponseBytes)fail("Provider body exceeds limit");
      try{return await response.json();}catch(_){fail("Malformed provider JSON");}
    }finally{release();}
  }
  const base=config.identityOrigin+"/#anime-partner/";
  const titleRef=t=>base+"title/"+t.id;
  const episodeRef=(t,e)=>base+"episode/"+t.id+"/"+e.id;
  function normalize(payload){
    if(!object(payload)||payload.schemaVersion!==1||!Array.isArray(payload.titles)||payload.titles.length>1000)fail("Invalid catalogue");
    const seen=new Set(),titles=[];
    for(const t of payload.titles){
      if(!object(t)||!id(t.id)||seen.has(t.id)||!string(t.title,300)||!Array.isArray(t.episodes)||t.episodes.length>2000)fail("Invalid title");
      seen.add(t.id);
      // Explicitly rated, non-adult entries only; unknown rating is not a pass.
      if(t.adult!==false||!["G","PG","PG-13","TV-Y","TV-Y7","TV-G","TV-PG","TV-14"].includes(t.rating))continue;
      const epIds=new Set(),numbers=new Set(),episodes=[];
      for(const e of t.episodes){
        if(!object(e)||!id(e.id)||epIds.has(e.id)||!Number.isInteger(e.season)||e.season<1||!Number.isFinite(e.number)||e.number<=0||numbers.has(e.season+":"+e.number)||!object(e.variants))fail("Invalid episode");
        epIds.add(e.id);numbers.add(e.season+":"+e.number);
        const variants={};
        for(const lane of Object.keys(e.variants)){
          if(!["sub","dub"].includes(lane)||!allowed(e.variants[lane],config.apiOrigins))fail("Invalid episode variant");
          variants[lane]=e.variants[lane];
        }
        if(!Object.keys(variants).length)continue;
        episodes.push({id:e.id,season:e.season,number:e.number,title:string(e.title,300)?e.title:"Episode "+e.number,variants});
      }
      if(episodes.length)titles.push({id:t.id,title:t.title,description:typeof t.description==="string"?t.description.slice(0,4000):"",episodes:episodes.sort((a,b)=>a.season-b.season||a.number-b.number)});
    }
    return titles;
  }
  let cached=null,pending=null,expires=0;
  async function catalogue(){
    if(cached&&Date.now()<expires)return cached;
    if(pending)return pending;
    const task=(async()=>{const result=normalize(await json(config.catalogueUrl));cached=result;expires=Date.now()+ttl;return result;})();
    pending=task;try{return await task;}finally{if(pending===task)pending=null;}
  }
  const card=t=>({id:titleRef(t),href:titleRef(t),title:t.title,image:"",metadataKind:"anime"});
  async function findTitle(ref){const t=(await catalogue()).find(row=>titleRef(row)===ref);if(!t)fail("Unknown title reference");return t;}
  async function findEpisode(ref){for(const t of await catalogue())for(const e of t.episodes)if(episodeRef(t,e)===ref)return {t,e};fail("Unknown episode reference");}
  globalThis.searchResults=async function(query){
    const q=String(query||"").trim().toLowerCase();
    if(!q)return [];
    return (await catalogue()).filter(t=>t.title.toLowerCase().includes(q)).slice(0,cap.homeMaxResults).map(card);
  };
  globalThis.extractDetails=async function(ref){const t=await findTitle(ref);return {...card(t),description:t.description};};
  globalThis.extractEpisodes=async function(ref){const t=await findTitle(ref);return t.episodes.map(e=>({number:e.number,seasonNumber:e.season,href:episodeRef(t,e),title:"S"+e.season+" · "+e.title,subAvailable:own(e.variants,"sub"),dubAvailable:own(e.variants,"dub")}));};
  globalThis.discoveryHome=async function(){const rows=await catalogue();return {sections:[{id:"catalogue",title:"Anime catalogue",style:"row",items:rows.slice(0,Math.min(30,cap.homeMaxResults)).map(card)}]};};
  globalThis.discoveryFeed=async function(feedId,page){if(feedId!=="catalogue"||!Number.isInteger(page)||page<1||page>1000)fail("Unknown feed or page");const rows=await catalogue(),start=(page-1)*30;return {items:rows.slice(start,start+30).map(card),page,hasMore:start+30<rows.length};};
  globalThis.extractStreamUrl=async function(ref,language,bypassCache){
    const {t,e}=await findEpisode(ref);
    if(!["sub","dub"].includes(language)||!own(e.variants,language))fail("Requested audio unavailable");
    // Always resolve anew. No stream cache, no alternate episode or language substitution.
    const r=await json(e.variants[language]);
    if(!object(r)||r.titleId!==t.id||r.episodeId!==e.id||r.language!==language||r.isLive!==false||!["hls","mp4"].includes(r.streamType)||!allowed(r.url,config.mediaOrigins))fail("Mismatched or unapproved media");
    const headers=playbackHeaders(r.headers,config.mediaHeaderPolicy);
    const subtitles=r.subtitles===undefined?[]:r.subtitles;
    if(!Array.isArray(subtitles)||subtitles.length>24)fail("Invalid captions");
    const seenTracks=new Set();
    const tracks=subtitles.map(s=>{
      if(!object(s)||!allowed(s.url,config.captionOrigins)||!string(s.label,120)||typeof s.lang!=="string"||!/^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(s.lang)||s.kind!=="subtitles"||seenTracks.has(s.url))fail("Invalid captions");
      seenTracks.add(s.url);
      return {url:s.url,label:s.label,lang:s.lang,kind:"subtitles",headers:playbackHeaders(s.headers,config.captionHeaderPolicy)};
    });
    return {url:r.url,streamType:r.streamType,headers,subtitles:tracks,isLive:false};
  };
}
