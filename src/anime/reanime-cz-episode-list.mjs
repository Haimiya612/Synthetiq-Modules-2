// Public episode metadata, not media resolution. Keep the requested title identity exact.
function episodeNavigation(html,canonical){
  const body=clean(html),slug=canonical.slice((base+'/anime/').length);
  const known=new Set();
  for(const a of body.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)){
    if(key(txt(a[2]))!=='watch now')continue;
    const href=attr(a[1],'href');
    if(href==='/watch/'+slug||href===base+'/watch/'+slug)known.add(base+'/watch/'+slug);
  }
  return known.size===1?[...known][0]:'';
}
function listedEpisodeData(html,canonical){
  clean(html);
  const slug=canonical.slice((base+'/anime/').length);
  let result=null;
  for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)){
    const script=m[1];
    const marker=/\bdata\s*:\s*\{\s*anime\s*:\s*\{/.exec(script);
    if(!marker)continue;
    const start=marker.index+marker[0].length-1,stop=balanced(script,start);
    if(stop<0)throw Error('DETAIL_SCHEMA');
    const anime=metadataFields(script.slice(start+1,stop-1));
    if(jsonValue(anime.get('anime_id'))!==slug)throw Error('TITLE_UNRESOLVED');
    const next=/^\s*,\s*episodes\s*:\s*\[/.exec(script.slice(stop));
    if(!next)throw Error('DETAIL_SCHEMA');
    const from=stop+next[0].length-1,to=balanced(script,from);
    if(to<0)throw Error('DETAIL_SCHEMA');
    const raw=script.slice(from+1,to-1),episodes=[],numbers=new Set(),ids=new Set();
    let i=0;
    while(i<raw.length){
      while(i<raw.length&&/[\s,]/.test(raw[i]))i++;
      if(i===raw.length)break;
      if(raw[i]!=='{')throw Error('DETAIL_SCHEMA');
      const end=balanced(raw,i);if(end<0)throw Error('DETAIL_SCHEMA');
      const f=metadataFields(raw.slice(i+1,end-1));i=end;
      const number=jsonValue(f.get('episode_number')),also=jsonValue(f.get('number')),id=jsonValue(f.get('episodeId'));
      const title=jsonValue(f.get('title')),sub=jsonValue(f.get('subbed')),dub=jsonValue(f.get('dubbed')),playable=jsonValue(f.get('playable'));
      if(!Number.isSafeInteger(number)||number<1||number>10000||also!==number||typeof id!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(id)||typeof title!=='string'||title.length>400||typeof sub!=='boolean'||typeof dub!=='boolean'||typeof playable!=='boolean'||numbers.has(number)||ids.has(id))throw Error('DETAIL_SCHEMA');
      numbers.add(number);ids.add(id);
      // The public flags describe the website only, not a verified native stream.
      // Keep native flags false until the exact episode and language can be resolved.
      episodes.push({number,href:canonical+'#metadata-episode-'+encodeURIComponent(id),title:title.trim()||'Episode '+number,subAvailable:false,dubAvailable:false});
      if(episodes.length>5000)throw Error('BODY_INVALID');
    }
    episodes.sort((a,b)=>a.number-b.number);
    if(result!==null)throw Error('DETAIL_SCHEMA');
    result=episodes;
  }
  if(result===null)throw Error('DETAIL_SCHEMA');
  return result;
}
const oldDetails15=globalThis.extractDetails,detailCache15=new Map(),episodeCache15=new Map();
async function detailEnvelope15(canonical){
  const cached=detailCache15.get(canonical);
  if(cached&&Date.now()-cached.at>=0&&Date.now()-cached.at<60000)return cached.value;
  const value=await read(canonical,h=>({detail:details(h,canonical),watch:episodeNavigation(h,canonical)}));
  detailCache15.set(canonical,{at:Date.now(),value});
  while(detailCache15.size>16)detailCache15.delete(detailCache15.keys().next().value);
  return value;
}
async function validatedDetail15(id){
  const canonical=await resolve(id);
  const envelope=await detailEnvelope15(canonical);
  if(typeof id==='string'&&id.startsWith(prefix)&&key(envelope.detail.title)!==key(decodeURIComponent(id.slice(prefix.length))))throw Error('TITLE_UNRESOLVED');
  return {canonical,...envelope};
}
globalThis.extractDetails=async id=>{
  if(typeof id==='string'&&id.startsWith(qa))return oldDetails15(id);
  const {detail}=await validatedDetail15(id);
  return {...detail,id,href:id,description:detail.description.replace('Metadata only — native playback unavailable.','Episode listing available where published by the provider. Native playback remains unavailable.')};
};
globalThis.extractEpisodes=async id=>{
  if(typeof id==='string'&&id.startsWith(qa))return [];
  const {canonical,watch}=await validatedDetail15(id);
  if(!watch)return [];
  const cached=episodeCache15.get(canonical);
  if(cached&&Date.now()-cached.at>=0&&Date.now()-cached.at<60000)return cached.value;
  const value=await read(watch,h=>listedEpisodeData(h,canonical));
  episodeCache15.set(canonical,{at:Date.now(),value});
  while(episodeCache15.size>8)episodeCache15.delete(episodeCache15.keys().next().value);
  return value;
};
// No changes to extractStreamUrl: it intentionally refuses unresolved native playback.
