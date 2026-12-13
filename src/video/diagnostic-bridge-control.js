// Standalone format QA; no AnimeOnsen integration or credentials.
// Public demonstration media: Tears of Steel (Blender Foundation).
// URLs documented at https://docs.unified-streaming.com/documentation/vod/player-urls.html
const BASE = 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/';
const ASSET_ORIGIN = 'https://raw.githubusercontent.com';
const ASSET_DIR = '/Haimiya612/Synthetiq-Modules-2/74bf9379052749628250abcfca1a5097d1c93303/examples/bridge-control-v1/sub';
const ASSET_BASE = ASSET_ORIGIN + ASSET_DIR + '/';
const JSON_ENDPOINT = 'https://cdn.jsdelivr.net/gh/Haimiya612/Synthetiq-Modules-2@74bf9379052749628250abcfca1a5097d1c93303/examples/bridge-control-v1/sub/manifest.json';
const ITEMS = Object.freeze([
  { key: 'hls', title: '01 - HLS control', url: BASE + '.m3u8', description: 'Public Tears of Steel demonstration. Known documented Player format. Check audio, video and seeking.' },
  { key: 'dash', title: '02 - MPEG-DASH probe', url: BASE + '.mpd', description: 'Same demonstration film as the control, delivered as MPEG-DASH. This format is not documented by Player; failure is a valid test result.' },
  { key: 'bridge-hls', title: '03 - Bridge fMP4 HLS', url: ASSET_BASE + 'index.m3u8', description: 'Original six-second MKV-derived fixture. Test native start, seek to 3s, initial tone and English caption. Public binary playback is not yet verified.' },
  { key: 'bridge-mp4', title: '04 - Bridge direct MP4', url: ASSET_BASE + 'video.mp4', description: 'Same original fixture, direct MP4. Independent format test; no HLS fallback.' },
  { key: 'bridge-json', title: '05 - Dynamic HLS (response.json)', url: ASSET_BASE + 'manifest.json', description: 'Resolve the same original HLS from the pinned manifest using the native response.json() method.' },
  { key: 'bridge-text', title: '06 - Dynamic HLS (response.text)', url: ASSET_BASE + 'manifest.json', description: 'Resolve the same original HLS using response.text() and one JSON.parse call. No automatic fallback.' },
  { key: 'bridge-cdn-json', title: '07 - JSON MIME (response.json)', url: JSON_ENDPOINT, description: 'Same pinned manifest served as application/json; native JSON reader. Same verified HLS output.' },
  { key: 'bridge-cdn-text', title: '08 - JSON MIME (response.text)', url: JSON_ENDPOINT, description: 'Same pinned manifest served as application/json; text reader and single parse. No fallback.' },
  { key: 'bridge-follow-json', title: '09 - Follow redirects (JSON)', url: ASSET_BASE + 'manifest.json', description: 'Same original manifest and JSON reader as case 05; only followRedirects is true.' },
  { key: 'bridge-follow-text', title: '10 - Follow redirects (text)', url: ASSET_BASE + 'manifest.json', description: 'Same original manifest and text reader as case 06; only followRedirects is true.' }
]);
function ref(row, episode) { return row.url + (episode ? '#format-qa-episode' : '#format-qa-title') + (row.key==='bridge-json'||row.key==='bridge-text'||row.key==='bridge-cdn-json'||row.key==='bridge-cdn-text'||row.key==='bridge-follow-json'||row.key==='bridge-follow-text' ? '-'+row.key : ''); }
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
  if(r.key==='bridge-json'||r.key==='bridge-text') return resolveDynamic(r.key==='bridge-json'?'json':'text');
  if(r.key==='bridge-cdn-json'||r.key==='bridge-cdn-text') return resolveDynamic(r.key==='bridge-cdn-json'?'json':'text',JSON_ENDPOINT);
  if(r.key==='bridge-follow-json'||r.key==='bridge-follow-text') return resolveDynamic(r.key==='bridge-follow-json'?'json':'text',ASSET_BASE+'manifest.json',true);
  // Pinned original fixture: no fetchv2, JSON parsing, redirects or format fallback.
  if(r.key.startsWith('bridge-')) return {url:r.url,streamType:r.key==='bridge-hls'?'hls':'mp4',headers:{},subtitles:[{url:ASSET_BASE+'captions.vtt',label:'English',lang:'eng',kind:'subtitles',headers:{}}],isLive:false};
  // DASH deliberately returned as a direct URL, not mislabeled as HLS/MP4.
  return r.key==='dash'?r.url:{url:r.url,streamType:'hls',headers:{},subtitles:[],isLive:false};
};
globalThis.discoveryHome=async function(){return {sections:[{id:'format-tests',title:'Playback compatibility',style:'row',items:ITEMS.map(card)}]};};
globalThis.discoveryFeed=async function(feedId,page){
  if(feedId!=='format-tests'||!Number.isInteger(page)||page<1)throw new Error('Invalid diagnostic feed request');
  return {items:page===1?ITEMS.map(card):[],page,hasMore:false};
};

// Isolate the two documented body readers without a second parse, JSON clone,
// shared cache or fallback. Only the exact original fixture can be resolved.
const EXPECTED = {"captions.vtt":"55fe958af38ffa976652f330c2fa862063f360a05a96d00be0b35d9ee33cd4b2","index.m3u8":"d69f43d058d06d5796d6cd1fab9b0d267e08bd0e16533afb2424d402d2ded586","init.mp4":"aca0243397f54ec6fc481b6ff3265998e86d27266b1a533965a80278759d6d7c","segment-00000.m4s":"d707ec9caf2ecc1501ea91e9d92865779db29e6d68869a78fa32e9bbfc3a15c4","segment-00001.m4s":"ca27790d2c74566eafdd33462528c7b5b3855d934d31ca83e11227339b7d8d2b","video.mp4":"14fff927ff7f8e86105c446f9ffe95783e435af7408886753ebb98c9300b6a90"};
async function resolveDynamic(method,endpoint=ASSET_BASE+'manifest.json',followRedirects=false){
  if(endpoint!==ASSET_BASE+'manifest.json'&&endpoint!==JSON_ENDPOINT)throw Error('BRIDGE_QA_INVALID_ENDPOINT');
  const r=await fetchv2(endpoint,{Accept:'application/json, text/plain'},'GET',null,{followRedirects,maxBytesHint:65536});
  if(!r||r.status!==200||!r.ok||r.bodyDropped||r.bodyBytes>65536||(r.finalUrlKnown&&r.finalUrl!==endpoint))throw Error('BRIDGE_QA_TRANSPORT');
  let m;
  if(method==='json'){
    try{m=await r.json();}catch{throw Error('BRIDGE_QA_NATIVE_JSON_FAILED');}
  }else if(method==='text'){
    let body;
    try{body=await r.text();}catch{throw Error('BRIDGE_QA_TEXT_READ_FAILED');}
    if(typeof body!=='string')throw Error('BRIDGE_QA_TEXT_NOT_STRING');
    if(!body.trim())throw Error('BRIDGE_QA_TEXT_EMPTY');
    if(body.length>65536)throw Error('BRIDGE_QA_TEXT_TOO_LARGE');
    try{m=JSON.parse(body);}catch{throw Error('BRIDGE_QA_TEXT_PARSE_FAILED');}
  }else throw Error('BRIDGE_QA_INVALID_METHOD');
  if(!m||typeof m!=='object'||Array.isArray(m)||m.schemaVersion!==1||m.titleId!=='bridge-control'||m.episodeId!=='ep-1'||m.number!==1||m.language!=='sub'||m.audioLanguage!=='jpn'||m.videoCodec!=='h264'||m.audioCodec!=='aac'||m.height!==96||m.decodeToEOF!=='PASS')throw Error('BRIDGE_QA_IDENTITY');
  if(!m.sha256||Object.keys(m.sha256).length!==Object.keys(EXPECTED).length||Object.keys(EXPECTED).some(k=>m.sha256[k]!==EXPECTED[k]))throw Error('BRIDGE_QA_LOCK');
  const hls=Array.isArray(m.renditions)&&m.renditions.filter(x=>x&&x.streamType==='hls');
  if(!hls||hls.length!==1||hls[0].path!=='index.m3u8')throw Error('BRIDGE_QA_RENDITION');
  if(!Array.isArray(m.subtitles)||m.subtitles.length!==1||m.subtitles[0]?.path!=='captions.vtt'||m.subtitles[0]?.lang!=='eng'||m.subtitles[0]?.kind!=='subtitles')throw Error('BRIDGE_QA_CAPTION');
  // Use only the validated relative paths from this exact pinned manifest.
  return {url:ASSET_BASE+hls[0].path,streamType:'hls',headers:{},subtitles:[{url:ASSET_BASE+m.subtitles[0].path,label:'English',lang:'eng',kind:'subtitles',headers:{}}],isLive:false};
}
