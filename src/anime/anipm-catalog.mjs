// Read-only partner catalogue. No stream extraction or playback URL generation.
const ORIGIN="https://ani.pm";
const API=ORIGIN+"/api/partner/v1";
const allowedRatings=new Set(["G","PG","PG-13","PG13","TV-Y","TV-Y7","TV-G","TV-PG","TV-14"]);
const deniedGenre=/^(?:hentai|ecchi|erotica|adult|pornography)$/i;
const isObject=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const text=(x,max=240)=>typeof x==="string"?x.trim().slice(0,max):"";
const safeID=x=>Number.isSafeInteger(x)&&x>0&&x<=2147483647;
function idFrom(value){
  const s=typeof value==="number"?String(value):typeof value==="string"?value:"";
  const match=s.match(/^(?:anipm:)?([1-9]\d{0,9})$/);
  if(!match||!safeID(Number(match[1])))throw Error("Invalid Ani.pm catalogue ID");
  return Number(match[1]);
}
function eligible(row){
  return isObject(row)&&row.adult===false&&allowedRatings.has(text(row.rating,24).toUpperCase())&&
    safeID(row.anilistId)&&!!text(row.title)&&Array.isArray(row.genres)&&
    row.genres.every(g=>typeof g==="string"&&!deniedGenre.test(g.trim()));
}
function title(row){
  if(!eligible(row))return null;
  return {id:"anipm:"+row.anilistId,anilistId:row.anilistId,title:text(row.title),
    nativeTitle:text(row.nativeTitle),metadataKind:row.format==="MOVIE"?"movie":"anime",
    year:Number.isInteger(row.year)&&row.year>=1900&&row.year<=2100?row.year:null,
    rating:text(row.rating,24),genres:row.genres.slice(0,20).map(g=>text(g,64)),
    description:text(row.synopsis,5000),
    episodeCounts:{total:safeID(row.episodes?.total)?row.episodes.total:0,sub:safeID(row.episodes?.sub)?row.episodes.sub:0,dub:safeID(row.episodes?.dub)?row.episodes.dub:0},
    metadataOnly:true};
}
function episodes(rows){
  if(!Array.isArray(rows)||rows.length>10000)throw Error("Invalid episode list");
  const result=[],seen=new Set();
  for(const ep of rows){
    if(!isObject(ep)||typeof ep.number!=="number"||!Number.isFinite(ep.number)||ep.number<0||ep.number>100000||seen.has(ep.number)||!isObject(ep.available))continue;
    const available={sub:ep.available.sub===true,dub:ep.available.dub===true,subHard:ep.available.subHard===true,dubHard:ep.available.dubHard===true};
    if(!available.sub&&!available.dub)continue;
    seen.add(ep.number);
    result.push({number:ep.number,title:text(ep.title)||"Episode "+ep.number,
      runtimeSeconds:Number.isFinite(ep.runtimeSeconds)&&ep.runtimeSeconds>0?Math.round(ep.runtimeSeconds):null,
      providerReportedAvailability:available,metadataOnly:true});
  }
  return result.sort((a,b)=>a.number-b.number);
}
export function createAniPmCatalog(requestJson,{ttlMs=60000,maxEntries=32,now=Date.now}={}){
  if(typeof requestJson!=="function")throw Error("JSON transport required");
  if(!Number.isInteger(maxEntries)||maxEntries<1||maxEntries>128||!Number.isFinite(ttlMs)||ttlMs<0||ttlMs>300000)throw Error("Invalid cache configuration");
  const cache=new Map(),pending=new Map(),queue=[];let active=0;
  async function acquire(){if(active<2){active++;return;}await new Promise(r=>queue.push(r));}
  function release(){const next=queue.shift();if(next)next();else active--;}
  async function get(path){
    const hit=cache.get(path);
    if(hit&&now()-hit.at<ttlMs){cache.delete(path);cache.set(path,hit);return hit.value;}
    if(pending.has(path))return pending.get(path);
    if(pending.size>=32)throw Error("Catalogue request queue full");
    const promise=(async()=>{
      await acquire();
      try{
        const response=await requestJson(API+path,{timeoutMs:15000,maxBytes:2000000});
        if(!isObject(response)||response.error||!Object.hasOwn(response,"data"))throw Error("Invalid partner API response");
        cache.delete(path);cache.set(path,{at:now(),value:response.data});
        while(cache.size>maxEntries)cache.delete(cache.keys().next().value);
        return response.data;
      }finally{release();}
    })();
    pending.set(path,promise);
    try{return await promise;}finally{pending.delete(path);}
  }
  function limitFrom(limit){return Number.isInteger(limit)?Math.max(1,Math.min(50,limit)):25;}
  function cards(rows,limit){
    if(!Array.isArray(rows)||rows.length>100)throw Error("Invalid title list");
    const seen=new Set(),out=[];
    for(const row of rows){const t=title(row);if(t&&!seen.has(t.id)){seen.add(t.id);out.push(t);if(out.length>=limit)break;}}
    return out;
  }
  async function home(limit=25){const n=limitFrom(limit);return cards(await get("/top?range=week&limit="+n+"&adult=0"),n);}
  async function search(query,limit=25){
    const q=typeof query==="string"?query.trim():"";
    if(!q)return home(limit);
    if(q.length<2||q.length>120)return [];
    const n=limitFrom(limit);
    return cards(await get("/titles?q="+encodeURIComponent(q)+"&limit="+n+"&adult=0"),n);
  }
  async function series(value){
    const id=idFrom(value),row=await get("/series/"+id+"?adult=0");
    if(!eligible(row)||row.anilistId!==id)throw Error("Title unavailable or excluded by catalogue safety filter");
    return {title:title(row),episodes:episodes(row.episodeList)};
  }
  return Object.freeze({home,search,series,async details(id){return (await series(id)).title;},async episodeList(id){return (await series(id)).episodes;}});
}
