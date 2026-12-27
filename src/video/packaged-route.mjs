// Static asset route for operator-approved, locally packaged original media.
// No arbitrary URL inputs, source discovery, proxying, or credential handling.
export function createPackagedRoute({assetOrigin,assets,fetcher}){
  if(typeof assetOrigin!=='string'||!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(assetOrigin)||typeof fetcher!=='function'||!Array.isArray(assets))throw Error('Invalid asset configuration');
  const valid=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(s);
  const key=q=>[q.titleId,q.episodeId,q.number,q.language].join(':');
  const exact=q=>({titleId:q.titleId,episodeId:q.episodeId,number:q.number,language:q.language});
  const validRequest=q=>q&&valid(q.titleId)&&valid(q.episodeId)&&Number.isSafeInteger(q.number)&&q.number>0&&['sub','dub'].includes(q.language);
  const entries=new Map();
  for(const a of assets){
    if(!validRequest(a)||!valid(a.audioLanguage)||typeof a.directory!=='string'||!/^\/[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*$/.test(a.directory)||entries.has(key(a)))throw Error('Invalid or duplicate asset registration');
    entries.set(key(a),{...exact(a),directory:a.directory,audioLanguage:a.audioLanguage});
  }
  const digest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
  return {mediaOrigins:[assetOrigin],async resolve(q){
    if(!validRequest(q))throw Error('Invalid episode selection');
    const id=exact(q),a=entries.get(key(q));
    if(!a)return {...id,status:'unavailable'};
    const root=assetOrigin+a.directory+'/';
    const r=await fetcher(root+'manifest.json',{Accept:'application/json'},'GET',null,{followRedirects:true,maxBytesHint:65536});
    const status=Number.isInteger(r?.status)?r.status:0;
    if(status===401||status===403)return {...id,status:'denied'};
    if((r&&r.bodyDropped!==undefined&&typeof r.bodyDropped!=='boolean')||
       (r&&r.finalUrlKnown!==undefined&&typeof r.finalUrlKnown!=='boolean')||
       r?.ok!==true||status<200||status>=300||r.bodyDropped===true||
       (r.bodyBytes!==undefined&&(!Number.isSafeInteger(r.bodyBytes)||r.bodyBytes<=0||r.bodyBytes>65536))||
       (r.finalUrlKnown===true&&r.finalUrl!==root+'manifest.json'))throw Error('Asset manifest transport failed');
    // Native device case 09 passed this reader; case 10 returned empty text.
    let m;try{m=await r.json();}catch{throw Error('Asset manifest JSON invalid');}
    if(!m||typeof m!=='object'||Array.isArray(m)||m.schemaVersion!==1||Object.keys(id).some(k=>m[k]!==id[k])||m.audioLanguage!==a.audioLanguage)throw Error('Asset identity mismatch');
    if(m.videoCodec!=='h264'||m.audioCodec!=='aac'||m.decodeToEOF!=='PASS'||!Number.isSafeInteger(m.height)||m.height<1||m.height>8640||!Array.isArray(m.renditions)||m.renditions.length!==2||!Array.isArray(m.subtitles)||m.subtitles.length>1)throw Error('Unsupported asset manifest');
    const paths=new Map([['hls','index.m3u8'],['mp4','video.mp4']]),seen=new Set();
    if(!m.sha256||!digest(m.sha256['init.mp4'])||!Object.keys(m.sha256).some(k=>/^segment-\d{5}\.m4s$/.test(k)&&digest(m.sha256[k])))throw Error('Missing package checksums');
    const subtitles=m.subtitles.map(t=>{
      if(!t||t.path!=='captions.vtt'||t.kind!=='subtitles'||!valid(t.lang)||!digest(m.sha256[t.path]))throw Error('Invalid packaged subtitle');
      return {url:root+t.path,label:t.lang,lang:t.lang};
    });
    const renditions=m.renditions.map(t=>{
      if(!t||!paths.has(t.streamType)||paths.get(t.streamType)!==t.path||seen.has(t.streamType)||!digest(m.sha256[t.path]))throw Error('Invalid packaged rendition');
      seen.add(t.streamType);
      return {url:root+t.path,streamType:t.streamType,height:m.height,subtitles};
    });
    return {...id,status:'available',renditions};
  }};
}
