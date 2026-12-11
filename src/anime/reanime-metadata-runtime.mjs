// Metadata-only device QA beta. No media resolver or playable episode routes.
function metadataWatchLink(html, ref){
  if(detailRef(ref)!==ref||!ref)throw Error('Invalid title reference');
  const slug=ref.slice((origin+'/details/').length);
  const candidates=new Set();
  for(const a of main(html).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)){
    if(text(a[2]).toLowerCase()!=='watch now')continue;
    const href=attr(a[1],'href');
    const m=/^(?:https:\/\/www\.re-anime\.live)?(\/watch\/([a-z0-9-]+)-episode-[1-9]\d*)$/.exec(href);
    if(m&&m[2]===slug&&m[1].length<=300)candidates.add(origin+m[1]);
  }
  if(candidates.size!==1)throw Error('No unambiguous public episode-list link');
  return [...candidates][0];
}
// Only explicit diagnostic metadata is retained; no raw bodies, URLs, headers or tokens.
const qaRef=origin+'/#runtime-qa';
const qaReports={home:null,search:null};
function qaCard(){return {id:qaRef,href:qaRef,title:'Runtime QA — open for report',image:''};}
function qaSection(){return {id:'runtime-qa',title:'Catalogue unavailable — diagnostic only',style:'row',items:[qaCard()]};}
function qaClass(error,report){
  if(report&&report.bridgeException)return 'BRIDGE_EXCEPTION';
  if(report&&report.status===0)return 'TRANSPORT_FAILED';
  if(report&&report.status>=300&&report.status<400)return 'REDIRECT';
  if(report&&report.status>=400)return 'HTTP_'+report.status;
  if(report&&report.dropped)return 'BODY_DROPPED';
  if(report&&report.bytes>2000000)return 'BODY_LIMIT';
  const message=error&&typeof error.message==='string'?error.message:'';
  if(message==='Provider access interstitial')return 'ACCESS_INTERSTITIAL';
  if(message==='Unexpected metadata redirect')return 'REDIRECT_MISMATCH';
  if(message==='Missing public page body')return 'MISSING_MAIN';
  if(message==='No recognized title sections')return 'NO_HOME_SECTIONS';
  if(message==='Invalid metadata document')return 'INVALID_BODY';
  if(message==='Missing or ambiguous search result count')return 'NO_SEARCH_COUNT';
  if(message==='Missing or ambiguous search result area')return 'NO_SEARCH_AREA';
  if(message==='Incomplete search result area')return 'INCOMPLETE_SEARCH_AREA';
  if(message==='Search result count does not match parsed cards')return 'SEARCH_CARD_MISMATCH';
  if(error&&error.name==='TypeError')return 'JS_TYPE_ERROR';
  return 'UNCLASSIFIED';
}
function qaMime(value){return typeof value==='string'&&/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(value.split(';')[0].trim())?value.split(';')[0].trim().slice(0,100):'unknown';}
async function qaFetch(...args){
  const stage=args[0]===origin+'/'?'home':args[0].startsWith(origin+'/search?q=')?'search':null;
  if(!stage)return fetchv2(...args);
  const report={status:null,bytes:null,dropped:false,mime:'unknown',bridgeException:false,outcome:'REQUEST'};
  qaReports[stage]=report;
  try{
    const r=await fetchv2(...args);
    if(r){report.status=Number.isInteger(r.status)?r.status:null;report.bytes=Number.isSafeInteger(r.bodyBytes)&&r.bodyBytes>=0?r.bodyBytes:null;report.dropped=r.bodyDropped===true;report.mime=qaMime(r.contentType);}
    return r;
  }catch(e){report.bridgeException=true;throw e;}
}
async function qaRun(stage,work){
  try{const result=await work();if(qaReports[stage])qaReports[stage].outcome='PASS';return result;}
  catch(e){const report=qaReports[stage]||{status:null,bytes:null,dropped:false,mime:'unknown'};report.outcome=qaClass(e,report);qaReports[stage]=report;throw Error('Metadata QA '+stage+': '+report.outcome);}
}
function qaDescription(){
  const describe=(stage)=>{const r=qaReports[stage];return stage+': '+(r?r.outcome+' | HTTP '+(r.status===null?'unknown':r.status)+' | bytes '+(r.bytes===null?'unknown':r.bytes)+' | dropped '+(r.dropped?'yes':'no')+' | MIME '+r.mime:'NOT RUN');};
  return ['Metadata beta 0.1.0-beta.3 — no native playback.',describe('home'),describe('search'),'JS capabilities: fetchv2 '+typeof fetchv2+'; matchAll '+typeof String.prototype.matchAll+'; normalize '+typeof String.prototype.normalize+'; hasOwn '+typeof Object.hasOwn,'Search runtime qa search to run one independent search and open its report. No challenge recovery is attempted.'].join('\n');
}
const metadataRuntime=createMetadataAdapter({fetcher:qaFetch});
async function readMetadataPage(href){
  const r=await fetchv2(href,{Accept:'text/html'},'GET',null,{followRedirects:true,maxBytesHint:2000000});
  if(!r||!r.ok||r.status<200||r.status>=300)throw Error('Metadata HTTP '+(r?.status??0));
  if(r.finalUrlKnown&&r.finalUrl!==href)throw Error('Unexpected metadata redirect');
  if(r.bodyDropped||r.bodyBytes>2000000)throw Error('Metadata response too large');
  const html=await r.text();
  if(typeof html!=='string'||html.length>2000000)throw Error('Invalid metadata document');
  return html;
}
globalThis.searchResults=async function(query){
  if(typeof query==='string'&&query.trim().toLowerCase()==='runtime qa search'){
    if(qaReports.home?.outcome==='ACCESS_INTERSTITIAL'||qaReports.search?.outcome==='ACCESS_INTERSTITIAL'||[401,403,429].includes(qaReports.home?.status)||[401,403,429].includes(qaReports.search?.status))return [qaCard()];
    try{await qaRun('search',()=>metadataRuntime.searchResults('the cold sato'));}catch(e){}
    return [qaCard()];
  }
  if(typeof query==='string'&&query.trim().toLowerCase()==='runtime qa')return [qaCard()];
  if(typeof query==='string'&&!query.trim())return [];
  return qaRun('search',()=>metadataRuntime.searchResults(query));
};
globalThis.discoveryHome=async function(){
  try{return await qaRun('home',()=>metadataRuntime.discoveryHome());}
  catch(e){return {sections:[qaSection()]};}
};
globalThis.discoveryFeed=async function(feed,page){
  if(feed==='runtime-qa'&&Number.isSafeInteger(page)&&page>=1)return {items:page===1?[qaCard()]:[],page,hasMore:false};
  return metadataRuntime.discoveryFeed(feed,page);
};
globalThis.extractDetails=async function(ref){
  if(ref===qaRef)return {...qaCard(),description:qaDescription()};
  const data=await metadataRuntime.extractDetails(ref);
  return {...data,description:'METADATA BETA — native playback unavailable.\n\n'+data.description};
};
globalThis.extractEpisodes=async function(ref){
  if(ref===qaRef)return [];
  if(typeof ref!=='string'||!ref||detailRef(ref)!==ref)throw Error('Unknown title reference');
  const detail=await readMetadataPage(ref);
  parseDetails(detail,ref);
  const watch=metadataWatchLink(detail,ref);
  const rows=parseEpisodeMetadata(await readMetadataPage(watch));
  return rows.map(e=>({number:e.number,href:ref+'#metadata-episode-'+e.number,title:e.title,subAvailable:false,dubAvailable:false}));
};
globalThis.extractStreamUrl=async function(){throw Error('Metadata-only beta: native playback is not implemented.');};
