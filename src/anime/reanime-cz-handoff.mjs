// Beta.16 candidate: exact episode -> provider-published hosting handoff.
// This does not turn embed pages into native streams or recover protected media.
function handoffContext16(html,canonical,episodeRows){
  const slug=canonical.slice((base+'/anime/').length);
  let value=null;
  for(const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)){
    const script=match[1],marker=/\bdata\s*:\s*\{\s*anime\s*:\s*\{/.exec(script);
    if(!marker)continue;
    const start=marker.index+marker[0].length-1,stop=balanced(script,start);
    if(stop<0||value)throw Error('DETAIL_SCHEMA');
    const fields=metadataFields(script.slice(start+1,stop-1));
    if(jsonValue(fields.get('anime_id'))!==slug)throw Error('TITLE_UNRESOLVED');
    const a=jsonValue(fields.get('anilist_id')),b=jsonValue(fields.get('anilist'));
    if(a!==null&&b!==null&&a!==b)throw Error('DETAIL_SCHEMA');
    const anilist=a??b;
    if(!Number.isSafeInteger(anilist)||anilist<1)return null;
    const next=/^\s*,\s*episodes\s*:\s*\[/.exec(script.slice(stop));
    if(!next)throw Error('DETAIL_SCHEMA');
    const from=stop+next[0].length-1,to=balanced(script,from);
    if(to<0)throw Error('DETAIL_SCHEMA');
    const raw=script.slice(from+1,to-1),episodes=new Map();
    const known=new Map(episodeRows.map(row=>[row.href,row.number]));
    let i=0;
    while(i<raw.length){
      while(i<raw.length&&/[\s,]/.test(raw[i]))i++;
      if(i===raw.length)break;
      if(raw[i]!=='{')throw Error('DETAIL_SCHEMA');
      const end=balanced(raw,i);if(end<0)throw Error('DETAIL_SCHEMA');
      const f=metadataFields(raw.slice(i+1,end-1));i=end;
      const id=jsonValue(f.get('episodeId')),number=jsonValue(f.get('episode_number'));
      const href=canonical+'#metadata-episode-'+encodeURIComponent(id);
      const sub=jsonValue(f.get('subbed')),dub=jsonValue(f.get('dubbed')),playable=jsonValue(f.get('playable'));
      if(known.get(href)!==number||episodes.has(href)||typeof sub!=='boolean'||typeof dub!=='boolean'||typeof playable!=='boolean')throw Error('DETAIL_SCHEMA');
      episodes.set(href,{number,sub,dub,playable});
    }
    if(episodes.size!==known.size)throw Error('DETAIL_SCHEMA');
    value={anilist,episodes};
  }
  return value;
}
const oldEpisodeParser16=listedEpisodeData,contexts16=new Map();
listedEpisodeData=function(html,canonical){
  const episodes=oldEpisodeParser16(html,canonical);
  // An absent external ID must not break ordinary episode browsing.
  // Never reuse an earlier mapping after an incompatible provider response.
  contexts16.delete(canonical);
  try{
    const context=handoffContext16(html,canonical,episodes);
    if(context)contexts16.set(canonical,{at:Date.now(),context});
  }catch{}
  while(contexts16.size>8)contexts16.delete(contexts16.keys().next().value);
  return episodes;
};
function parseHandoffs16(raw){
  if(typeof raw!=='string'||raw.length>65536)throw Error('HANDOFF_SCHEMA');
  let data;try{data=JSON.parse(raw);}catch{throw Error('HANDOFF_SCHEMA');}
  if(!data||data.success!==true||!Array.isArray(data.servers)||data.servers.length>30)throw Error('HANDOFF_SCHEMA');
  const seen=new Set(),out=[];
  for(const row of data.servers){
    if(!row||!['sub','dub'].includes(row.dataType))continue;
    if(typeof row.serverName!=='string'||!row.serverName.trim()||row.serverName.length>80||typeof row.dataLink!=='string')throw Error('HANDOFF_SCHEMA');
    // Keep only the observed ordinary FlixCloud player handoff shape.
    // Unknown origins, credentials, query fields and arbitrary redirects are excluded.
    if(!/^https:\/\/flixcloud\.cc\/e\/[A-Za-z0-9_-]{1,100}(?:\?v=\d{1,6})?$/.test(row.dataLink))continue;
    const identity=row.dataType+'|'+row.dataLink;
    if(seen.has(identity))continue;seen.add(identity);
    out.push({name:row.serverName,href:row.dataLink,language:row.dataType,softsub:row.softsub===true,hardsub:row.hardsub===true});
  }
  return out;
}
async function resolveEpisodeHandoff16(episodeHref,language,fresh=false){
  if(typeof episodeHref!=='string'||!['sub','dub'].includes(language))throw Error('Invalid episode selection');
  const marker='#metadata-episode-',pos=episodeHref.indexOf(marker);
  if(pos<0||episodeHref.indexOf(marker,pos+marker.length)>=0)throw Error('Invalid episode reference');
  const canonical=episodeHref.slice(0,pos);
  if(ref(canonical)!==canonical||!/^[A-Za-z0-9_-]{1,100}$/.test(episodeHref.slice(pos+marker.length)))throw Error('Invalid episode reference');
  let saved=contexts16.get(canonical);
  if(fresh||!saved||Date.now()-saved.at<0||Date.now()-saved.at>=60000){
    const detail=await validatedDetail15(canonical);
    if(!detail.watch)throw Error('Episode listing unavailable');
    await read(detail.watch,h=>listedEpisodeData(h,canonical));
    saved=contexts16.get(canonical);
  }
  if(!saved)throw Error('Exact provider title mapping unavailable');
  const episode=saved.context.episodes.get(episodeHref);
  if(!episode)throw Error('Unknown episode reference');
  if(!episode.playable||!episode[language])throw Error('Requested language unavailable on provider');
  const url=base+'/api/flix/'+saved.context.anilist+'/'+episode.number;
  const servers=(await read(url,parseHandoffs16)).filter(row=>row.language===language);
  if(!servers.length)throw Error('No matching provider handoff');
  return {canonical,number:episode.number,language,servers};
}
globalThis.extractStreamUrl=async(episodeHref,language='sub',fresh=false)=>{
  const handoff=await resolveEpisodeHandoff16(episodeHref,language,fresh===true);
  // The actual handoff is established. The Player expects a media resource,
  // not a webpage; do not present this as successful native playback.
  throw Error('Re:ANIME returned '+handoff.servers.length+' matching host handoff(s); native media rendition unavailable.');
};
