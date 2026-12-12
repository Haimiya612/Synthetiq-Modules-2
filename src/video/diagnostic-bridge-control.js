// Standalone format QA; no AnimeOnsen integration or credentials.
// Public demonstration media: Tears of Steel (Blender Foundation).
// URLs documented at https://docs.unified-streaming.com/documentation/vod/player-urls.html
const BASE = 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/';
const ASSET_ORIGIN = 'https://raw.githubusercontent.com';
const ASSET_DIR = '/Haimiya612/Synthetiq-Modules-2/74bf9379052749628250abcfca1a5097d1c93303/examples/bridge-control-v1/sub';
const ASSET_BASE = ASSET_ORIGIN + ASSET_DIR + '/';
const ID = {titleId:'bridge-control',episodeId:'ep-1',number:1,language:'sub'};
const ITEMS = Object.freeze([
  { key: 'hls', title: '01 - HLS control', url: BASE + '.m3u8', description: 'Public Tears of Steel demonstration. Known documented Player format. Check audio, video and seeking.' },
  { key: 'dash', title: '02 - MPEG-DASH probe', url: BASE + '.mpd', description: 'Same demonstration film as the control, delivered as MPEG-DASH. This format is not documented by Player; failure is a valid test result.' },
  { key: 'bridge-hls', title: '03 - Bridge fMP4 HLS', url: ASSET_BASE + 'index.m3u8', description: 'Original six-second MKV-derived fixture. Test native start, seek to 3s, initial tone and English caption. Public binary playback is not yet verified.' },
  { key: 'bridge-mp4', title: '04 - Bridge direct MP4', url: ASSET_BASE + 'video.mp4', description: 'Same original fixture, direct MP4. Independent format test; no HLS fallback.' }
]);
function ref(row, episode) { return row.url + (episode ? '#format-qa-episode' : '#format-qa-title'); }
function card(row) { return {id:ref(row,false),href:ref(row,false),title:row.title,image:''}; }
function exact(value, episode) {
  const row=ITEMS.find(r=>ref(r,episode)===value);
  if(!row) throw new Error('Unknown diagnostic reference');
  return row;
}
globalThis.searchResults=async function(query){
  const q=String(query??'').trim().toLowerCase();
  if(!q) return [];
  return ITEMS.filter(r=>((r.key.startsWith('bridge-')?'original bridge diagnostic test ':'tears of steel diagnostic test ')+r.title).toLowerCase().includes(q)).map(card);
};
globalThis.extractDetails=async function(itemRef){const r=exact(itemRef,false);return {...card(r),description:r.description};};
globalThis.extractEpisodes=async function(itemRef){const r=exact(itemRef,false);return [{number:1,href:ref(r,true),title:r.title,subAvailable:true,dubAvailable:false}];};
globalThis.extractStreamUrl=async function(episodeRef,language){
  const r=exact(episodeRef,true);
  if(String(language??'sub').toLowerCase()!=='sub') throw new Error('No separate dub stream');
  if(r.key.startsWith('bridge-')) return resolveControl(r.key === 'bridge-hls' ? 'hls' : 'mp4');
  // DASH deliberately returned as a direct URL, not mislabeled as HLS/MP4.
  return r.key==='dash'?r.url:{url:r.url,streamType:'hls',headers:{},subtitles:[],isLive:false};
};
globalThis.discoveryHome=async function(){return {sections:[{id:'format-tests',title:'Playback compatibility',style:'row',items:ITEMS.map(card)}]};};
globalThis.discoveryFeed=async function(feedId,page){
  if(feedId!=='format-tests'||!Number.isInteger(page)||page<1)throw new Error('Invalid diagnostic feed request');
  return {items:page===1?ITEMS.map(card):[],page,hasMore:false};
};

// The only media accepted here is the pinned original control. This verifier
// checks the manifest and HLS text; it cannot establish native binary playback.
const LOCK = {"captions.vtt":"55fe958af38ffa976652f330c2fa862063f360a05a96d00be0b35d9ee33cd4b2","index.m3u8":"d69f43d058d06d5796d6cd1fab9b0d267e08bd0e16533afb2424d402d2ded586","init.mp4":"aca0243397f54ec6fc481b6ff3265998e86d27266b1a533965a80278759d6d7c","segment-00000.m4s":"d707ec9caf2ecc1501ea91e9d92865779db29e6d68869a78fa32e9bbfc3a15c4","segment-00001.m4s":"ca27790d2c74566eafdd33462528c7b5b3855d934d31ca83e11227339b7d8d2b","video.mp4":"14fff927ff7f8e86105c446f9ffe95783e435af7408886753ebb98c9300b6a90"};
const PLAYLIST = "#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:4\n#EXT-X-MEDIA-SEQUENCE:0\n#EXT-X-PLAYLIST-TYPE:VOD\n#EXT-X-MAP:URI=\"init.mp4\"\n#EXTINF:4.000000,\nsegment-00000.m4s\n#EXTINF:2.000000,\nsegment-00001.m4s\n#EXT-X-ENDLIST\n";
async function resolveControl(format){
  const route=createPackagedRoute({assetOrigin:ASSET_ORIGIN,assets:[{...ID,audioLanguage:'jpn',directory:ASSET_DIR}],fetcher:async(url,headers,method,body,options)=>{
    if(url!==ASSET_BASE+'manifest.json') throw Error('Unexpected control manifest');
    const r=await fetchv2(url,headers,method,body,options);
    if(!r?.ok)return r;
    if(r.bodyDropped||r.bodyBytes>65536)throw Error('Control manifest too large');
    const raw=await r.text();
    const m=JSON.parse(raw);
    if(!m.sha256||Object.keys(m.sha256).length!==Object.keys(LOCK).length||Object.keys(LOCK).some(k=>m.sha256[k]!==LOCK[k]))throw Error('Control manifest lock mismatch');
    return {...r,text:async()=>raw};
  }});
  const selected={mediaOrigins:route.mediaOrigins,resolve:async q=>{const r=await route.resolve(q);return r.status==='available'?{...r,renditions:r.renditions.filter(x=>x.streamType===format)}:r;}};
  const resolve=createPlaybackBridge({primary:selected,fallback:{mediaOrigins:[ASSET_ORIGIN],resolve:async q=>({...q,status:'unavailable'})},verify:async stream=>{
    if(stream.url!==ASSET_BASE+(format==='hls'?'index.m3u8':'video.mp4')||stream.streamType!==format)return false;
    if(format==='hls'){const r=await fetchv2(stream.url,{Accept:'application/vnd.apple.mpegurl, text/plain'},'GET',null,{followRedirects:false,maxBytesHint:65536});
      if(!r?.ok||r.status!==200||r.bodyDropped||r.bodyBytes>65536||(r.finalUrlKnown&&r.finalUrl!==stream.url))throw Error('Control playlist unavailable');
      if(await r.text()!==PLAYLIST)throw Error('Control playlist mismatch');
    }
    // MP4 is a deliberately unverified device-format test, not a claim that
    // public binary transport works. No fallback to a different format.
    return true;
  }});
  return resolve(ID);
}
