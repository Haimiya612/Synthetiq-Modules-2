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
const metadataRuntime=createMetadataAdapter({fetcher:(...args)=>fetchv2(...args)});
async function readMetadataPage(href){
  const r=await fetchv2(href,{Accept:'text/html'},'GET',null,{followRedirects:false,maxBytesHint:2000000});
  if(!r||!r.ok||r.status<200||r.status>=300)throw Error('Metadata HTTP '+(r?.status??0));
  if(r.finalUrlKnown&&r.finalUrl!==href)throw Error('Unexpected metadata redirect');
  if(r.bodyDropped||r.bodyBytes>2000000)throw Error('Metadata response too large');
  const html=await r.text();
  if(typeof html!=='string'||html.length>2000000)throw Error('Invalid metadata document');
  return html;
}
globalThis.searchResults=metadataRuntime.searchResults;
globalThis.discoveryHome=metadataRuntime.discoveryHome;
globalThis.discoveryFeed=metadataRuntime.discoveryFeed;
globalThis.extractDetails=async function(ref){
  const data=await metadataRuntime.extractDetails(ref);
  return {...data,description:'METADATA BETA — native playback unavailable.\n\n'+data.description};
};
globalThis.extractEpisodes=async function(ref){
  if(typeof ref!=='string'||!ref||detailRef(ref)!==ref)throw Error('Unknown title reference');
  const detail=await readMetadataPage(ref);
  parseDetails(detail,ref);
  const watch=metadataWatchLink(detail,ref);
  const rows=parseEpisodeMetadata(await readMetadataPage(watch));
  return rows.map(e=>({number:e.number,href:ref+'#metadata-episode-'+e.number,title:e.title,subAvailable:false,dubAvailable:false}));
};
globalThis.extractStreamUrl=async function(){throw Error('Metadata-only beta: native playback is not implemented.');};
