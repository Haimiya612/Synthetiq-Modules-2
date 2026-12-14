// Server-only qualification client for AnimeDoc's documented v2 API.
// Never put the API key or signed media URLs in a public Player module.
import {pathToFileURL} from 'node:url';
const BASE='https://api.animedoc.cloud/api/v2/';
const ID=x=>typeof x==='string'&&/^[0-9]{1,32}$/.test(x);
const PATH=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,240}$/.test(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const title=x=>obj(x)&&ID(x.subjectId)&&PATH(x.detailPath)&&typeof x.title==='string'&&x.title.trim().length>0&&x.title.length<=400;
const fail=code=>{throw Error(code);};
const LIMIT=2*1024*1024;
async function boundedJSON(response){
  if(!response.body||!/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type')||''))fail('INVALID_CONTENT_TYPE');
  const reader=response.body.getReader(), chunks=[];let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>LIMIT){await reader.cancel();fail('BODY_LIMIT');}chunks.push(value);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
  finally{reader.releaseLock();}
}
export function createAnimeDocCheck({key,fetcher=fetch}={}){
  if(typeof key!=='string'||!key||key.length>512||/[^\x21-\x7e]/.test(key)||typeof fetcher!=='function')fail('INVALID_SERVER_CONFIGURATION');
  let busy=false;
  async function call(path,query={},body){
    if(busy)fail('REQUEST_IN_PROGRESS');busy=true;
    try{
      const url=new URL(path,BASE);url.search=new URLSearchParams(query).toString();
      const r=await fetcher(url.href,{method:body===undefined?'GET':'POST',headers:{'X-API-Key':key,Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(15000)});
      if(r.status===401||r.status===403)fail('ACCESS_DENIED');if(r.status===429)fail('QUOTA_EXCEEDED');if(r.status!==200)fail('HTTP_'+r.status);
      const data=await boundedJSON(r);if(!obj(data)||data.code!==0||!obj(data.data))fail('INVALID_RESPONSE');return data.data;
    }catch(e){if(/^(?:ACCESS_DENIED|QUOTA_EXCEEDED|HTTP_\d{3}|INVALID_RESPONSE|INVALID_CONTENT_TYPE|BODY_LIMIT)$/.test(e?.message||''))throw Error(e.message);fail('TRANSPORT_OR_JSON_ERROR');}
    finally{busy=false;}
  }
  function catalogue(data,page){
    if(!Array.isArray(data.items)||data.items.length>48||!obj(data.pager)||typeof data.pager.hasMore!=='boolean'||(data.pager.page!==undefined&&data.pager.page!==page))fail('CATALOGUE_SCHEMA');
    const seen=new Set();for(const t of data.items){if(!title(t)||seen.has(t.subjectId))fail('CATALOGUE_IDENTITY');seen.add(t.subjectId);}
    if(!data.items.length&&data.pager.hasMore)fail('EMPTY_NONTERMINAL_PAGE');return {page,hasMore:data.pager.hasMore,items:data.items.map(({subjectId,detailPath,title})=>({subjectId,detailPath,title}))};
  }
  return {
    async home(){const d=await call('anime/home/');if(!Array.isArray(d.banners)||!Array.isArray(d.rows)||d.rows.length>100||d.banners.length>100||d.banners.some(x=>!title(x)))fail('HOME_SCHEMA');const seen=new Set();return {banners:d.banners.length,rows:d.rows.map(r=>{if(!obj(r)||!PATH(r.id)||seen.has(r.id)||!Array.isArray(r.items)||r.items.length>200||r.items.some(x=>!title(x)))fail('HOME_SCHEMA');seen.add(r.id);return {id:r.id,count:r.items.length,hasBrowse:obj(r.browse)};})};},
    async browse(page=1){if(!int(page,1,100000))fail('INVALID_PAGE');return catalogue(await call('anime/browse/',{channelId:2,genre:'Anime',sort:'Latest',page,perPage:24}),page);},
    async search(keyword,page=1){if(typeof keyword!=='string'||!keyword.trim()||keyword.length>256||!int(page,1,100000))fail('INVALID_SEARCH');return catalogue(await call('anime/search/',{},{keyword:keyword.trim(),page,perPage:15,subjectType:0}),page);},
    async details({subjectId,detailPath}){if(!ID(subjectId)||!PATH(detailPath))fail('INVALID_TITLE');const d=await call('anime/detail/',{detailPath});if(!title(d.subject)||d.subject.subjectId!==subjectId||d.subject.detailPath!==detailPath||!Array.isArray(d.resource?.seasons)||d.resource.seasons.length>100)fail('DETAIL_IDENTITY');const seen=new Set();const seasons=d.resource.seasons.map(s=>{if(!obj(s)||!int(s.se,0,1000)||!int(s.maxEp,0,10000)||seen.has(s.se)||(s.se===0)!==(s.maxEp===0))fail('SEASON_SCHEMA');seen.add(s.se);return {se:s.se,maxEp:s.maxEp};});return {subjectId,detailPath,seasons};},
    async inspectEpisode({subjectId,detailPath,se,ep}){if(!ID(subjectId)||!PATH(detailPath)||!int(se,0,1000)||!int(ep,0,10000)||(se===0)!==(ep===0))fail('INVALID_EPISODE');const details=await this.details({subjectId,detailPath});if(!details.seasons.some(s=>s.se===se&&ep<=s.maxEp))fail('EPISODE_OUT_OF_RANGE');const d=await call('anime/media-sources/',{subjectId,detailPath,se,ep});if(d.resolved?.se!==se||d.resolved?.ep!==ep||d.resolved?.asked?.se!==se||d.resolved?.asked?.ep!==ep)fail('EPISODE_MISMATCH');if(typeof d.playable!=='boolean'||!Array.isArray(d.downloads)||d.downloads.length>50||!Array.isArray(d.captions)||d.captions.length>100)fail('MEDIA_SCHEMA');const qualities=[];for(const m of d.downloads){if(!obj(m)||typeof m.vipLocked!=='boolean')fail('MEDIA_SCHEMA');if(m.vipLocked||!m.url)continue;if(typeof m.url!=='string'||!int(m.resolution,1,8640))fail('MEDIA_SCHEMA');let u;try{u=new URL(m.url);}catch{fail('MEDIA_SCHEMA');}if(u.protocol!=='https:'||u.username||u.password||u.hash)fail('MEDIA_SCHEMA');if(m.codecName==='h264')qualities.push(m.resolution);}return {subjectId,detailPath,se,ep,providerReportsPlayable:d.playable,declaredH264Resolutions:[...new Set(qualities)].sort((a,b)=>b-a),captionCount:d.captions.length,actualAudio:'UNVERIFIED',nativePlayback:'NOT_TESTED'};}
  };
}
// CLI deliberately performs catalogue checks only. The optional media inspection
// requires an operator-cleared exact asset and is called explicitly by a server.
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{const c=createAnimeDocCheck({key:process.env.ANIMEDOC_API_KEY});const home=await c.home(),first=await c.browse(1);const second=first.hasMore?await c.browse(2):null;if(second&&second.items.some(x=>first.items.some(y=>x.subjectId===y.subjectId)))fail('PAGE_OVERLAP');console.log(JSON.stringify({home,firstCount:first.items.length,secondCount:second?.items.length??null,hasMore:second?.hasMore??first.hasMore,nativePlayback:'NOT_TESTED'},null,2));}catch(e){console.error(e.message);process.exitCode=1;}
}
