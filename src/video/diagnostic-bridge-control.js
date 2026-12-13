// Standalone format QA; no AnimeOnsen integration or credentials.
// Public demonstration media: Tears of Steel (Blender Foundation).
// URLs documented at https://docs.unified-streaming.com/documentation/vod/player-urls.html
const BASE = 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/';
const ASSET_ORIGIN = 'https://raw.githubusercontent.com';
const ASSET_DIR = '/Haimiya612/Synthetiq-Modules-2/74bf9379052749628250abcfca1a5097d1c93303/examples/bridge-control-v1/sub';
const ASSET_BASE = ASSET_ORIGIN + ASSET_DIR + '/';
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
